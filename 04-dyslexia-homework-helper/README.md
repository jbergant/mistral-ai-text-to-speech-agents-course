# Module 04: Dyslexia Homework Helper

> Snap a photo of homework. Hear it explained simply. Ask follow-up questions out loud.

```
┌────────────────────────────────────────────┐
│  📷 [Take Photo]  📁 [Upload]              │
│                                            │
│  ┌──────────────────────────────────────┐  │
│  │        [homework photo here]         │  │
│  └──────────────────────────────────────┘  │
│                                            │
│  Explain as: [Read It ▼]  Age: [9-10 ▼]   │
│  Voice: [Emma ▼]  [🎙️ Ask a question]      │
│                                            │
│  ─────────────────────────────────────     │
│  ▶  "This worksheet asks you to find..."   │
│     "First, look at the numbers..."        │
└────────────────────────────────────────────┘
```

## What You'll Build

A voice-first homework helper for kids with dyslexia. The child takes a photo of a worksheet; the backend runs OCR and vision in parallel to extract and understand the content; an LLM explains it in clear, age-appropriate language; and Voxtral TTS reads the explanation aloud sentence by sentence with highlighting. The child can ask follow-up questions by talking — no typing required.

Parents can configure the reading level, clone a familiar voice (their own, for example), and choose dyslexia-friendly display settings: OpenDyslexic font, font size, and contrast.

## Prerequisites

- [Module 03](../03-interactive-voice-agent/) — you understand multi-step Mistral API pipelines
- Python 3.10+
- Node 18+ (React frontend)

## Key Concepts

- **OCR + Vision in parallel**: `mistral-ocr-latest` extracts text structure; `pixtral-12b-2409` understands diagrams, charts, and handwriting. Both run concurrently with `asyncio.gather` — the results merge before the LLM sees them.
- **Adaptive `reasoning_effort`**: simple worksheets use `"low"`, multi-step word problems use `"high"`. The backend adjusts automatically based on content complexity.
- **Sentence-level TTS**: the explanation is split into sentences. Each sentence is spoken one at a time, with the corresponding text highlighted on screen — a key accessibility feature for dyslexic readers.
- **`ref_audio` voice cloning**: a parent can record their own voice and have the app use it for all TTS output — making the homework helper feel like a familiar, trusted voice.
- **Dyslexia-friendly UI**: OpenDyslexic font, adjustable font size, high-contrast mode — these aren't cosmetic; they're the difference between usable and not usable for the target audience.

## Mistral APIs Used

| Capability | Model | SDK call |
|---|---|---|
| OCR | `mistral-ocr-latest` | `client.ocr.process()` |
| Vision | `pixtral-12b-2409` | `client.chat.complete()` with base64 image |
| Chat (explanation) | `mistral-small-latest` | `client.chat.complete(reasoning_effort=...)` |
| Realtime STT | `voxtral-mini-transcribe-realtime-2602` | `client.audio.realtime.connect()` |
| TTS | `voxtral-mini-tts-2603` | `client.audio.speech.complete()` |

## Setup & Run

**Backend:**
```bash
cd 04-dyslexia-homework-helper
python -m venv venv && source venv/bin/activate
pip install -r requirements.txt
cp .env.example .env   # add your MISTRAL_API_KEY
python server.py
```

**Frontend (separate terminal):**
```bash
cd 04-dyslexia-homework-helper/frontend
npm install
npm run dev
```

Open `http://localhost:5173`. Use the sample images in `demo/` to test immediately.

## Key Files

| File | What it does |
|---|---|
| `server.py` | FastAPI — parallel OCR + Vision, LLM explanation, sentence-level TTS, STT relay |
| `frontend/src/App.jsx` | React UI — photo capture, explanation panel, voice controls, settings |
| `demo/math.png` | Sample math worksheet for testing |
| `demo/reading.png` | Sample reading comprehension worksheet for testing |
| `SPEC.md` | Full spec — feed to your AI coding tool to regenerate this project |

## Explore Further

1. Upload `demo/math.png` and compare all three explanation modes: "Read It To Me", "Explain It", and "Walk Me Through It" — same content, very different pedagogical approaches
2. Run the same image through OCR-only vs OCR + Vision — for a worksheet with diagrams, vision adds critical context that OCR misses
3. Record a short voice clip of yourself, base64-encode it, and add it as `ref_audio` in the settings — hear your own voice read the explanation back
