# Reverse - Shot Analyzer

Reverse is a Next.js web application that breaks down videos and provides a brutally honest, shot-by-shot critique. Upload a video file or paste a YouTube/Google Drive link, and the app detects every scene to analyze shot type, camera movement, motion design style, color grading, composition, pacing, and more.

## Features
- **Video Upload & URL Support:** Drop an MP4, MOV, AVI, or MKV, or simply paste a URL.
- **Scene Detection:** Powered by PySceneDetect and FFmpeg.
- **AI-Powered Analysis:** Utilizes Gemini 2.5 Flash to generate insightful critiques and ratings for every scene.
- **Exportable Results:** Download the shot-by-shot analysis as a CSV file.

## Tech Stack
- **Frontend:** Next.js (App Router), React, Tailwind CSS, shadcn/ui
- **Backend/API:** Next.js API Routes, PySceneDetect, FFmpeg
- **AI Model:** Google Gemini (Generative AI)

## Getting Started

First, install the dependencies:
```bash
npm install
```

Then, run the development server:
```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

## Environment Variables

Make sure to create a `.env.local` file in the root directory with your required environment variables (e.g., your Gemini API key).

## Prerequisites

Ensure you have **FFmpeg** and **PySceneDetect** installed on your system or server environment, as they are required for the scene detection process.
