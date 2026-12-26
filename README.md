# HydroSprout

**HydroSprout** is an IoT-based Smart Automated Irrigation System powered by **ESP32-C6** and **TypeScript**. It monitors soil moisture, plant health, water levels, temperature, and humidity in real time with automated pump control.

## Features
- **Real-Time Monitoring:** Tracks soil moisture, temperature, humidity, and water tank levels.
- **Smart Watering:** Predicts watering needs and automates pump control.
- **Live Dashboard:** Interactive web console for sensor data and device controls.

## Tech Stack
- **Hardware:** ESP32-C6
- **Frontend:** React, TypeScript, Vite

## How to Run Locally

*(Optional: Copy `.env.example` to `.env` and add your API key if using AI features.)*

```bash
git clone https://github.com/kharolemohit340/HydroSprout.git
cd HydroSprout
npm install --legacy-peer-deps
npm install react-is --legacy-peer-deps
npm run dev
```
Open http://localhost:3000 in your browser to view the app.
