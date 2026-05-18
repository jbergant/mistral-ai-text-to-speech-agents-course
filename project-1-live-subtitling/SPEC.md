# Project Spec 1: Voxtral Live Subtitling App

## Goal
Build a web app with two capabilities:
1. **Realtime subtitling** — capture microphone audio in the browser, stream it to a backend over WebSocket, relay to Voxtral Realtime STT, and render rolling live subtitles with partial and final transcript updates.
2. **Offline file transcription** — upload a pre-recorded audio file and get back a transcript with segment timestamps, optional speaker diarization, optional word-level timestamps, and optional context biasing.

## Product outcome
The finished app demonstrates Mistral's full STT feature set: realtime streaming transcription with configurable latency (dual-delay trick), plus offline batch transcription with diarization, word timestamps, and context biasing. It should be demo-friendly for a course setting.

## Primary user stories
1. As a user, one click should start microphone capture and I should see tentative subtitle text while I am still speaking, followed by finalized caption lines once the model emits completed transcript events.
2. As a user, I can upload an audio file and get a full transcript with timestamps, speaker labels, and per-word timing.

## Required stack
- Frontend: Vanilla HTML/CSS/JS (served by the backend, no build step).
- Backend: Python (FastAPI) on port **8765**.
- Mistral SDK: `pip install mistralai[realtime]>=2.3.0` (the `[realtime]` extra is required for WebSocket support).
- Additional: `python-multipart>=0.0.9` (required by FastAPI for file uploads).
- Import: `from mistralai.client import Mistral`
- Client init: `client = Mistral(api_key=os.environ["MISTRAL_API_KEY"])`
- Realtime STT model: `voxtral-mini-transcribe-realtime-2602`
- Offline STT model: `voxtral-mini-latest`
- Audio format for realtime: PCM 16-bit signed little-endian (`pcm_s16le`), mono, 16 kHz.

## Required features

### Realtime subtitling
- Start/stop microphone capture.
- Browser-side audio pipeline that produces 16 kHz mono PCM16.
- WebSocket session from app backend to Voxtral realtime inference endpoint.
- Partial transcript rendering from `TranscriptionStreamTextDelta` events (append, not replace).
- Final transcript commit from `TranscriptionStreamSegmentDelta` events (commit text, clear partial buffer).
- Rolling caption area showing the latest subtitle text.
- Full transcript panel with timestamps.
- Copy transcript button.
- Download transcript as `.txt`.
- **Dual-delay trick**: latency preset selector with `fast` (240ms), `balanced` (480ms), and `accurate` (2400ms) modes mapped to `target_streaming_delay_ms`.
- Connection status indicator: idle, connecting, live, error.

### Offline file transcription
- File upload endpoint (`POST /transcribe`) accepting audio files (MP3, WAV, etc.).
- Segment-level timestamps on all transcriptions.
- **Speaker diarization** (optional checkbox): segments include `speaker_id` labels. Requires `diarize=True` AND `timestamp_granularities=["segment"]`.
- **Word-level timestamps** (optional checkbox): requires a separate API call with `timestamp_granularities=["word"]`. With `["word"]`, each segment in the response IS a single word (not nested words inside segments). Return as a flat `words` array in the response.
- **Context biasing** (optional text input): comma-separated words passed as `context_bias` parameter to improve recognition of uncommon terms, names, and jargon.

### Standalone CLI scripts
Three standalone Python scripts that demonstrate the offline API calls directly:
- `offline_transcribe.py` — basic transcription with segment timestamps.
- `offline_diarization.py` — transcription with speaker diarization.
- `offline_word_timestamps.py` — transcription with word-level timestamps.

Each script must: `from dotenv import load_dotenv` and call `load_dotenv()` at module level so `.env` is loaded when run from CLI.

## Explicit non-goals
- No multi-user rooms.
- No authentication.
- No database.
- No server-side saved history.
- Context biasing is **offline only** — the realtime WebSocket `.connect()` does not accept `context_bias` in the current SDK.

## SDK patterns

### Realtime STT
```python
from mistralai.client import Mistral
from mistralai.client.models import (
    AudioFormat,
    TranscriptionStreamTextDelta,
    TranscriptionStreamSegmentDelta,
    TranscriptionStreamDone,
    TranscriptionStreamLanguage,
    RealtimeTranscriptionSessionCreated,
    RealtimeTranscriptionError,
)
from mistralai.extra.realtime import UnknownRealtimeEvent

client = Mistral(api_key=os.environ["MISTRAL_API_KEY"])

# Open a realtime STT session — use await, NOT async with
connection = await client.audio.realtime.connect(
    model="voxtral-mini-transcribe-realtime-2602",
    audio_format=AudioFormat(encoding="pcm_s16le", sample_rate=16000),
    target_streaming_delay_ms=480  # 240=fast, 480=balanced, 2400=accurate
)

# Send raw PCM bytes (not base64, not AudioEvent wrapper)
await connection.send_audio(pcm_bytes)

# Receive events — use actual SDK class names for isinstance checks
async for event in connection:
    if isinstance(event, TranscriptionStreamTextDelta):
        # Partial text — APPEND to current partial buffer
        pass
    elif isinstance(event, TranscriptionStreamSegmentDelta):
        # Segment finalized — has .text, .start, .end
        pass
    elif isinstance(event, TranscriptionStreamDone):
        # Stream complete — event.text has the full text
        pass

# On stop: must flush and end before closing
await connection.flush_audio()
await connection.end_audio()
await connection.close()
```

