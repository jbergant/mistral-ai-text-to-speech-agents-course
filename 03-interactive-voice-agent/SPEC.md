# Project Spec 3: Voxtral Interactive Voice Agent

## Goal
Build an advanced realtime conversational voice agent that continuously listens, transcribes with Voxtral Realtime, manages turns dynamically via silence detection, speaks back with TTS, and supports barge-in (interruption). The agent can also call functions during conversation.

## Product outcome
The finished app should feel closer to a live spoken conversation than a push-to-talk assistant. The user starts a session, speaks naturally, sees the live transcript evolve, hears the agent respond, and can interrupt the agent mid-response by speaking — the system pivots back to listening without losing conversation coherence.

## Primary user story
As a user, I want to talk with the system naturally and interrupt it when needed, while the transcript and conversation state stay understandable. The agent should react quickly enough that it feels interactive rather than batch-oriented.

## Required stack
- Frontend: React (Vite) app with realtime UI.
- Backend: Python (FastAPI) orchestration server on port **8765** built around a single `VoiceSession` class with an event-driven state machine.
- Mistral SDK: `pip install mistralai[realtime]>=2.3.0` (the `[realtime]` extra is required for WebSocket support).
- Import: `from mistralai.client import Mistral`
- Client init: `client = Mistral(api_key=os.environ["MISTRAL_API_KEY"])`
- ASR: `model="voxtral-mini-transcribe-realtime-2602"` via `client.audio.realtime.connect()`
- Audio format for ASR: PCM16 (`pcm_s16le`), mono, 16 kHz.
- LLM: `model="mistral-small-latest"` with function calling support.
- TTS: `model="voxtral-mini-tts-2603"` for natural speech output.

## Required features
- Continuous listening mode (no push-to-talk — session runs until stopped).
- Live partial transcript showing delta events as the user speaks.
- Final transcript commit when silence is detected.
- Silence-based turn detection: `SILENCE_TIMEOUT = 1.5s` after the last STT event, with `MAX_TURN_DURATION = 30s` hard cap.
- Agent response generation using rolling conversation context (last 20 messages).
- TTS playback of assistant speech.
- Barge-in: if the user speaks while assistant audio is playing, playback stops and the agent returns to listening.
- Session transcript with separate user, assistant, tool call, and tool result messages.
- Toggleable debug panel showing state machine events with timestamps.
- Voice selection from Voxtral's built-in voices.
- Start Session, Stop Session, and Reset controls.
- Retry logic for intermittent Mistral 503 errors (up to 3 retries with increasing delay).

## Required: Function calling
- Define tools the agent can invoke during conversation: `get_current_time`, `get_weather` (simulated), `roll_dice`.
- Use Mistral's function calling: define tools in the `tools` parameter of `client.chat.complete()`.
- Handle `tool_calls` in the response: extract arguments, execute the function, send the result back as a `tool` role message.
- Re-call the LLM with tool results so the agent can speak a natural response incorporating the tool output.
- Display tool calls and results as compact monospace rows in the conversation UI.

## Nice-to-have features
- Streaming LLM text into TTS.
- Partial-response display before TTS completes.
- Voxtral TTS voice cloning via `ref_audio` (base64-encoded, free plan) and emotion steering. Do NOT use `voices.create()` (paid only).
- Per-turn latency metrics.
- Voice activity visualization.
- Dual operating modes: `demo mode` and `debug mode`.
- Dual-delay STT: two concurrent realtime connections with different `target_streaming_delay_ms` values.

