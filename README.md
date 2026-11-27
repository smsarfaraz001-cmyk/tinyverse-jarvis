# TinyVerse AI — JARVIS Web App

A responsive dark, blue/cyan dashboard inspired by the supplied TinyVerse AI reference image. Includes a Grok text chat backend and xAI speech-to-text + text-to-speech routes.

## Requirements
- Node.js 18.18+ (Node 20 LTS recommended)
- An xAI API key for live Grok and xAI voice features

## Run locally
1. Extract the ZIP and open the project folder in a terminal.
2. Run `npm install`.
3. Copy `.env.example` to `.env`.
4. Put your xAI API key in `.env` as `XAI_API_KEY=...`.
5. Run `npm run dev`.
6. Open `http://localhost:5173`.

The Vite development server proxies `/api` requests to the Express backend on port 8787.

## Included API routes
- `GET /api/health` — backend and configuration status
- `POST /api/chat` — xAI Responses API (`grok-4.7` by default)
- `POST /api/transcribe` — xAI STT (`grok-voice-transcribe-2.0`)
- `POST /api/speak` — xAI TTS (`voice_id=eve`, `language=auto`)

Voice flow is push-to-talk: record a short clip, transcribe it with xAI, send the transcript to Grok, then play the response with xAI TTS. This provides Hindi/English transcription and automatic TTS language selection. It is not an always-on wake-word listener or a full-duplex realtime voice session.

## Security
- Keep `XAI_API_KEY` only in the server `.env` file.
- Never add the key to frontend code or commit `.env` to source control.
- Use HTTPS in production and add authentication/rate limits before exposing the backend publicly.

## Notes
- Browser microphone access requires localhost or HTTPS and user permission.
- System metrics in this UI are intentionally represented as service/configuration status, not fabricated CPU/RAM/battery readings.
- Notes, browser opening and calculator shortcuts are interface starter actions; they are not connected to external accounts or device-level automation.
