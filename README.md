# AURA - Real-Time Facial Expression Analyzer

A premium portfolio web application for real-time facial expression detection using a Custom CNN model trained on the FER-2013 dataset.

![Python](https://img.shields.io/badge/Python-3.10+-blue?logo=python)
![TensorFlow](https://img.shields.io/badge/TensorFlow-2.18-orange?logo=tensorflow)
![FastAPI](https://img.shields.io/badge/FastAPI-0.115-green?logo=fastapi)

## ✨ Features

- **Real-time Webcam Detection** — Live facial expression analysis via browser webcam
- **Image Upload** — Drag & drop or browse image files for analysis
- **7 Emotion Classes** — Angry, Disgust, Fear, Happy, Neutral, Sad, Surprise
- **Bounding Box Overlay** — Visual face detection with glowing bounding boxes
- **Confidence Bars** — Animated probability visualization for all emotions
- **Premium UI** — Glassmorphism design with dark theme and neon accents

## 🏗️ Architecture

```
ekspresi/
├── app/
│   ├── main.py              # FastAPI backend (prediction API + face detection)
│   └── static/
│       ├── index.html        # Main dashboard UI
│       ├── css/style.css     # Glassmorphism design system
│       └── js/app.js         # Webcam capture + API integration
├── best_model.keras          # Trained CNN model (not included, see below)
├── eksppresi.ipynb           # Training notebook (FER-2013)
└── .gitignore
```

## 🚀 Getting Started

### Prerequisites

```bash
pip install fastapi uvicorn tensorflow opencv-python pillow numpy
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

> **Note:** If the model file is not found, the app runs in **Demo Mode** with simulated predictions.

## 🧠 Model Details

- **Architecture**: Custom CNN (6 Conv2D layers + BatchNorm + Dropout)
- **Input**: 48×48 Grayscale images
- **Dataset**: FER-2013 (28,709 training images, 7,178 test images)
- **Validation Accuracy**: ~64.5%
- **Parameters**: ~1.4M trainable

## 📸 Screenshots

The application features a modern dark-themed dashboard with:
- Live/Demo status indicators
- Tab-based input switching (Webcam / Upload)
- Emotion probability map with animated progress bars
- Real-time face detection with glowing bounding boxes

## 🛠️ Tech Stack

| Component | Technology |
|-----------|------------|
| Backend | FastAPI + Uvicorn |
| ML Framework | TensorFlow / Keras |
| Face Detection | OpenCV Haar Cascade |
| Frontend | HTML5, CSS3, JavaScript |
| Fonts | Outfit, Plus Jakarta Sans |
| Icons | Font Awesome 6 |

## 📝 License

This project is for portfolio and educational purposes.
