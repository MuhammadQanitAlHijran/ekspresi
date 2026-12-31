# AURA - Real-Time Facial Expression Analyzer

A portfolio web application for real-time facial expression detection using a Custom CNN model trained on the FER-2013 dataset.

![Python](https://img.shields.io/badge/Python-3.10+-blue?logo=python)
![TensorFlow](https://img.shields.io/badge/TensorFlow-2.18-orange?logo=tensorflow)
![FastAPI](https://img.shields.io/badge/FastAPI-0.115-green?logo=fastapi)

## ✨ Features

- **Real-time Webcam Detection** — Live facial expression analysis via browser webcam
- **Image Upload** — Drop or choose a photo, take a snapshot, or try the sample photo
- **7 Emotion Classes** — Angry, Disgust, Fear, Happy, Neutral, Sad, Surprise
- **Drawn Face** — A large face that blends all seven scores, so a mixed reading looks mixed
- **Bounding Box Overlay** — A box and label on every detected face; the largest one is read
- **Confidence Bars** — Animated score for each emotion
- **One Colour per Emotion** — The whole page takes the colour of the reading

## 🏗️ Architecture

```
ekspresi/
├── app/
│   ├── main.py              # FastAPI backend (prediction API + face detection)
│   └── static/
│       ├── index.html        # Page
│       ├── css/style.css     # Layout and emotion colours
│       ├── js/app.js         # Drawn face, camera, photo and API calls
│       └── fonts/            # Anybody, Instrument Sans (OFL)
├── best_model.keras          # Trained CNN model (not included, see below)
├── eksppresi.ipynb           # Training notebook (FER-2013)
└── .gitignore
```

## 🚀 Getting Started

### Prerequisites

```bash
pip install fastapi uvicorn tensorflow opencv-python pillow numpy python-multipart
```

### Download Model

The trained model file (`best_model.keras`, ~16MB) is not included in this repository due to size constraints. You can:
1. Train your own model using the provided `eksppresi.ipynb` notebook
2. Place the `best_model.keras` file in the project root directory

### Run the Application

```bash
uvicorn app.main:app --reload --port 8000
```

Then open **http://127.0.0.1:8000** in your browser.

> **Note:** If the model file is not found, the app runs in **Demo Mode** with random scores and says so on the page.

## 🧠 Model Details

- **Architecture**: Custom CNN (6 Conv2D layers + BatchNorm + Dropout)
- **Input**: 48×48 Grayscale images
- **Dataset**: FER-2013 (28,709 training images, 7,178 test images)
- **Validation Accuracy**: ~64.5% (on 1,432 of the test images)
- **Parameters**: ~1.4M trainable

## 📸 Screenshots

![A reading of Neutral at 72%](docs/aura-reading.jpg)

![The seven expressions the drawn face can show](docs/aura-expressions.jpg)

## 🛠️ Tech Stack

| Component | Technology |
|-----------|------------|
| Backend | FastAPI + Uvicorn |
| ML Framework | TensorFlow / Keras |
| Face Detection | OpenCV Haar Cascade |
| Frontend | HTML5, CSS3, JavaScript |
| Fonts | Anybody, Instrument Sans (served locally) |

## 📝 License

This project is for portfolio and educational purposes.
