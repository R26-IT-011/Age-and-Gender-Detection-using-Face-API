# ◼ Faceo — Neural Age & Gender Analytics

> Real-time webcam-based demographic analysis engine, calibrated for South Asian contexts.

**Version:** 3.0.0 · **Engine:** face-api.js · **Region:** South Asia

---

## Getting Started

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) — webcam access required.

---

## Tech Stack

| Package | Version | Purpose |
|---|---|---|
| Next.js | 16.2.2 | App framework (App Router) |
| React | 19.2.4 | UI |
| @vladmandic/face-api | ^1.7.15 | Face detection + age/gender inference |
| Framer Motion | ^12.38.0 | Animations |
| Lucide React | ^1.7.0 | Icons |
| TailwindCSS | ^4 | Styling |
| TypeScript | ^5 | Type safety |

---

## Project Structure

```
src/
  app/
    page.tsx          # Main detection dashboard (Faceo)
    results/
      page.tsx        # Post-session results & PDF export
    layout.tsx        # Root layout with ThemeProvider
  lib/
    theme-provider.tsx # Dark/light theme context

public/
  models/             # face-api.js model weights
    lankan/           # Custom MobileNetV2 (Sri Lankan context)
  faceo-logo.png
  faceo-logo-dark.png
```

---

## Detection Pipeline

```
Webcam (640×480)
  → TinyFaceDetector (inputSize: 320, threshold: 0.2)
  → FaceLandmark68TinyNet
  → AgeGenderNet
  → Bias correction (+5yr for Female)
  → Session buffer (100ms loop)
  → localStorage on session end
  → /results page
```

---

## Session Flow

1. Models load on mount (TinyFaceDetector → Landmarks → AgeGenderNet → Camera)
2. User clicks **Begin Analysis** → 120-second countdown starts
3. Face detections sampled every **100ms** into `sessionDataRef`
4. If face is lost > 30 frames (~3s), session pauses with **Applicant Missing** overlay
5. Session auto-completes at `0:00` → data saved to `localStorage` → navigate to `/results`

---

## Bias Correction

The `ageGenderNet` model systematically underestimates female age by ~5 years due to training data imbalance. A `+5` year offset is applied for female-classified subjects:

```ts
const age = gender === 'Female' ? rawAge + FEMALE_AGE_OFFSET : rawAge;
```

Ethnicity is statically set to `'South Asian'` as a deployment region constant.

---

## Scripts

```bash
npm run dev     # Start development server (localhost:3000)
npm run build   # Build production bundle
npm run start   # Start production server
npm run lint    # Run ESLint
```

---

<sub>Part of the **Face Analytics** research platform · Private use only</sub>