### Offline STT
```python
from mistralai.client import Mistral
from mistralai.client.models import File as MistralFile

client = Mistral(api_key=os.environ["MISTRAL_API_KEY"])

# File must be wrapped in MistralFile — raw file handles don't work
with open("audio.mp3", "rb") as f:
    result = client.audio.transcriptions.complete(
        model="voxtral-mini-latest",
        file=MistralFile(fileName="audio.mp3", content=f),
        timestamp_granularities=["segment"],  # or ["word"]
        # diarize=True,                       # optional — requires ["segment"]
        # context_bias=["Vrhnika", "Voxtral"],# optional
    )

# With ["segment"]: result.segments has sentence-level chunks
# Each segment has: .text, .start, .end, .speaker_id (if diarize=True)

# With ["word"]: each segment IS a single word
# Each segment has: .text, .start, .end (no nested .words)

# IMPORTANT: API only accepts ONE granularity value at a time.
# ["segment", "word"] does NOT work — the SDK concatenates them.
# To get both, make two separate API calls.

# Diarization requires timestamp_granularities=["segment"].
# Omitting it causes a 422 error.

# Speaker field is .speaker_id (not .speaker).
# Values are strings like "speaker_1", "speaker_2".
```

## Key implementation details

### Realtime path
- `AudioFormat` only takes `encoding` and `sample_rate` — do NOT pass `channels` or `bit_depth`.
- Connection is opened with `await` (returns connection object), NOT `async with`.
- Audio is sent as raw binary bytes via `connection.send_audio()`, NOT base64-encoded, NOT wrapped in AudioEvent.
- Context biasing is NOT available on `.connect()` — only on the offline `.complete()` API.
- Backend WebSocket protocol: first message from browser is JSON config (`{latency: "balanced"}`), then raw binary PCM frames. Backend detects bytes vs text in `ws.receive()`.
- Two concurrent async tasks: one receives audio from browser and sends to Voxtral, other receives transcript events from Voxtral and sends to browser. Use `asyncio.wait(return_when=FIRST_COMPLETED)` with explicit cancellation.
- Frontend uses `ScriptProcessorNode` (buffer 4096) for mic capture, converts Float32 to Int16 PCM before sending.
- `text_delta` events are **appended** to partial text (not replaced). `segment` events commit and clear the partial buffer.

### Offline path
- Files must be wrapped in `MistralFile(fileName=..., content=...)` from `mistralai.client.models`. Raw file handles or BytesIO objects cause a `ValidationError`.
- The method is `.complete()`, NOT `.create()`.
- FastAPI also exports `File` — rename it to `FastAPIFile` to avoid collision with `MistralFile`.
- `timestamp_granularities` only accepts a single value. `["segment", "word"]` causes a 422 because the SDK concatenates the list into one string.
- For word timestamps + segment timestamps, make two separate API calls.
- Diarization (`diarize=True`) requires `timestamp_granularities=["segment"]` — omitting it causes a 422.
- Speaker labels are in `segment.speaker_id` (not `segment.speaker`). Values are strings like `"speaker_1"`.
- With `["word"]` granularity, each segment in the response is a single word — there is no nested `.words` list on segments.

## UI layout

### Top section: Realtime subtitling
- Start, Stop, Clear buttons.
- Settings: Latency dropdown (Fast 240ms / Balanced 480ms / Accurate 2.4s).
- Status indicator (idle / connecting / live / error).
- Large subtitle preview area for partial text.
- Transcript panel with finalized segments and timestamps.
- Copy and Download .txt buttons.

### Bottom section: File transcription (below a divider)
- File upload input (accepts audio/*).
- Checkboxes: Speaker diarization, Word timestamps.
- Text input: Context bias (comma-separated words).
- Transcribe button with status indicator.
- Results area showing:
  - Segments with timestamps and optional speaker labels (color-coded).
  - Word timestamps section below (when enabled) — each word shown inline with its start time.

## File structure
```
project-1-live-subtitling/
├── SPEC.md
├── server.py                    # FastAPI backend: WebSocket relay + POST /transcribe
├── offline_transcribe.py        # CLI: basic transcription with segment timestamps
├── offline_diarization.py       # CLI: transcription with speaker diarization
├── offline_word_timestamps.py   # CLI: transcription with word-level timestamps
├── static/
│   ├── index.html
│   ├── style.css
│   └── app.js
├── requirements.txt
├── .env.example
└── usageInstructions.md         # How to test each feature
```

## Deliverables
- Working frontend app (vanilla HTML/CSS/JS in `static/`).
- Working backend relay (`server.py` using FastAPI on port 8765) with both WebSocket `/ws` and POST `/transcribe` endpoints.
- Three standalone CLI scripts for offline STT features.
- `requirements.txt` with `mistralai[realtime]>=2.3.0`, `fastapi>=0.115.0`, `uvicorn[standard]>=0.34.0`, `python-dotenv>=1.0.0`, `python-multipart>=0.0.9`.
- `.env.example` with `MISTRAL_API_KEY=your-api-key-here`.

## Acceptance criteria
- User clicks Start and sees live subtitle updates within a reasonable time.
- Partial text appears before final transcript commit.
- Switching latency presets produces visible differences in delay and accuracy.
- File upload with diarization shows speaker labels on segments.
- File upload with word timestamps shows per-word timing inline.
- File upload with context bias improves recognition of specified uncommon words.
- CLI scripts run successfully with `python <script> <audio_file>` from the project directory.
- Stopping and restarting capture does not require a page refresh.

## Build notes for coding agent
- Use a clean, minimal architecture. Implement the realtime happy path first, then add the offline `/transcribe` endpoint.
- Run on port 8765 (port 8000 is taken).
- Handle `UnknownRealtimeEvent` gracefully — Voxtral may send event types not yet in the SDK.
- The biggest gotcha is the offline SDK: method is `.complete()` not `.create()`, files must be `MistralFile` objects, and `timestamp_granularities` only takes one value at a time.
- Dark theme, demo-friendly UI. Design should be simple, not enterprise-heavy.
