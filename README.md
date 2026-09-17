# CropIntel - Smart Farming Solutions

CropIntel is an AI-powered smart agriculture platform designed to assist farmers with crop recommendations, yield prediction, plant disease detection, and community-driven collaboration, enabling sustainable and data-driven farming practices.

---

## Table of Contents

- [Overview](#overview)
- [Quick Start](#quick-start)
- [System Architecture](#system-architecture)
- [Core Features](#core-features)
- [Tech Stack](#tech-stack)
- [Project Structure](#project-structure)
- [Environment Variables](#environment-variables)
- [API Keys Guide](#api-keys-guide)
- [Common Issues](#common-issues)

---

## Overview

- AI-driven decision support for modern agriculture
- Early-stage plant disease detection
- Crop yield forecasting using machine learning models
- Collaborative ecosystem for farmers and stakeholders

---

## Quick Start

### 1. Run Backend (Primary - Flask)

```bash
pip install -r config/requirements.txt
python app.py
```

Backend URL: http://localhost:5000

Backend Health Check:
```bash
GET http://localhost:5000/health
```

### 2. Run Frontend

```bash
cd frontend
python -m http.server 8000
```

Frontend URL: http://localhost:8000

Note: Backend and frontend must be running simultaneously for proper functionality.

---

## System Architecture

1. User Input: Soil data and plant images
2. Backend Processing: Flask APIs and model routing
3. ML Inference:
   - CNNs for disease detection
   - Random Forest / XGBoost for crop recommendation
   - Regression models for yield prediction
4. Output: Predictions with insights and actions

---

## Core Features

- Crop Recommendation
- Fertilizer Recommendation
- Yield Prediction
- Disease Detection
- AI Chatbot: Platform guidance and agriculture support
- Farmer Community
- Shopkeeper Listings

---

## Tech Stack

### Frontend
- HTML5
- CSS3
- JavaScript (ES6)

### Backend
- Python (Flask)
- Node.js (Optional Chatbot Server)

### Machine Learning
- TensorFlow
- Scikit-learn
- OpenCV

### Database & DevOps
- MySQL
- MongoDB
- Firebase
- Docker

---

## Project Structure

```text
AgriTech_Project_1/
├── app.py                      # Flask Backend
├── frontend/                   # Frontend UI (HTML, CSS, JS)
├── backend/                    # Backend logic
├── ml-training/                # ML Models and training notebooks
├── services/                   # Microservices
├── database/                   # Database schemas and migrations
├── docs/                       # Documentation
├── tests/                      # Automated tests
├── config/                     # Configuration files
└── README.md                   # This file
```

---

## Environment Variables

Create a `.env` file in the root directory:

```bash
GEMINI_API_KEY=your_api_key
FIREBASE_API_KEY=your_key
FIREBASE_AUTH_DOMAIN=your_project.firebaseapp.com
FIREBASE_PROJECT_ID=your_project_id
FIREBASE_STORAGE_BUCKET=your_bucket.appspot.com
FIREBASE_MESSAGING_SENDER_ID=your_sender_id
FIREBASE_APP_ID=your_app_id
FIREBASE_MEASUREMENT_ID=your_measurement_id
```

---

## API Keys Guide

- Gemini API Key: Generate from Google AI Studio.
- Firebase Keys: Get keys for your project from the Firebase Console.
- Store API keys in the `.env` file (never commit to the repository).

---

## Common Issues & Fixes

- ModuleNotFoundError: Run `pip install -r config/requirements.txt`
- Firebase config error: Ensure `.env` values match Firebase Console
- CORS issue: Make sure backend runs before frontend
- Port already in use: Change port in `app.py` or stop previous process
