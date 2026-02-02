---
title: Cortex AI Video Intelligence
emoji: 🧠
colorFrom: gray
colorTo: blue
sdk: docker
app_port: 7860
pinned: false
---

# Cortex AI Video Intelligence Platform

[![Hugging Face Spaces](https://img.shields.io/badge/%F0%9F%A4%97%20Hugging%20Face-Open%20Live%20Demo-blue)](https://huggingface.co/spaces/DeSeRtSoUl/AI_Video-Intelligence-Project)

![Cortex AI Dashboard Preview](screenshot.png)

Advanced AI-powered video analysis engine using Google Gemini 1.5 Pro. Modern Cyberpunk UI for deep video insights.

## Features
- **Deep Video Understanding**: Summaries, Objects, Sentiment, Chapters.
- **Cyberpunk UI**: Advanced React Dashboard with glassmorphism.
- **Viral Clips**: Auto-detects most engaging moments for social media.
- **Brand Safety**: Content moderation scoring for advertisers.
- **Multi-Language**: Hindi translation for executive summaries.
- **Interactive Chat**: Ask the AI Agent anything about the video content.
- **Auth System**: Secure Login/Register workflow with SQLite & JWT.

## Deployment
This space runs a Python Flask backend serving a React Frontend (Static Build).
- **Backend**: Flask
- **Frontend**: React (Vite)
- **AI**: Gemini 1.5 Flash

## Usage
1. **Register**: Create a new operative identity.
2. **Login**: Initialize your session.
3. **Analyze**: Upload a video and get deep intelligence in seconds.

**Note:** If no API Key is configured in the Space Secrets (`GEMINI_API_KEY`), the app runs in Mock Mode.
