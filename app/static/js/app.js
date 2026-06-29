// DOM Elements
const tabBtns = document.querySelectorAll('.tab-btn');
const tabContents = document.querySelectorAll('.tab-content');

const video = document.getElementById('webcam-video');
const canvas = document.getElementById('detection-canvas');
const ctx = canvas.getContext('2d');
const webcamPlaceholder = document.getElementById('webcam-placeholder');
const videoScanner = document.getElementById('video-scanner');
const videoContainer = document.querySelector('.video-container');

const btnStartWebcam = document.getElementById('btn-start-webcam');
const btnStopWebcam = document.getElementById('btn-stop-webcam');
const btnSnapshot = document.getElementById('btn-snapshot');

const dropzone = document.getElementById('dropzone');
const fileInput = document.getElementById('file-input');
const dropzonePrompt = document.getElementById('dropzone-prompt');
const uploadPreviewWrapper = document.getElementById('upload-preview-wrapper');
const uploadPreviewImg = document.getElementById('upload-preview-img');
const uploadCanvas = document.getElementById('upload-canvas');
const uploadCtx = uploadCanvas.getContext('2d');
const uploadControls = document.getElementById('upload-controls');
const btnClearUpload = document.getElementById('btn-clear-upload');
const btnAnalyzeUpload = document.getElementById('btn-analyze-upload');

const mainEmoji = document.getElementById('main-emoji');
const mainEmotionName = document.getElementById('main-emotion-name');
const mainConfidence = document.getElementById('main-confidence');
const demoAlert = document.getElementById('demo-mode-alert');

const statusCnn = document.getElementById('status-cnn');

// State Variables
let webcamStream = null;
let webcamInterval = null;
let currentTab = 'webcam';
const activeModel = 'cnn';
let isProcessingWebcam = false;

const EMOJI_MAP = {
    'happy': '😊',
    'neutral': '😐',
    'surprise': '😮',
    'sad': '😢',
    'angry': '😠',
    'fear': '😨',
    'disgust': '🤢',
    'standby': '🤖'
};

// Start Up: Check Backend Status
async function checkSystemStatus() {
    try {
        const response = await fetch('/api/status');
        if (response.ok) {
            const data = await response.json();
            updateStatusPill(statusCnn, data.models_available.cnn ? 'online' : 'demo', data.models_available.cnn ? 'Live' : 'Demo');
        } else {
            setAllOffline();
        }
    } catch (e) {
        console.error("Could not check status:", e);
        setAllOffline();
    }
}

function updateStatusPill(pillEl, status, label) {
    pillEl.className = `status-pill ${status}`;
    pillEl.querySelector('.status-label').textContent = label;
}

function setAllOffline() {
    updateStatusPill(statusCnn, 'offline', 'Offline');
}

// Tab Switching logic
tabBtns.forEach(btn => {
    btn.addEventListener('click', () => {
        const tabName = btn.dataset.tab;
        if (tabName === currentTab) return;
        
        tabBtns.forEach(b => b.classList.remove('active'));
        tabContents.forEach(c => c.classList.remove('active'));
        
        btn.classList.add('active');
        document.getElementById(`tab-${tabName}`).classList.add('active');
        
        currentTab = tabName;
        
        // Stop camera if moving away from webcam
        if (currentTab !== 'webcam') {
            stopWebcam();
        }
        
        resetDiagnostics();
    });
});



// Webcam Controls
async function startWebcam() {
    try {
        resetDiagnostics();
        webcamStream = await navigator.mediaDevices.getUserMedia({ 
            video: { 
                width: { ideal: 640 },
                height: { ideal: 480 },
                facingMode: "user"
            }, 
            audio: false 
        });
        
        video.srcObject = webcamStream;
        webcamPlaceholder.style.display = 'none';
        btnStartWebcam.disabled = true;
        btnStopWebcam.disabled = false;
        btnSnapshot.disabled = false;
        videoContainer.classList.add('processing');
        
        // Setup canvas sizing once video metadata is loaded
        video.onloadedmetadata = () => {
            canvas.width = video.videoWidth;
            canvas.height = video.videoHeight;
        };
        
        // Start capture loop (approx. 4 frames per second)
        webcamInterval = setInterval(processWebcamFrame, 250);
        
    } catch (err) {
        console.error("Error accessing webcam:", err);
        alert("Could not access camera. Please check camera permissions.");
        stopWebcam();
    }
}

function stopWebcam() {
    if (webcamInterval) {
        clearInterval(webcamInterval);
        webcamInterval = null;
    }
    
    if (webcamStream) {
        webcamStream.getTracks().forEach(track => track.stop());
        webcamStream = null;
    }
    
    video.srcObject = null;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    webcamPlaceholder.style.display = 'flex';
    btnStartWebcam.disabled = false;
    btnStopWebcam.disabled = true;
    btnSnapshot.disabled = true;
    videoContainer.classList.remove('processing');
}

