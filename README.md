# ◼ Face Analytics

> A collection of neural-powered biometric analysis modules built for South Asian demographic research.

---

## Overview

**Face Analytics** is a modular research platform composed of four distinct AI-powered computer-vision modules. Each module targets a specific biometric analysis domain, built with modern web technologies and client-side ML inference for privacy-preserving, real-time analysis.

The platform is calibrated for **South Asian / Sri Lankan** demographic contexts, with bias-correction layers applied to standard pre-trained models to improve accuracy for underrepresented feature distributions.

---

## Modules

| Module | Status | Stack |
|---|---|---|
| [Age & Gender Detection](#-age--gender-detection) | ✅ Active | Next.js, face-api.js, TailwindCSS |
| [Cross-Cultural Emotion Detection](#-cross-cultural-emotion-detection) | 🔧 In Development | — |
| [Deep Fake Identification](#-deep-fake-identification) | 🔧 In Development | — |
| [Skin Tone & Clearness Identification](#-skin-tone--clearness-identification) | 🔧 In Development | — |

---

## ◼ Age & Gender Detection

**`/Age and Gender Detection`** — The flagship module of the platform. A real-time webcam-based demographic analysis engine branded as **Faceo**.

### What It Does

- Streams live video from the user's webcam
- Detects a single face using `TinyFaceDetector` (optimised for speed)
- Estimates **age** and **gender** via `ageGenderNet`
- Tags all samples with a **regional ethnicity** label (`South Asian`) for deployment context
- Runs a **120-second timed analysis session**, accumulating temporal samples every 100ms
- Generates a **Demographic Analysis Certificate** (PDF export) at the end of each session

### Key Features

| Feature | Details |
|---|---|
| Real-time detection | ~100ms inference loop with TinyFaceDetector |
| Bias correction | `+5 year` female age offset (compensates for model underestimation) |
| Subject continuity | 1.5s grace period on face loss before pausing session |
| Session telemetry | Live age, gender, confidence, ethnicity, sample count |
| PDF report export | Printable Demographic Analysis Certificate |
| Dark / Light theme | Full system with `useTheme` context provider |
| Splash loading screen | Animated startup with staged model loading progress |

### Tech Stack

```
Next.js 16       →  App Router, SSR-free client components
React 19         →  UI rendering
@vladmandic/face-api  →  Face detection + AgeGenderNet inference
Framer Motion    →  Smooth transitions and micro-animations
Lucide React     →  Icon system
TailwindCSS 4    →  Utility-first styling
TypeScript 5     →  Type safety
```

### Custom Model

A custom MobileNetV2 model trained for the Sri Lankan demographic context is served from:

```
public/models/lankan/model.json
```

This is loaded alongside the standard face-api.js model suite for enhanced regional accuracy.

### Getting Started

```bash
# Navigate to the project folder
cd "Age and Gender Detection"

# Install dependencies
npm install

# Start the development server
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

> **Note:** The app requires webcam access. Allow camera permissions when prompted.

### How to Use

1. The app loads with an animated **Faceo** splash screen while models initialise
2. Position your face in the frame
3. Click **Begin Analysis** to start a 120-second session
4. Watch real-time telemetry update: Age · Gender · Ethnicity · Accuracy · Samples
5. The session auto-completes at 0:00 and redirects to the **Results** page
6. Download your **Demographic Analysis Certificate** as a PDF

### Results Page

After a session, the `/results` page shows:

- Estimated age (with range and standard deviation across the session)
- Verified gender (with % agreement across frames)
- Regional profile (South Asian / Sri Lankan)
- Detection accuracy and gender confidence metrics
- Temporal sample count and session duration
- A **Neural Signature** hash for the session
- PDF export of the full certificate


### Model Pipeline (Age & Gender)

```
Webcam Stream
    ↓
TinyFaceDetector (320px input, 0.2 score threshold)
    ↓
FaceLandmark68TinyNet
    ↓
AgeGenderNet
    ↓
Bias Correction Layer (female +5yr offset)
    ↓
Session Telemetry → LocalStorage → Results Page
```

### Session Data Flow

Detection data is accumulated in a ref-based buffer (`sessionDataRef`) during the session to avoid React re-render overhead. On session completion, the buffer is serialised to `localStorage` under the key `faceo_session_data` and the router navigates to `/results`.

---

## Research Context

This platform was built to explore and mitigate **demographic bias** in pre-trained facial analysis models. Standard models (trained predominantly on Western datasets) systematically underperform on South Asian facial features, particularly in:

- Age estimation (tendency to overestimate by 5–15 years)
- Gender classification confidence at lower resolutions

The calibration work and custom `lankan` model are direct responses to these observed biases during live testing.

**Relevant model architectures:**
- MobileNetV2 (backbone for AgeGenderNet)
- TinyFaceDetector (SSD-based, optimised for speed)
- face-api.js by @vladmandic

---

## License

This is a private research project. All rights reserved.

---

<div align="center">
  <sub>Faceo v3.0.0 · Powered by face-api.js · South Asia Deployment Region</sub>
</div>
