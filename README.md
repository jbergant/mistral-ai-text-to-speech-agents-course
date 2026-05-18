# Build with Mistral AI: Voice, Vision, and Intelligent Agents

> Course project repository for the Udemy course **"Build with Mistral AI: Voice, Vision, and Intelligent Agents"**

[![Python](https://img.shields.io/badge/Python-3.10%2B-3776AB?style=flat-square&logo=python&logoColor=white)](https://python.org)
[![Mistral SDK](https://img.shields.io/badge/mistralai-2.3.1-FF7000?style=flat-square)](https://pypi.org/project/mistralai/)
[![Free Plan](https://img.shields.io/badge/works%20on-free%20plan-22c55e?style=flat-square)](https://console.mistral.ai)
[![License](https://img.shields.io/badge/license-MIT-blue?style=flat-square)](LICENSE)

---

## What you'll build

Five real applications — not toy demos. Each project is fully functional and deployable, built spec-first using AI coding tools the way professional developers work today.

| Project | What it does | Key Mistral capabilities |
|---|---|---|
| **Module 0** — Getting Started | 7 standalone scripts covering every core API feature | Chat, reasoning, streaming, function calling, vision, TTS |
| **Project 1** — Live Subtitling | Real-time browser subtitles + offline file transcription | Voxtral Realtime STT, diarization, word timestamps |
| **Project 2** — Voice Assistant | Talk to ask, hear the answer — turn-based voice FAQ | Voxtral STT + TTS, voice cloning with `ref_audio` |
| **Project 3** — Interactive Voice Agent | Full-duplex conversation with barge-in and function calls | Voxtral Realtime, silence detection, TTS streaming |
| **Project 4** — Dyslexia Homework Helper | Snap a homework photo, hear it explained simply | Pixtral vision, Mistral OCR, TTS, voice cloning |
| **Project 5** — Multi-Agent Assistant | Complex tasks routed across specialist agents | Agents API, MCP tools, code execution, web search |

---

## How this course works

This isn't a type-along course. You learn to think like an architect:

1. **Understand the architecture** — how the pieces connect and why each one exists
2. **Read the spec** — each project has a `SPEC.md` you feed to your AI coding tool (Claude Code, Cursor, Copilot)
3. **Build with AI** — generate the boilerplate; the course focuses on the Mistral-specific parts that matter
4. **Deep dive** — course videos walk through only the Mistral API code: models, voice cloning, agent handoffs, MCP

This is the skill that transfers to every future API — knowing what to build, not how to type boilerplate.

---

## Prerequisites

- Python 3.10+
- A [Mistral AI account](https://console.mistral.ai) — everything in this course works on the **free plan**
- Basic Python experience; basic JavaScript/HTML for the web projects

---

## Quick start

```bash
# Clone this repo
git clone git@github.com:jbergant/mistral-ai-text-to-speech-agents-course.git
cd mistral-ai-text-to-speech-agents-course

# Set your API key
export MISTRAL_API_KEY=your_key_here

# Run your first API call (Module 0)
cd project-0-getting-started
pip install -r requirements.txt
python 01_first_api_call.py
```

---

## Project structure

```
├── project-0-getting-started/     # 7 standalone scripts — the API foundation
│   ├── 01_first_api_call.py       # Chat completions + token usage
│   ├── 02_model_comparison.py     # Small vs Large — quality vs cost
│   ├── 03_complex_reasoning.py    # Configurable reasoning effort
│   ├── 04_streaming.py            # Streaming responses
│   ├── 05_function_calling.py     # Tool use + function loop
│   ├── 06_vision.py               # Image understanding (base64)
│   ├── 07_voxtral_tts.py          # Text-to-speech + voice cloning
│   └── SPEC.md                    # Student spec for this module
│
├── project-1-live-subtitling/     # Voxtral real-time STT web app
│   ├── server.py                  # FastAPI + WebSocket relay
│   ├── static/                    # Vanilla HTML/CSS/JS frontend
│   ├── requirements.txt
│   └── SPEC.md
│
├── project-2-voice-assistant/     # Turn-based voice assistant
│   ├── server.py                  # FastAPI orchestration
│   ├── static/                    # Vanilla HTML/CSS/JS frontend
│   ├── requirements.txt
│   └── SPEC.md
│
├── project-3-interactive-voice-agent/  # Full-duplex voice agent
│   ├── server.py                       # FastAPI + VoiceSession state machine
│   ├── frontend/                       # React (Vite) UI
│   ├── requirements.txt
│   └── SPEC.md
│
├── project-4-dyslexia-homework-helper/ # Accessibility-first homework helper
│   ├── server.py                       # FastAPI + Pixtral OCR + TTS
│   ├── frontend/                       # React (Vite) dyslexia-friendly UI
│   ├── requirements.txt
│   └── SPEC.md
│
└── project-5-multi-agent-assistant/    # Multi-agent capstone project
    ├── server.py                       # FastAPI + Agents API orchestration
    ├── frontend/                       # React (Vite) with agent handoff viz
    ├── requirements.txt
    └── SPEC.md
```

---

## Key technical decisions

These apply across all projects:

- **Vision**: images are sent as base64 (Mistral can't fetch arbitrary external URLs)
- **Voice cloning**: uses `ref_audio` inline cloning (free plan) — not `voices.create()` which is paid only
- **STT model**: `voxtral-mini-transcribe-realtime-2602` for real-time; `voxtral-mini-2507` for offline
- **Realtime SDK**: `client.audio.realtime.connect()` for WebSocket-based streaming — install with `pip install mistralai[realtime]`
- **Dev port**: `8765` (port 8000 is commonly taken)
- **SDK import**: `from mistralai.client import Mistral`

---

## Module-by-module setup

Each project folder has its own `requirements.txt` and `.env.example`. The general pattern:

```bash
cd project-N-name
python -m venv venv
source venv/bin/activate        # Windows: venv\Scripts\activate
pip install -r requirements.txt
cp .env.example .env            # add your MISTRAL_API_KEY
python server.py                # or: python script_name.py
```

Projects 3–5 also have a React frontend:

```bash
cd frontend
npm install
npm run dev     # runs on http://localhost:5173
```

---

## About the course

**Jana Bergant** — software engineer, Udemy instructor with 41,000+ students. This course focuses on what makes Mistral distinct: open weights, European sovereignty, configurable reasoning, and a voice stack (Voxtral) that runs entirely on the free plan.

Course link: [Udemy — Build with Mistral AI](https://www.udemy.com/user/jana-bergant/)

---

## License

MIT — use the code for anything, including your own products.