btnStartWebcam.addEventListener('click', startWebcam);
btnStopWebcam.addEventListener('click', stopWebcam);

// Process Webcam Frame
async function processWebcamFrame() {
    if (isProcessingWebcam) return;
    isProcessingWebcam = true;
    
    try {
        // Create an offscreen canvas to capture a frame
        const offscreenCanvas = document.createElement('canvas');
        offscreenCanvas.width = video.videoWidth;
        offscreenCanvas.height = video.videoHeight;
        const oCtx = offscreenCanvas.getContext('2d');
        oCtx.drawImage(video, 0, 0, video.videoWidth, video.videoHeight);
        
        // Export frame as compressed JPEG
        const base64Img = offscreenCanvas.toDataURL('image/jpeg', 0.7);
        
        const response = await fetch('/api/predict', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                image: base64Img,
                model_type: activeModel
            })
        });
        
        if (response.ok) {
            const data = await response.json();
            drawDetections(data.detections, canvas, ctx);
            updateDiagnostics(data.detections, data.model_status);
        }
    } catch (e) {
        console.error("Error in webcam prediction loop:", e);
    } finally {
        isProcessingWebcam = false;
    }
}

// Draw Bounding Boxes and labels on Canvas
function drawDetections(detections, canvasEl, canvasCtx) {
    canvasCtx.clearRect(0, 0, canvasEl.width, canvasEl.height);
    
    if (!detections || detections.length === 0) return;
    
    detections.forEach(det => {
        const [x, y, w, h] = det.box;
        const label = `${det.emotion.toUpperCase()} (${Math.round(det.confidence * 100)}%)`;
        
        // Set dynamic glowing color based on model active type
        const color = activeModel === 'cnn' ? '#6366f1' : '#06b6d4';
        
        // Draw Rounded Box
        canvasCtx.strokeStyle = color;
        canvasCtx.lineWidth = 4;
        canvasCtx.shadowBlur = 12;
        canvasCtx.shadowColor = color;
        
        // Rounded rectangle draw helper
        canvasCtx.beginPath();
        const r = 8; // radius
        canvasCtx.moveTo(x + r, y);
        canvasCtx.lineTo(x + w - r, y);
        canvasCtx.quadraticCurveTo(x + w, y, x + w, y + r);
        canvasCtx.lineTo(x + w, y + h - r);
        canvasCtx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
        canvasCtx.lineTo(x + r, y + h);
        canvasCtx.quadraticCurveTo(x, y + h, x, y + h - r);
        canvasCtx.lineTo(x, y + r);
        canvasCtx.quadraticCurveTo(x, y, x + r, y);
        canvasCtx.closePath();
        canvasCtx.stroke();
        
        // Draw Text Label Background
        canvasCtx.fillStyle = color;
        canvasCtx.shadowBlur = 0; // reset shadow
        const txtWidth = canvasCtx.measureText(label).width + 12;
        canvasCtx.fillRect(x, y - 24, txtWidth, 24);
        
        // Draw Text Label
        canvasCtx.fillStyle = '#ffffff';
        canvasCtx.font = 'bold 12px "Plus Jakarta Sans", sans-serif';
        canvasCtx.fillText(label, x + 6, y - 8);
    });
}

// Update Diagnostics View on the Right Side Panel
function updateDiagnostics(detections, modelStatus) {
    if (modelStatus === 'demo') {
        demoAlert.style.display = 'flex';
    } else {
        demoAlert.style.display = 'none';
    }
    
    if (!detections || detections.length === 0) {
        resetDiagnostics();
        return;
    }
    
    // Showcase predictions of the primary detected face
    const primaryFace = detections[0];
    const emotion = primaryFace.emotion;
    const confidence = primaryFace.confidence;
    const probs = primaryFace.probabilities;
    
    mainEmoji.textContent = EMOJI_MAP[emotion] || '🤖';
    mainEmotionName.textContent = emotion.charAt(0).toUpperCase() + emotion.slice(1);
    mainConfidence.textContent = `${Math.round(confidence * 100)}%`;
    
    // Update progress bars
    for (const [emo, val] of Object.entries(probs)) {
        const row = document.querySelector(`.prob-row[data-emotion="${emo}"]`);
        if (row) {
            row.classList.add('active');
            row.querySelector('.prob-val').textContent = `${Math.round(val * 100)}%`;
            row.querySelector('.prob-bar-fill').style.width = `${Math.round(val * 100)}%`;
        }
    }
}

function resetDiagnostics() {
    mainEmoji.textContent = '🤖';
    mainEmotionName.textContent = 'Standby';
    mainConfidence.textContent = '0%';
    demoAlert.style.display = 'none';
    
    document.querySelectorAll('.prob-row').forEach(row => {
        row.classList.remove('active');
        row.querySelector('.prob-val').textContent = '0%';
        row.querySelector('.prob-bar-fill').style.width = '0%';
    });
}

