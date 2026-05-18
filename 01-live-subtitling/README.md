# Module 01: Live Subtitling App

> Real-time browser subtitles as you speak — plus offline transcription with speaker diarization, word timestamps, and context biasing.

```
┌─────────────────────────────────────────┐
│  🔴 LIVE  [Start]  [Stop]               │
│                                         │
│  ▒▒ you're speaking right now...        │
│  ─────────────────────────────────────  │
│  Final: "This is the first sentence."   │
│  Final: "And here is the second one."   │
│                                         │
├─────────────────────────────────────────┤
│  OFFLINE TRANSCRIPTION                  │
│  [Choose file]  [Transcribe]            │
│  ☑ Diarization  ☑ Word timestamps      │
└─────────────────────────────────────────┘
```

## What You'll Build

A FastAPI web app with two modes: (1) click Start and see live rolling subtitles as you speak, with partial text while you're mid-sentence and finalized captions once the model commits; (2) upload an audio file and get a full transcript with speaker labels, per-word timing, and optional context biasing.

## Prerequisites

- [Module 00](../00-getting-started/) completed — you understand the SDK basics
- Python 3.10+

## Key Concepts

- **WebSocket relay pattern**: browser → FastAPI WebSocket → Voxtral Realtime → browser. You can't connect the browser directly to Mistral; the backend relays the audio stream.
- **Partial vs final transcripts**: Voxtral emits `transcript.partial` events while you're speaking and `transcript.final` when it commits. The UI shows both.
- **Dual-delay trick**: Voxtral's latency is tunable. `fast` (~240ms), `balanced` (~480ms), `accurate` (~2.4s) — trade-off between responsiveness and accuracy.
- **PCM16 format**: the browser's MediaRecorder doesn't output PCM16 natively. The frontend converts audio to 16kHz mono PCM16 before sending.
- **Speaker diarization**: offline transcription can label who said what — useful for meetings and interviews.

## Mistral APIs Used

| Capability | Model | SDK call |
|---|---|---|
| Realtime STT | `voxtral-mini-transcribe-realtime-2602` | `client.audio.realtime.connect()` |
| Offline STT | `voxtral-mini-latest` | `client.audio.transcriptions.complete()` |

## Setup & Run

```bash
cd 01-live-subtitling
python -m venv venv && source venv/bin/activate
pip install -r requirements.txt   # includes mistralai[realtime]
cp .env.example .env              # add your MISTRAL_API_KEY
python server.py
```

Open `http://localhost:8765` in your browser.

> **Common gotcha**: the `[realtime]` extra is required. `pip install mistralai` alone won't include WebSocket support.

## Key Files

| File | What it does |
|---|---|
| `server.py` | FastAPI backend — WebSocket relay to Voxtral Realtime + REST endpoint for offline transcription |
| `static/index.html` | UI layout — two panels: live subtitles and file upload |
| `static/app.js` | Browser audio capture (MediaRecorder → PCM16), WebSocket client, subtitle rendering |
| `static/style.css` | Styling |
| `offline_transcribe.py` | CLI demo for offline transcription |
| `offline_diarization.py` | CLI demo for speaker diarization |
| `offline_word_timestamps.py` | CLI demo for per-word timing |
| `SPEC.md` | Full spec — feed to your AI coding tool to regenerate this project |

## Explore Further

1. Switch between `fast`, `balanced`, and `accurate` latency presets while speaking a technical sentence — hear the difference in responsiveness vs accuracy
2. Record a 2-person conversation, upload it, and enable diarization — see the speaker labels appear
3. Try context biasing: pass a list of unusual proper nouns (brand names, product codes) in the `context` parameter and test recognition accuracy with and without it
