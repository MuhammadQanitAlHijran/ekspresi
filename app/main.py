import os
import cv2
import json
import base64
import numpy as np
from fastapi import FastAPI, File, UploadFile, HTTPException, Form
from fastapi.staticfiles import StaticFiles
from fastapi.responses import HTMLResponse, FileResponse, JSONResponse
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from PIL import Image
import io
import tensorflow as tf

app = FastAPI(title="Facial Expression Detector API")

# Enable CORS for local testing
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_origin_regex=".*",
    allow_methods=["*"],
    allow_headers=["*"],
)

# Paths
BASE_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
STATIC_DIR = os.path.join(BASE_DIR, "app", "static")
MODEL_DIR = BASE_DIR

EMOTIONS = ['angry', 'disgust', 'fear', 'happy', 'neutral', 'sad', 'surprise']

# Load Haar Cascade for Face Detection
cascade_path = cv2.data.haarcascades + 'haarcascade_frontalface_default.xml'
face_cascade = cv2.CascadeClassifier(cascade_path)
if face_cascade.empty():
    print("WARNING: Could not load Haar Cascade Face Classifier. Face detection might fail.")

# Load models with demo fallback
models = {}
model_paths = {
    "cnn": os.path.join(MODEL_DIR, "best_model.keras")
}

for name, path in model_paths.items():
    if os.path.exists(path):
        try:
            print(f"Loading {name} model from {path}...")
            models[name] = tf.keras.models.load_model(path)
            print(f"SUCCESS: {name} model loaded successfully.")
        except Exception as e:
            print(f"ERROR: Failed to load {name} model: {e}")
            models[name] = None
    else:
        print(f"WARNING: {name} model file not found at {path}. Using Demo Mode fallback.")
        models[name] = None

class ImagePayload(BaseModel):
    image: str  # Base64 string
    model_type: str = "cnn"  # "cnn" or "mobilenet"

def preprocess_face(face_img, model_type):
    """
    Resize and normalize the face image for the Custom CNN model (48x48 Grayscale).
    """
    face_gray = cv2.cvtColor(face_img, cv2.COLOR_BGR2GRAY)
    face_resized = cv2.resize(face_gray, (48, 48))
    face_normalized = face_resized / 255.0
    face_reshaped = np.reshape(face_normalized, (1, 48, 48, 1))
    return face_reshaped

def get_demo_prediction(face_idx=0):
    """
    Generates a realistic mock prediction for demo mode.
    Different faces can have different mock emotions.
    """
    probs = np.random.dirichlet(np.ones(7))
    probs = [round(float(p), 4) for p in probs]
    
    # Force one emotion to be dominant for demo clarity
    dom_idx = np.argmax(probs)
    probs[dom_idx] = max(probs[dom_idx], 0.65)
    
    # Re-normalize
    total = sum(probs)
    probs = [round(p / total, 4) for p in probs]
    
    return probs

def run_prediction(face_img, model_type, face_idx=0):
    model = models.get(model_type)
    if model is None:
        probs = get_demo_prediction(face_idx)
        status = "demo_mode"
    else:
        try:
            processed = preprocess_face(face_img, model_type)
            prediction = model.predict(processed, verbose=0)
            probs = [round(float(p), 4) for p in prediction[0]]
            status = "live"
        except Exception as e:
            print(f"Prediction error: {e}")
            probs = get_demo_prediction(face_idx)
            status = "demo_mode_fallback"
            
    emotion_dict = {EMOTIONS[i]: probs[i] for i in range(7)}
    top_emotion = EMOTIONS[np.argmax(probs)]
    confidence = float(np.max(probs))
    
    return {
        "emotion": top_emotion,
        "confidence": confidence,
        "probabilities": emotion_dict,
        "status": status
    }

def detect_and_predict_emotions(img, model_type):
    open_cv_image = np.array(img)
    if len(open_cv_image.shape) == 3 and open_cv_image.shape[2] == 3:
        open_cv_image = open_cv_image[:, :, ::-1].copy()
    else:
        open_cv_image = cv2.cvtColor(open_cv_image, cv2.COLOR_GRAY2BGR)
        
    gray = cv2.cvtColor(open_cv_image, cv2.COLOR_BGR2GRAY)
    
    faces = face_cascade.detectMultiScale(
        gray,
        scaleFactor=1.1,
        minNeighbors=5,
        minSize=(30, 30),
        flags=cv2.CASCADE_SCALE_IMAGE
    )
    
    detections = []
    for idx, (x, y, w, h) in enumerate(faces):
        face_roi = open_cv_image[y:y+h, x:x+w]
        pred_res = run_prediction(face_roi, model_type, face_idx=idx)
        
        detections.append({
            "box": [int(x), int(y), int(w), int(h)],
            "emotion": pred_res["emotion"],
            "confidence": pred_res["confidence"],
            "probabilities": pred_res["probabilities"],
            "status": pred_res["status"]
        })
        
    return detections

@app.post("/api/predict")
async def predict_expression(payload: ImagePayload):
    try:
        header, encoded = payload.image.split(",", 1) if "," in payload.image else ("", payload.image)
        image_data = base64.b64decode(encoded)
        image = Image.open(io.BytesIO(image_data))
        
        detections = detect_and_predict_emotions(image, payload.model_type)
        model_status = "live" if models.get(payload.model_type) is not None else "demo"
        
        return JSONResponse(content={
            "success": True,
            "detections": detections,
            "model_status": model_status
        })
    except Exception as e:
        import traceback
        traceback.print_exc()
        raise HTTPException(status_code=400, detail=f"Invalid image format: {str(e)}")

@app.post("/api/predict-file")
async def predict_file(file: UploadFile = File(...), model_type: str = Form("cnn")):
    try:
        image_data = await file.read()
        image = Image.open(io.BytesIO(image_data))
        
        detections = detect_and_predict_emotions(image, model_type)
        model_status = "live" if models.get(model_type) is not None else "demo"
        
        return JSONResponse(content={
            "success": True,
            "detections": detections,
            "model_status": model_status
        })
    except Exception as e:
        import traceback
        traceback.print_exc()
        raise HTTPException(status_code=400, detail=f"Failed to process uploaded file: {str(e)}")

@app.get("/api/status")
async def get_status():
    return {
        "models_available": {name: (models[name] is not None) for name in models},
        "haarcascade_loaded": not face_cascade.empty()
    }

if os.path.exists(STATIC_DIR):
    app.mount("/", StaticFiles(directory=STATIC_DIR, html=True), name="static")
else:
    @app.get("/")
    async def read_root():
        return HTMLResponse("<h1>Facial Expression Detector API is running!</h1><p>Static folder not initialized yet.</p>")
