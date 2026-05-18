# Module 02: Voice Assistant with Voice Cloning

> Press Space, ask anything, hear the answer spoken back — in any voice, including yours.

```
┌──────────────────────────────────────┐
│  Persona: [General Helper ▼]         │
│  Voice:   [Léa ▼]                    │
│                                      │
│    ●  LISTENING...                   │
│  ┌──────────────────────────────┐    │
│  │ You: "What's a transformer?" │    │
│  │ 🤖: "Great question — a      │    │
│  │     transformer is..."       │    │
│  └──────────────────────────────┘    │
│                                      │
│         [Hold SPACE to talk]         │
└──────────────────────────────────────┘
```

## What You'll Build

A turn-based voice assistant: press Space (or tap the mic button), ask a question, watch it transcribe, see the LLM think, and hear the answer spoken back. Four persona presets ship out of the box — General Helper, Technical Tutor, Course Q&A, and Sarcastic Dev — and you can swap voices or clone your own.

## Prerequisites

- [Module 01](../01-live-subtitling/) — you understand the realtime STT relay pattern
- Python 3.10+

## Key Concepts

- **STT → LLM → TTS pipeline**: three Mistral API calls in sequence — transcribe the audio, generate a response, speak it back
- **State machine**: `idle → listening → thinking → speaking → error` — the UI reflects state at every moment so the user always knows what's happening
- **`ref_audio` voice cloning**: pass a base64-encoded MP3 of any voice to the TTS API and it clones it inline — no account setup, no paid tier, no separate API call. This is Mistral's free-plan voice cloning.
- **`voices.create()` is different**: that API creates a persistent named voice — it's a paid-only feature. `ref_audio` is the free alternative.
- **Emotion steering**: the TTS prompt accepts natural language cues — "speak warmly and slowly" changes delivery without switching models.

## Mistral APIs Used

| Capability | Model | SDK call |
|---|---|---|
| Realtime STT | `voxtral-mini-transcribe-realtime-2602` | `client.audio.realtime.connect()` |
| Chat | `mistral-small-latest` | `client.chat.complete()` |
| TTS | `voxtral-mini-tts-2603` | `client.audio.speech.complete()` |
| Voice cloning | `voxtral-mini-tts-2603` | `speech.complete(ref_audio=base64_mp3)` |

## Setup & Run

```bash
cd 02-voice-assistant
python -m venv venv && source venv/bin/activate
pip install -r requirements.txt
cp .env.example .env   # add your MISTRAL_API_KEY
python server.py
```

Open `http://localhost:8765`. Press Space to talk.

## Key Files

| File | What it does |
|---|---|
| `server.py` | FastAPI — STT WebSocket endpoint + `/chat` + `/tts` REST endpoints |
| `static/index.html` | UI — state badge, persona selector, voice dropdown, conversation history |
| `static/app.js` | Space-bar push-to-talk, state machine, audio playback |
| `static/style.css` | Styling |
| `SPEC.md` | Full spec — feed to your AI coding tool to regenerate this project |

## Explore Further

1. Record 15 seconds of your own voice as an MP3, base64-encode it, and pass it as `ref_audio` — the assistant will speak in your voice
2. Switch to the "Sarcastic Dev" persona and ask it to explain recursion — the system prompt dramatically changes the character of responses
3. Try `reasoning_effort="high"` in the chat call for a hard technical question and compare the response quality vs default
