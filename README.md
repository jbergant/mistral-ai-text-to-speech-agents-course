# Build with Mistral AI
## Voice, Vision, and Intelligent Agents

> 6 real applications built spec-first — Voxtral STT/TTS, voice cloning, OCR, Vision, Agents API, MCP. Everything runs on the **free plan**.

[![Python 3.10+](https://img.shields.io/badge/Python-3.10%2B-3776AB?style=flat-square&logo=python&logoColor=white)](https://python.org)
[![mistralai 2.3+](https://img.shields.io/badge/mistralai-2.3%2B-FF7000?style=flat-square)](https://pypi.org/project/mistralai/)
[![Works on Free Plan](https://img.shields.io/badge/works%20on-free%20plan-22c55e?style=flat-square)](https://console.mistral.ai)
[![Udemy Course](https://img.shields.io/badge/Udemy-Course-A435F0?style=flat-square&logo=udemy&logoColor=white)](https://www.udemy.com/user/jana-bergant/)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue?style=flat-square)](LICENSE)
[![Buy Me A Coffee](https://img.shields.io/badge/Buy%20Me%20A%20Coffee-Support-FFDD00?style=flat-square&logo=buy-me-a-coffee&logoColor=black)](https://buymeacoffee.com/jana)

---

## What You'll Build

| Module | Project | What it does | Mistral APIs |
|---|---|---|---|
| 00 | Getting Started | 7 foundation scripts — chat, reasoning, streaming, function calling, vision, TTS | `mistral-small-latest`, `mistral-large-latest`, `voxtral-mini-tts-2603` |
| 01 | Live Subtitling | Real-time browser subtitles + offline file transcription with diarization | `voxtral-mini-transcribe-realtime-2602`, `voxtral-mini-latest` |
| 02 | Voice Assistant | Talk to ask, hear the answer — with voice cloning on the free plan | Voxtral STT + TTS, `ref_audio` voice cloning, `mistral-small-latest` |
| 03 | Interactive Voice Agent | Full-duplex conversation: continuous listening, barge-in, function calls | Voxtral Realtime, `mistral-small-latest` (function calling) |
| 04 | Dyslexia Homework Helper | Snap a homework photo, hear it explained in simple words | `mistral-ocr-latest`, `pixtral-12b-2409`, `mistral-small-latest`, Voxtral TTS |
| 05 | Multi-Agent Assistant | Complex tasks routed across specialist agents — research, code, writing | Mistral Agents API, `mistral-medium-latest`, built-in connectors |

---

## Why Mistral AI

- **Open weights**: key models are publicly released — you can audit, fine-tune, and self-host
- **EU sovereignty**: data processed in Europe, GDPR-native, designed for compliance-sensitive use cases
- **Free plan with real capabilities**: every project in this repo runs on Mistral's Experiment plan — no credit card required, no toys
- **Full voice stack in one SDK**: realtime STT, offline STT, TTS with 30+ voices, voice cloning via `ref_audio` — all from `mistralai`
- **Configurable reasoning**: one model, three thinking depths — `reasoning_effort="none"` for speed, `"high"` for hard problems

---

## Teaching Philosophy

This is not a type-along course. It's spec-driven — you learn to think like an architect:

1. **Understand the architecture** — how the pieces connect and why each one exists
2. **Build with AI** — each project has a `SPEC.md` you feed to Claude Code, Cursor, or Copilot to generate the implementation
3. **Deep dive** — course videos focus only on the Mistral-specific code that matters: models, voice cloning, agent handoffs, MCP

This approach teaches the skill that actually transfers: knowing what to build and why, not how to type boilerplate.

---

## Prerequisites

- Python 3.10+
- Node 18+ (for modules 03–05 React frontends)
- A [Mistral AI account](https://console.mistral.ai) — the free (Experiment) plan is enough for everything

---

## Quick Start

```bash
git clone https://github.com/jbergant/mistral-ai-text-to-speech-agents-course.git
cd mistral-ai-text-to-speech-agents-course
export MISTRAL_API_KEY=your_key_here
cd 00-getting-started && pip install -r requirements.txt && python 01_first_api_call.py
```

---

## Curriculum

| # | Module | Duration | Key Concepts | Mistral APIs |
|---|---|---|---|---|
| 00 | [Getting Started](00-getting-started/) | ~45 min | Chat completions, model selection, `reasoning_effort`, streaming, function calling, vision, TTS | Chat, Reasoning, Vision, TTS |
| 01 | [Live Subtitling](01-live-subtitling/) | ~1.5 hrs | WebSocket relay, partial vs final transcripts, dual-delay trick, speaker diarization | Voxtral Realtime STT, Offline STT |
| 02 | [Voice Assistant](02-voice-assistant/) | ~2 hrs | STT → LLM → TTS pipeline, turn-based state machine, `ref_audio` voice cloning | Voxtral STT + TTS, `ref_audio` |
| 03 | [Interactive Voice Agent](03-interactive-voice-agent/) | ~2.5 hrs | Continuous listening, silence detection, barge-in, function calling from voice | Voxtral Realtime, Function calling |
| 04 | [Dyslexia Homework Helper](04-dyslexia-homework-helper/) | ~2.5 hrs | OCR + Vision in parallel, adaptive `reasoning_effort`, sentence-level TTS | OCR, Pixtral, Voxtral TTS |
| 05 | [Multi-Agent Assistant](05-multi-agent-assistant/) | ~3 hrs | Agent definitions, handoffs, code interpreter, web search, image generation, MCP | Agents API, built-in connectors |

**Total: ~12 hours** from zero to a 5-project portfolio.

---

## Learning Path

```
00-getting-started: API fundamentals
         │
         ▼
01-live-subtitling: add realtime STT (one-way audio)
         │
         ▼
02-voice-assistant: add TTS + voice cloning (two-way audio)
         │
         ▼
03-interactive-voice-agent: add continuous listening + barge-in
         │
         ▼
04-dyslexia-homework-helper: add OCR + Vision (multimodal)
         │
         ▼
05-multi-agent-assistant: add agent orchestration + MCP (capstone)
```

Each module introduces one new capability while building on everything before it.

---

## Project Structure

```
├── 00-getting-started/         # 7 standalone Python scripts
│   ├── 01_first_api_call.py
│   ├── 02_model_comparison.py
│   ├── 03_configurable_reasoning.py
│   ├── 04_streaming.py
│   ├── 05_function_calling.py
│   ├── 06_vision.py
│   ├── 07_voxtral_tts.py
│   ├── SPEC.md                 # Feed this to your AI coding tool
│   └── requirements.txt
│
├── 01-live-subtitling/         # FastAPI + Vanilla JS web app
│   ├── server.py
│   ├── static/                 # index.html, style.css, app.js
│   ├── SPEC.md
│   └── requirements.txt
│
├── 02-voice-assistant/         # FastAPI + Vanilla JS web app
├── 03-interactive-voice-agent/ # FastAPI + React (Vite)
├── 04-dyslexia-homework-helper/# FastAPI + React (Vite)
├── 05-multi-agent-assistant/   # FastAPI + React (Vite)
│
└── concepts/                   # Mistral-specific reference docs
    ├── mistral-models.md
    ├── voxtral-voice-stack.md
    ├── agents-and-mcp.md
    └── free-plan-guide.md
```

---

## Key Technical Decisions

These apply across all projects and are worth understanding before you start:

- **Vision**: images sent as base64 — Mistral cannot fetch arbitrary external URLs
- **Voice cloning**: uses `ref_audio` inline cloning (free plan) — `voices.create()` is paid-only
- **STT model**: `voxtral-mini-transcribe-realtime-2602` for realtime; `voxtral-mini-latest` for offline
- **Realtime extra**: install with `pip install mistralai[realtime]` — the base SDK does not include WebSocket support
- **Dev port**: `8765` — port 8000 is commonly taken by other services
- **SDK import**: `from mistralai.client import Mistral`

---

## Community & Support

- **Questions / discussion**: [GitHub Discussions](../../discussions)
- **Bug reports**: [GitHub Issues](../../issues)
- **Full course with videos**: [Udemy — Build with Mistral AI](https://www.udemy.com/user/jana-bergant/)
- **Support this project**: [Buy Me A Coffee](https://buymeacoffee.com/jana)

---

## License

[MIT](LICENSE) — use the code for anything, including your own products.
