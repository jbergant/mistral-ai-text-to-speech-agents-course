# Study Guide

This repo is a complete Mistral AI course. Six modules, ~12 hours, five deployable applications.

## Recommended order

Work through the modules in sequence — each one introduces one new capability and builds on everything before it.

| Module | What you add | Time estimate |
|---|---|---|
| [00 — Getting Started](00-getting-started/) | API basics: chat, reasoning, streaming, function calling, vision, TTS | ~45 min |
| [01 — Live Subtitling](01-live-subtitling/) | Realtime STT — one-way audio from browser to Mistral | ~1.5 hrs |
| [02 — Voice Assistant](02-voice-assistant/) | TTS + voice cloning — two-way audio, push-to-talk | ~2 hrs |
| [03 — Interactive Voice Agent](03-interactive-voice-agent/) | Continuous listening, barge-in, function calling from voice | ~2.5 hrs |
| [04 — Dyslexia Homework Helper](04-dyslexia-homework-helper/) | OCR + Vision, multimodal input, accessibility | ~2.5 hrs |
| [05 — Multi-Agent Assistant](05-multi-agent-assistant/) | Agents API, handoffs, web search, code interpreter | ~3 hrs |

**Total: ~12 hours** from zero to a five-project portfolio.

## Skill dependency tree

```
client.chat.complete()  ──────────────────────────────────┐
client.chat.stream()                                      │
client.chat.complete(tools=[...])  ────────────────────┐  │
                                                       │  │
client.audio.realtime.connect()  ──────────────────┐   │  │
                                                   │   │  │
client.audio.speech.complete()  ────────────────┐  │   │  │
client.audio.speech.complete(ref_audio=...)     │  │   │  │
                                                │  │   │  │
VoiceSession state machine + barge-in  ─────┐  │  │   │  │
                                            │  │  │   │  │
client.ocr.process()  ──────────────────┐   │  │  │   │  │
Pixtral vision  ─────────────────────┐  │   │  │  │   │  │
                                     │  │   │  │  │   │  │
client.beta.agents.create()  ─────┐  │  │   │  │  │   │  │
client.beta.conversations.start() │  │  │   │  │  │   │  │
                                  ▼  ▼  ▼   ▼  ▼  ▼   ▼  ▼
                                  05  04  03  03  02  01  00
```

## How to use the SPEC files

Every module has a `SPEC.md`. This is your AI coding tool prompt — it contains the full architecture, SDK patterns, and known gotchas.

1. Open `SPEC.md` in [Claude Code](https://claude.ai/code), Cursor, or Copilot
2. Ask it to generate the project: *"Build this project following the spec exactly"*
3. Once it's running, compare with the reference code in this repo
4. Watch the course videos to understand the Mistral-specific parts

The goal is to learn what to build and why — not to copy-paste code.

## Common issues

| Symptom | Cause | Fix |
|---|---|---|
| HTTP 429 or 503 | Free plan rate limit hit | Wait 2–3 seconds and retry. Scripts have built-in backoff. |
| `WebSocketError` on connect | Missing `[realtime]` extra | `pip install "mistralai[realtime]"` |
| `ImportError: RunContext` | Missing `[agents]` extra | `pip install "mistralai[agents]"` |
| STT WebSocket disconnects immediately | Wrong audio format | Must be PCM16, 16 kHz, mono. Check `AudioFormat(encoding="pcm_s16le", sample_rate=16000)` |
| TTS with `ref_audio` sounds wrong | Audio too short or wrong format | Use 10–30 seconds of clean speech, MP3 or WAV, encode as base64 |
| Vision returns "I can't see the image" | Image sent as URL, not base64 | Mistral can't fetch external URLs — always encode as `data:image/...;base64,...` |
| Agents router never hands off | Instructions too vague | Add explicit capability boundaries: "Do NOT answer X — hand off to Y instead" |

## Reference docs

See the [`concepts/`](concepts/) directory for deep dives on:
- [Mistral models — which to use when](concepts/mistral-models.md)
- [Voxtral voice stack — STT, TTS, voice cloning](concepts/voxtral-voice-stack.md)
- [Agents API and MCP](concepts/agents-and-mcp.md)
- [Free plan guide — rate limits and what's included](concepts/free-plan-guide.md)