// Drag & Drop Image Upload Controls
dropzone.addEventListener('dragover', (e) => {
    e.preventDefault();
    dropzone.classList.add('drag-active');
});

dropzone.addEventListener('dragleave', () => {
    dropzone.classList.remove('drag-active');
});

dropzone.addEventListener('drop', (e) => {
    e.preventDefault();
    dropzone.classList.remove('drag-active');
    
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
        handleUploadFile(e.dataTransfer.files[0]);
    }
});

fileInput.addEventListener('change', (e) => {
    if (e.target.files && e.target.files[0]) {
        handleUploadFile(e.target.files[0]);
    }
});

let uploadedFileObj = null;

function handleUploadFile(file) {
    if (!file.type.startsWith('image/')) {
        alert("Please drop a valid image file.");
        return;
    }
    
    uploadedFileObj = file;
    const reader = new FileReader();
    reader.onload = (e) => {
        uploadPreviewImg.src = e.target.result;
        dropzonePrompt.style.display = 'none';
        uploadPreviewWrapper.style.display = 'block';
        uploadControls.style.display = 'flex';
        
        uploadPreviewImg.onload = () => {
            uploadCanvas.width = uploadPreviewImg.clientWidth;
            uploadCanvas.height = uploadPreviewImg.clientHeight;
            uploadCtx.clearRect(0, 0, uploadCanvas.width, uploadCanvas.height);
        };
        
        resetDiagnostics();
    };
    reader.readAsDataURL(file);
}

btnClearUpload.addEventListener('click', () => {
    uploadedFileObj = null;
    uploadPreviewImg.src = '';
    uploadPreviewWrapper.style.display = 'none';
    dropzonePrompt.style.display = 'flex';
    uploadControls.style.display = 'none';
    uploadCtx.clearRect(0, 0, uploadCanvas.width, uploadCanvas.height);
    resetDiagnostics();
});

btnAnalyzeUpload.addEventListener('click', async () => {
    if (!uploadedFileObj) return;
    
    const formData = new FormData();
    formData.append('file', uploadedFileObj);
    formData.append('model_type', activeModel);
    
    try {
        btnAnalyzeUpload.disabled = true;
        btnAnalyzeUpload.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Analyzing...';
        
        const response = await fetch('/api/predict-file', {
            method: 'POST',
            body: formData
        });
        
        if (response.ok) {
            const data = await response.json();
            
            // Adjust canvas sizing to overlay the displayed preview image accurately
            uploadCanvas.width = uploadPreviewImg.clientWidth;
            uploadCanvas.height = uploadPreviewImg.clientHeight;
            
            // Compute scale factor
            const naturalW = uploadPreviewImg.naturalWidth;
            const naturalH = uploadPreviewImg.naturalHeight;
            const clientW = uploadPreviewImg.clientWidth;
            const clientH = uploadPreviewImg.clientHeight;
            
            const scaleX = clientW / naturalW;
            const scaleY = clientH / naturalH;
            
            // Map box coordinates to fit preview dimensions
            const mappedDetections = data.detections.map(det => {
                const [x, y, w, h] = det.box;
                return {
                    ...det,
                    box: [x * scaleX, y * scaleY, w * scaleX, h * scaleY]
                };
            });
            
            drawDetections(mappedDetections, uploadCanvas, uploadCtx);
            updateDiagnostics(data.detections, data.model_status);
        }
    } catch (e) {
        console.error("Error analyzing uploaded file:", e);
        alert("Failed to analyze image.");
    } finally {
        btnAnalyzeUpload.disabled = false;
        btnAnalyzeUpload.innerHTML = '<i class="fa-solid fa-magnifying-glass-chart"></i> Analyze Image';
    }
});

// Snapshot Mode (From active webcam stream)
btnSnapshot.addEventListener('click', () => {
    if (!webcamStream) return;
    
    // Draw current frame to snapshot and switch tabs
    const offscreenCanvas = document.createElement('canvas');
    offscreenCanvas.width = video.videoWidth;
    offscreenCanvas.height = video.videoHeight;
    const oCtx = offscreenCanvas.getContext('2d');
    
    // Draw mirrored to get natural photo
    oCtx.translate(video.videoWidth, 0);
    oCtx.scale(-1, 1);
    oCtx.drawImage(video, 0, 0, video.videoWidth, video.videoHeight);
    
    offscreenCanvas.toBlob((blob) => {
        const file = new File([blob], "snapshot.jpg", { type: "image/jpeg" });
        
        // Trigger tab change to upload and simulate load
        const uploadTabBtn = document.querySelector('.tab-btn[data-tab="upload"]');
        uploadTabBtn.click();
        
        handleUploadFile(file);
    }, 'image/jpeg');
});

// Run Initial Diagnostics Check
checkSystemStatus();
// Check again periodically (every 5 seconds) to detect when model is put in folder
setInterval(checkSystemStatus, 5000);