## Explicit non-goals
- No multi-agent orchestration.
- No authentication or user accounts.
- No long-term memory beyond current session.
- No telephony integration in v1.
- No diarization.
- No persona presets (single system prompt — presets are in Project 2).
- No voice cloning (that's in Project 2).

## Functional requirements
### Continuous ASR
- Browser captures audio continuously during an active session.
- Audio is chunked and relayed to Voxtral realtime in PCM16 16 kHz mono format.
- Partial transcript updates appear while the user is still speaking.

### Turn detection
- Silence timeout of 1.5 seconds after the last STT event triggers end-of-turn.
- Max turn duration of 30 seconds as a hard cap.
- STT connection is opened fresh each turn inside `listen_and_transcribe()`, not kept as a persistent session.

### Response generation
- Backend sends committed user turns to the LLM with a rolling 20-message context window.
- Responses are kept concise (max 300 tokens) to preserve conversational pace.
- Tool calls are handled inline: execute the function, append the tool result, re-call the LLM.
- All API calls use retry logic for 503 errors (3 retries, increasing delay).

### Speech output and interruption
- TTS playback begins as soon as an assistant response is available.
- If user speech resumes during playback (barge-in), the app stops assistant audio and transitions back to listening.
- Interrupted assistant text stays in the transcript (not removed).
- Backend waits for `audio_ended` or `barge_in` message from the frontend before proceeding.

### State management
- Single `VoiceSession` class manages all state per WebSocket connection.
- Four states: `idle`, `listening`, `processing`, `speaking`.
- Every state transition emits a debug event to the frontend.
- All state transitions are logged in the debug panel with timestamps.

## Architecture

### Single VoiceSession class
The entire backend session is managed by one `VoiceSession` class — not a multi-class decomposition. It holds:
- `state` — current state (`idle`, `listening`, `processing`, `speaking`)
- `conversation` — message history list
- `voice_id` — selected TTS voice
- `interrupted` — barge-in flag
- `session_active` — session lifecycle flag
- `audio_queue` — asyncio.Queue for binary audio frames
- `control_queue` — asyncio.Queue for JSON control messages

### Message dispatcher pattern
A single WebSocket reader coroutine (`message_dispatcher`) routes incoming frames:
- Binary frames → `audio_queue` (PCM audio from the mic)
- JSON text frames → `control_queue` (start_session, stop_session, reset, barge_in, audio_ended, disconnect)

This is the backbone concurrency mechanism — two separate queues prevent audio and control messages from blocking each other.

### Conversation loop
`conversation_loop()` runs: Listen → Process → Speak → repeat until stopped.
- **Listen phase**: Opens a fresh STT connection, runs `send_audio()` and `receive_events()` as concurrent `asyncio.create_task()`. Silence detection via `last_event_time` polling with 0.1s tick.
- **Process phase**: Calls LLM with conversation history and tools. Handles tool calls if present.
- **Speak phase**: Generates TTS audio, sends base64 to frontend, waits for `audio_ended` or `barge_in` signal.

### State machine
```
idle → listening → processing → speaking → listening (loop)
                                    ↓
                              (barge_in) → listening
```
Any state → idle (on stop_session or disconnect).

### Retry logic
```python
MAX_RETRIES = 3
RETRY_DELAY = 1.0  # seconds, multiplied by attempt number

async def call_with_retry(fn, *args, **kwargs):
    for attempt in range(MAX_RETRIES):
        try:
            return fn(*args, **kwargs)
        except Exception as e:
            if "503" in str(e) and attempt < MAX_RETRIES - 1:
                await asyncio.sleep(RETRY_DELAY * (attempt + 1))
                continue
            raise
```
Used for both LLM (`client.chat.complete()`) and TTS (`client.audio.speech.complete()`) calls.

### Event types emitted to frontend
- `state.{old}_to_{new}` — every state transition
- `stt.connecting` — opening STT connection
- `stt.done` — final transcript ready
- `stt.error` — STT error
- `turn.user` — user turn committed
- `turn.silence_timeout` — silence detected
- `tool.call` — function call initiated
- `tool.result` — function result received
- `llm.done` — LLM response ready
- `tts.sent` — audio sent to browser
- `tts.finished` — playback completed naturally
- `barge_in.detected` — user interrupted

## UI requirements
- Dark theme (`#0f0f0f` background, zinc color palette) — full viewport, no white edges.
- Header with title and feature subtitle.
- Toolbar with voice selector, Start/Stop/Reset buttons, debug toggle, and status badge with colored dot.
- Main area split: conversation panel (left/main) + toggleable debug panel (right, 280px).
- Chat bubbles: user messages right-aligned (blue), agent messages left-aligned (dark zinc), max 75% width.
- Tool call/result messages: compact monospace rows with `>` / `<` indicators, purple tint.
- Error messages: centered, red-tinted with border.
- Partial transcript: right-aligned dashed green border, italic, with blinking cursor.
- Simple markdown bold rendering: `**text**` → `<strong>text</strong>`.
- Debug panel: timestamped event stream, monospace font, scrollable.
- Auto-scroll conversation to latest message.

## SDK patterns
```python
from mistralai.client import Mistral
from mistralai.client.models import (
    AudioFormat,
    TranscriptionStreamTextDelta,
    TranscriptionStreamSegmentDelta,
    TranscriptionStreamDone,
    RealtimeTranscriptionSessionCreated,
    RealtimeTranscriptionError,
)
from mistralai.extra.realtime import UnknownRealtimeEvent

client = Mistral(api_key=os.environ["MISTRAL_API_KEY"])

# STT — use await, NOT async with. Opens fresh per turn.
connection = await client.audio.realtime.connect(
    model="voxtral-mini-transcribe-realtime-2602",
    audio_format=AudioFormat(encoding="pcm_s16le", sample_rate=16000),
    target_streaming_delay_ms=480
)
await connection.send_audio(pcm_bytes)  # raw bytes
await connection.flush_audio()
await connection.end_audio()
await connection.close()

# LLM — non-streaming chat with function calling
response = client.chat.complete(
    model="mistral-small-latest",
    messages=conversation_history[-20:],
    max_tokens=300,
    tools=[{
        "type": "function",
        "function": {
            "name": "get_weather",
            "description": "Get weather for a city",
            "parameters": {"type": "object", "properties": {"city": {"type": "string"}}, "required": ["city"]}
        }
    }]
)
# Tool result message format:
# {"role": "tool", "name": fn_name, "content": result_str, "tool_call_id": tc.id}

# TTS — .complete() with input=, returns base64 audio_data
response = client.audio.speech.complete(
    model="voxtral-mini-tts-2603",
    input="Here is the answer",
    voice_id="Oliver - Cheerful",
    response_format="mp3"
)
# response.audio_data is base64 — send as JSON {"type":"audio","data":...,"format":"mp3"}

# List voices
voices = client.audio.voices.list(limit=50)
```

## SDK gotchas
- **LLM content can be a list**: `choice.message.content` may be a list of content blocks, not a string. Join with: `" ".join(block.text for block in answer if hasattr(block, "text"))`.
- **tool_calls arguments may be string or dict**: Always handle both: `json.loads(tc.function.arguments) if isinstance(tc.function.arguments, str) else tc.function.arguments`.
- **503 errors are common**: Mistral's API returns intermittent 503 `unreachable_backend` errors. Always wrap API calls in retry logic.
- **STT connection is per-turn**: Open a fresh `client.audio.realtime.connect()` for each listening turn. Don't try to reuse connections across turns.
- **Handle UnknownRealtimeEvent**: Import from `mistralai.extra.realtime` and handle gracefully in event loops.

## Key implementation details
- **Message dispatcher pattern**: single WebSocket reader coroutine routes binary frames to `audio_queue` and JSON text to `control_queue` — two separate asyncio queues.
- STT connection is opened fresh each turn inside `listen_and_transcribe()`.
- `send_audio()` and `receive_events()` run as concurrent `asyncio.create_task()` inside each listen turn.
- Silence detection: `last_event_time` polling with `SILENCE_TIMEOUT = 1.5s` inside send_audio loop (0.1s tick).
- **Barge-in** (frontend): `ScriptProcessorNode` buffer 4096 at 16kHz, RMS threshold `0.02`, triggers after `3` consecutive frames above threshold. No audio forwarded during `"speaking"` state.
- Frontend sends `{"type": "audio_ended"}` when TTS playback finishes — backend's `speak_and_wait()` blocks on this signal.
- Default voice picked by preference list: `["Oliver - Cheerful", "Paul - Cheerful", "Oliver - Neutral"]`.
- Vite proxy: both `/ws` (with `ws: true`) and `/api` to `http://127.0.0.1:8765`.

## Tool definitions
```python
TOOLS = [
    {
        "type": "function",
        "function": {
            "name": "get_current_time",
            "description": "Get the current time in a given timezone.",
            "parameters": {
                "type": "object",
                "properties": {
                    "timezone": {"type": "string", "description": "IANA timezone, e.g. 'US/Eastern', 'Europe/Paris'. Default: UTC."}
                },
                "required": [],
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "get_weather",
            "description": "Get current weather for a city (simulated).",
            "parameters": {
                "type": "object",
                "properties": {
                    "city": {"type": "string", "description": "City name, e.g. 'Paris', 'New York'."}
                },
                "required": ["city"],
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "roll_dice",
            "description": "Roll one or more dice.",
            "parameters": {
                "type": "object",
                "properties": {
                    "sides": {"type": "integer", "description": "Sides per die (default 6)."},
                    "count": {"type": "integer", "description": "Number of dice (default 1)."},
                },
                "required": [],
            },
        },
    },
]
```

## File structure
```
project-3-interactive-voice-agent/
├── SPEC.md
├── usageInstructions.md
├── server.py              # FastAPI backend (VoiceSession + retry logic)
├── frontend/              # React (Vite) app
│   ├── package.json
│   ├── vite.config.js     # Proxy /ws and /api to backend
│   ├── index.html         # Dark theme base styles
│   └── src/
│       ├── main.jsx
│       └── App.jsx         # Single-file app with inline styles
├── requirements.txt
└── .env.example
```

## Acceptance criteria
- User can complete at least five multi-turn interactions in one session.
- Partial transcript is visible during active speech.
- Agent speaks responses aloud.
- User can interrupt at least one assistant response and the system recovers cleanly.
- Transcript remains logically ordered after interruption.
- Function calling works for time, weather, and dice queries — tool calls and results appear in the conversation.
- Reset returns the app to a clean initial state without reloading the page.
- 503 errors are retried automatically (up to 3 times) without crashing the session.
- UI is fully dark-themed with no white edges.

## Quality targets
- Use ASR delay of 480ms — Mistral reports this keeps quality within roughly 1-2% WER while enabling near-offline accuracy for voice agents.
- Responsiveness matters more than long, perfect answers.
- State machine robustness is more important than advanced styling.
- Debug visibility is mandatory because interruption bugs are otherwise hard to diagnose.

## Deliverables
- Working React frontend (in `frontend/`, run with `npm run dev`).
- Working backend (`server.py` using FastAPI on port 8765).
- Function calling with 3 demo tools (time, weather, dice).
- `requirements.txt` with `mistralai[realtime]>=2.3.0`, `fastapi>=0.115.0`, `uvicorn[standard]>=0.34.0`, `python-dotenv>=1.0.0`.
- `.env.example` with `MISTRAL_API_KEY=your-api-key-here`.

## Build notes for coding agent
Do not treat this as a thin wrapper around APIs. Build it as an event-driven application with explicit states, transitions, and cancellation behavior. The core flow is: listen → silence timeout → generate (with tool calls) → speak → barge-in or finish → listen again. Run the server on port 8765 (port 8000 is taken). Use a single `VoiceSession` class with message dispatcher pattern (audio_queue + control_queue). Implement function calling as a core feature. Add retry logic for 503 errors on all Mistral API calls. Handle `UnknownRealtimeEvent` gracefully (import from `mistralai.extra.realtime`).
