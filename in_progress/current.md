# Retired

This file is no longer the source of truth.

- **Course progress** (modules, labs, assignments, translations) → `/progress.md`
- **Session log** (what was done, what's next) → `/logs/session-log.md`
- **Technical decisions** → `/docs/decisions.md`

---

_Historical content preserved below for reference._

# Course Progress: Build with Mistral AI

## Status: In Progress

---

## Completed

### Course Planning
- [x] Researched Mistral AI latest news and capabilities (April 2026)
- [x] Reviewed existing project specs (3 voice projects)
- [x] Designed full course structure: 7 modules, 5 projects
- [x] Created `course-outline.md` with progression logic and feature coverage
- [x] Organized each project into its own folder with `SPEC.md`

### Project 0: Getting Started with Mistral AI
- [x] Created venv with `mistralai==2.3.1`, `python-dotenv`, `Pillow`
- [x] `01_first_api_call.py` — basic chat completion + system messages + metadata
- [x] `02_model_comparison.py` — Small 4 vs Large 3 (quality, latency, cost)
- [x] `03_configurable_reasoning.py` — reasoning_effort none/low/high, thinking blocks
- [x] `04_streaming.py` — streaming vs non-streaming, time-to-first-token comparison
- [x] `05_function_calling.py` — full tool-use loop (weather + timezone tools)
- [x] `06_vision.py` — image understanding via base64 (math problem, notes)
- [x] `07_voxtral_tts.py` — voice listing, emotion steering (Oliver cheerful, Jane sad, Marie French), voice cloning setup
- [x] All 7 scripts tested and working against live Mistral API
- [x] `.env.example`, `requirements.txt`, `.gitignore` in place

### Course Outline
- [x] Designed 7-module course structure
- [x] Expanded Module 7 to include EU data sovereignty, GDPR, EU AI Act, cost analysis (~45 min lecture)
- [x] Reviewed competing Udemy course — confirmed ours fills the hands-on builder gap

### Specs Written
- [x] Project 0: Getting Started (code-along exercises)
- [x] Project 1: Live Subtitling (Voxtral STT)
- [x] Project 2: Voice Assistant — updated to use Voxtral TTS + voice cloning
- [x] Project 3: Interactive Voice Agent — updated to use Voxtral TTS + emotion steering
- [x] Project 4: Dyslexia Homework Helper (OCR + Vision + LLM + STT + TTS) — new
- [x] Project 5: Multi-Agent Personal Assistant (Agents API + MCP) — new

### Frontend Tech Decisions
- [x] Projects 1-2: vanilla HTML/CSS/JS (no build step, simpler for students)
- [x] Projects 3-5: React (Vite) — introduced when UI complexity requires it
- [x] All backends: Python (FastAPI)

### Project 1: Live Subtitling App
- [x] FastAPI backend with WebSocket relay to Voxtral Realtime STT
- [x] Vanilla JS frontend: mic capture (PCM16 16kHz mono), subtitle rendering
- [x] Latency presets: fast (240ms), balanced (480ms), accurate (2.4s)
- [x] Partial text deltas + finalized segments with timestamps
- [x] Copy/download transcript, start/stop without page refresh
- [x] Tested end-to-end with live Voxtral API

### Project 2: Voice Assistant with Voice Cloning
- [x] FastAPI backend: STT → LLM → TTS pipeline
- [x] Vanilla JS frontend: hold-to-talk mic, chat bubbles, audio playback
- [x] Editable transcript: STT fills input field, user can fix before sending
- [x] Also works as text chat (type and send without voice)
- [x] 3 prompt presets: General Helper, Technical Tutor, Course Q&A
- [x] 30 built-in Voxtral voices with dropdown selector
- [x] Zero-shot voice cloning via ref_audio (free plan, no voices.create needed)
- [x] State machine: idle → listening → thinking → speaking
- [x] Stop Speaking button, conversation history, clear chat
- [x] Space bar hold-to-talk shortcut
- [x] Tested end-to-end with live Mistral API

### Pricing Discovery
- [x] Built-in voice_id: works on free (Experiment) plan
- [x] ref_audio inline cloning: works on free plan
- [x] voices.create() persistent voices: requires paid (Scale) plan
- [x] Updated course outline with pricing info in Modules 1, 3, and 7

### Project 3: Interactive Voice Agent with Barge-In
- [x] React (Vite) frontend — first React project in the course
- [x] FastAPI backend with event-driven state machine (idle → listening → processing → speaking → loop)
- [x] Continuous listening with silence-based turn detection (1.5s timeout)
- [x] Barge-in: user can interrupt agent mid-sentence, system recovers cleanly
- [x] Message dispatcher pattern: single WebSocket reader routes to audio/control queues
- [x] Function calling from voice: get_current_time, get_weather, roll_dice
- [x] Debug panel showing state transitions and events in real-time
- [x] Voxtral TTS with voice selection (30 built-in voices)
- [x] Frontend audio energy detection for barge-in (RMS threshold + consecutive frames)
- [x] Start/Stop/Reset session controls
- [x] Vite proxy forwards /ws and /api to FastAPI backend on port 8765
- [x] Tested end-to-end with live Mistral API

### Project 4: Dyslexia Homework Helper
- [x] React (Vite) frontend — dyslexia-friendly UI with OpenDyslexic font
- [x] FastAPI backend with image processing pipeline
- [x] Mistral OCR API (mistral-ocr-latest) for text extraction from homework photos
- [x] Pixtral/Vision for diagram and layout understanding (runs in parallel with OCR)
- [x] LLM explanation with retry logic for intermittent empty responses
- [x] Three explanation modes: Read It To Me, Explain It, Walk Me Through It
- [x] Configurable reading level (simple/medium/detailed with age-appropriate vocabulary)
- [x] Voxtral TTS per-sentence playback with accurate sentence highlighting
- [x] Batched TTS fetching (3 at a time) with rate-limit retry to avoid 429 errors
- [x] Voice cloning via ref_audio upload (parent/teacher voice)
- [x] Voice follow-up questions via Voxtral Realtime STT (WebSocket)
- [x] Tap-to-talk / tap-to-stop voice input (no hold required, kid-friendly)
- [x] Session management with conversation history
- [x] Settings panel: reading level, font size, dyslexia font toggle, voice selection, voice clone
- [x] Replay/Stop TTS controls
- [x] Camera capture + file upload support
- [x] Tested end-to-end: OCR + Vision + LLM + TTS + follow-up all working with live Mistral API

---

## In Progress

### Project 5: Multi-Agent Personal Assistant
- [x] Mistral Agents API: 5 agents (Router, Research, Data Analyst, Creative, Writer)
- [x] Agent handoffs with visible chain in sidebar
- [x] Built-in connectors: web search, code interpreter, image generation (FLUX)
- [x] Server-side conversation state via Conversations API (start/append)
- [x] FastAPI backend with SSE streaming to frontend
- [x] React (Vite) frontend with polished dark UI, SVG icons, agent activity sidebar
- [x] Handoff, tool call, and text events parsed and rendered inline
- [x] Welcome screen with suggestion cards
- [x] Tested: simple chat, web search handoff (Research Agent), conversation persistence
- [ ] MCP tool integration
- [ ] Test code interpreter (Data Analyst Agent)
- [ ] Test image generation (Creative Agent)
- [ ] Test Writer Agent
- [ ] Test multi-agent chain (complex request triggering multiple agents)
- [ ] Full end-to-end testing with user

---

## Key Decisions Made
- Course avoids boring RAG — focuses on voice, vision, agents, accessibility
- Project 4 (Homework Helper) is the emotional core: real tool for kids with dyslexia
- All voice projects explicitly use Voxtral TTS (not "pluggable provider")
- Import path is `from mistralai.client import Mistral` (not `from mistralai import Mistral`)
- Vision via base64 is more reliable than URL (Mistral API can't fetch many external URLs)
- Added retry logic for exercise 3 due to intermittent Mistral 503 errors
- Voxtral Realtime STT model: `voxtral-mini-transcribe-realtime-2602`
- Realtime SDK: `client.audio.realtime.connect()` for WebSocket relay pattern
- Need `pip install mistralai[realtime]` for WebSocket support
- Port 8765 for local dev (8000 is taken by system nginx proxy)
- Voice cloning: use ref_audio (free) not voices.create (paid plan only)
- STT flow: must wait for Voxtral to return transcript after audio ends (don't cancel events task early)
- Editable transcript input improves UX when STT is imperfect
- Agents API: `client.beta.agents.create()` + `client.beta.conversations.start/append()`
- Agents are created at startup and deleted on shutdown (lifespan handler)
- Need `pip install mistralai[agents]` for MCP/RunContext support
- Image generation connector uses FLUX (Black Forest Labs) via Mistral platform — works on free plan with limits
- Conversation outputs use types: `agent.handoff`, `tool.execution`, `message.output`
- `message.output` content is a list of `TextChunk` + `ToolReferenceChunk` (not a plain string)
- `agents.list()` has a bug with metadata param — avoid calling it without explicit metadata={}


## File Structure
```
sampleProjects/
├── course-outline.md
├── in_progress/current.md          ← you are here
├── project-0-getting-started/      ← DONE
│   ├── .env.example
│   ├── .gitignore
│   ├── requirements.txt
│   ├── SPEC.md
│   ├── 01–07_*.py (7 exercise scripts)
│   └── venv/
├── project-1-live-subtitling/      ← DONE
│   ├── server.py
│   ├── static/ (index.html, style.css, app.js)
│   ├── requirements.txt
│   ├── .env.example, .gitignore
│   ├── SPEC.md
│   └── venv/
├── project-2-voice-assistant/      ← DONE
│   ├── server.py
│   ├── static/ (index.html, style.css, app.js)
│   ├── requirements.txt
│   ├── .env.example, .gitignore
│   ├── SPEC.md
│   └── venv/
├── project-3-interactive-voice-agent/ ← DONE
│   ├── server.py
│   ├── frontend/ (React + Vite app)
│   ├── requirements.txt
│   ├── .env.example, .gitignore
│   ├── SPEC.md
│   └── venv/
├── project-4-dyslexia-homework-helper/ ← DONE
│   ├── server.py
│   ├── frontend/ (React + Vite app)
│   ├── requirements.txt
│   ├── .env.example, .gitignore
│   ├── SPEC.md
│   └── venv/
└── project-5-multi-agent-assistant/ ← IN PROGRESS
    ├── server.py
    ├── frontend/ (React + Vite app)
    ├── requirements.txt
    ├── .env.example, .gitignore
    ├── SPEC.md
    └── venv/
```
