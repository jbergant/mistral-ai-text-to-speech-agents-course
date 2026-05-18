# Module 03: Interactive Voice Agent

> Talk naturally, interrupt whenever you want — the agent listens continuously, responds, and recovers cleanly from barge-in.

```
┌──────────────────────┬──────────────────────┐
│  CONVERSATION        │  DEBUG PANEL         │
│                      │                      │
│  You: "What time     │  state: LISTENING    │
│  is it in Tokyo?"    │  event: user_speech  │
│                      │  tool: get_time      │
│  Agent: "It's 3pm    │  → result: "15:00"   │
│  on Wednesday in..." │  state: SPEAKING     │
│                      │                      │
│  [New Session]       │  [Clear]             │
└──────────────────────┴──────────────────────┘
```

## What You'll Build

A full-duplex voice agent: no push-to-talk, just speak. The agent detects when you finish talking (1.5s silence), generates a response, speaks it back — and if you start talking while it's mid-sentence (barge-in), it stops, listens, and continues from the new context. Function calling works the same as in text: ask for the time, weather, or a dice roll and watch the tool execute.

## Prerequisites

- [Module 02](../02-voice-assistant/) — you understand the STT → LLM → TTS pipeline and state machines
- Python 3.10+
- Node 18+ (React frontend)

## Key Concepts

- **Continuous listening**: unlike Module 02's push-to-talk, the microphone is always open. The backend uses silence duration to detect turn boundaries.
- **Barge-in**: if the user speaks while the agent is playing audio, the agent stops the TTS, cancels the current turn, and starts listening immediately. The state machine handles the transition without losing conversation context.
- **VoiceSession**: a single class owns the state machine, WebSocket connection to Voxtral, conversation history, and TTS playback. Events drive all state transitions.
- **Function calling from voice**: the LLM call includes tool definitions the same way as in a text chat. If the model decides to call a tool, the result feeds back in before TTS begins.
- **Debug panel**: exposes every state transition and tool call in real time — useful for understanding what the state machine is doing.

## Mistral APIs Used

| Capability | Model | SDK call |
|---|---|---|
| Realtime STT | `voxtral-mini-transcribe-realtime-2602` | `client.audio.realtime.connect()` |
| Chat + function calling | `mistral-small-latest` | `client.chat.complete(tools=[...])` |
| TTS | `voxtral-mini-tts-2603` | `client.audio.speech.complete()` |

## Setup & Run

**Backend:**
```bash
cd 03-interactive-voice-agent
python -m venv venv && source venv/bin/activate
pip install -r requirements.txt
cp .env.example .env   # add your MISTRAL_API_KEY
python server.py
```

**Frontend (separate terminal):**
```bash
cd 03-interactive-voice-agent/frontend
npm install
npm run dev
```

Open `http://localhost:5173`. Click "Start Session" to begin.

## Key Files

| File | What it does |
|---|---|
| `server.py` | FastAPI — `VoiceSession` state machine, Voxtral relay, function calling loop, TTS |
| `frontend/src/App.jsx` | React UI — conversation display, debug panel, agent state badge |
| `frontend/src/` | State management, WebSocket client, audio worklet for PCM16 |
| `SPEC.md` | Full spec — feed to your AI coding tool to regenerate this project |

## Explore Further

1. Ask "what's the weather in Paris?" — watch the `get_weather` tool call appear in the debug panel before the agent speaks
2. Let the agent start a long answer, then interrupt it mid-sentence — observe how the state machine transitions through `BARGE_IN → LISTENING` in the debug panel
3. Add a fourth tool (`get_joke`, `convert_currency`, anything) in `server.py` and ask a question that triggers it — no frontend changes needed
