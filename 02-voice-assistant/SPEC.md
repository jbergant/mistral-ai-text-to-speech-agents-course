# Project Spec 2: Voxtral Voice Assistant

## Goal
Build a turn-based voice assistant web app that listens to a spoken user request, transcribes it with Voxtral Realtime, sends the recognized text to an LLM or rules-based response layer, and returns a spoken answer through TTS. This project should feel like a practical voice FAQ or helper assistant rather than an experimental demo.[cite:28][cite:7]

## Product outcome
The finished app should let a user click a Talk button, ask a question aloud, see the recognized text, wait briefly while the system generates a response, and hear the answer spoken back. The interaction model is intentionally turn-based to keep the system easier to build and more stable than a full duplex agent.[cite:18][cite:20]

## Primary user story
As a user, I should be able to ask a question verbally and receive both visible and spoken answers without typing anything. The app should make its state obvious so I always know whether it is listening, processing, or speaking.

## Required stack
- Frontend: Vanilla HTML/CSS/JS (served by the backend, no build step).
- Backend: Python (FastAPI) API + WebSocket orchestration service on port **8765**.
- Mistral SDK: `pip install mistralai[realtime]>=2.3.0` (the `[realtime]` extra is required for WebSocket support).
- Import: `from mistralai.client import Mistral`
- Client init: `client = Mistral(api_key=os.environ["MISTRAL_API_KEY"])`
- ASR: `model="voxtral-mini-transcribe-realtime-2602"` via `client.audio.realtime.connect()`
- Audio format for ASR: PCM16 (`pcm_s16le`), mono, 16 kHz.[cite:31][cite:34]
- LLM: `model="mistral-small-latest"` with configurable `reasoning_effort` for adaptive response depth.
- TTS: `model="voxtral-mini-tts-2603"` with support for zero-shot voice cloning via `ref_audio`.

## Required features
- Push-to-talk or click-to-talk microphone interaction.
- Clear state machine: `idle`, `listening`, `transcribing`, `thinking`, `speaking`, `error`.
- Transcript display of the user's recognized utterance.
- Final transcript only should be sent to the response layer in v1.
- Response text displayed in chat-style format.
- TTS playback for assistant answers.
- Stop speaking button to cancel current TTS output.
- Conversation history for the current session.
- Structured config for prompt/persona/instructions.
- A small starter prompt pack such as `general helper`, `technical tutor`, `course Q&A assistant`, and `sarcastic dev`.
- Error boundaries for ASR, LLM, and TTS failures.

## Nice-to-have features
- Streaming transcript preview while user is speaking using `transcription.delta`.[cite:18]
- Streaming text response from the LLM before TTS begins.
- Multiple Voxtral TTS voices and voice cloning from a short reference clip.
- Cross-lingual voice synthesis (ask in English, hear the answer in French with the same voice).
- Upload a small FAQ file or knowledge base for domain-specific answers.
- Keyboard shortcut for push-to-talk.

## Explicit non-goals
- No barge-in during assistant speech in v1.
- No multiple simultaneous users.
- No persistent account system.
- No long-term memory beyond current browser session.
- No complex tool use in first version.

## Functional requirements
### Voice input
- User clicks and holds Talk, or toggles Talk depending on implementation choice.
- App records mic audio and sends it to backend for realtime transcription.
- Frontend may show partial text, but orchestration should use finalized text as the canonical user utterance.[cite:18]

### ASR orchestration
- Backend opens a realtime ASR session and forwards audio chunks.
- On final transcript event, backend closes or completes the active utterance for response generation.[cite:7]
- Transcript text is normalized before sending downstream, for example trimming whitespace and removing empty outputs.

### Response generation
- Backend sends the finalized user utterance plus recent chat history to an LLM or rules engine.
- Responses should be concise, voice-friendly, and safe to read aloud.
- Maximum response length should be configurable.

### Speech output
- Voxtral TTS generates spoken audio for each assistant response using `model="voxtral-mini-tts-2603"`.
- Default to a warm, natural Voxtral TTS built-in voice.
- Support optional zero-shot voice cloning: user uploads a short reference audio clip. Use the `ref_audio` parameter (base64-encoded audio) — this works on the free plan. Do NOT use `voices.create()` (paid only).
- The speaking state remains active until playback ends or the user cancels.
- UI should prevent overlapping assistant audios in v1.

## Suggested architecture
### Frontend
- `VoiceInputControl`
- `ConversationView`
- `AssistantStateBadge`
- `AudioPlaybackManager`
- `PromptPresetSelector`

### Backend
- `ASRSessionManager` for Voxtral realtime.[cite:18]
- `ConversationOrchestrator`
- `LLMAdapter`
- `TTSAdapter`
- `SessionStateStore` in memory only

### Data model
- Message: `id`, `role`, `text`, `createdAt`, `source`
- Session state: `status`, `activeAsrSession`, `pendingUserText`, `pendingAssistantText`, `activeAudio`

## UI requirements
- Clean two-column or single-column layout.
- Centered Talk button and visible state badge.
- Conversation feed with user and assistant bubbles.
- Small technical drawer for recognized transcript, latency, and debug logs.
- Responsive design for desktop and laptop first; mobile support is nice but secondary.

## Acceptance criteria
- User can ask at least 10 spoken questions in one session.
- Each completed utterance appears as transcript text before assistant response generation.
- Assistant returns visible text and audible TTS for successful requests.
- Canceling TTS works reliably.
- Errors in TTS or LLM do not crash the app shell.
- Session history remains coherent during normal use.

## Quality targets
- Turn-based flow should feel predictable and easy to explain.
- Keep perceived delay low, but prioritize stability over aggressive overlap.
- A balanced ASR delay around 480 ms is a sensible default because Voxtral Realtime is reported to remain within 1–2% WER of stronger baselines at that setting.[cite:4]
- UX should clearly expose where latency occurs: listening, transcribing, generating, or speaking.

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

# STT — use await, NOT async with
connection = await client.audio.realtime.connect(
    model="voxtral-mini-transcribe-realtime-2602",
    audio_format=AudioFormat(encoding="pcm_s16le", sample_rate=16000),
    target_streaming_delay_ms=480
)
await connection.send_audio(pcm_bytes)  # raw bytes, not base64
# ... handle events with isinstance() checks ...
await connection.flush_audio()
await connection.end_audio()
await connection.close()

# LLM — chat completion
response = client.chat.complete(
    model="mistral-small-latest",
    messages=conversation_history[-20:],  # cap history
    max_tokens=300
)

# TTS — method is .complete(), param is input=, returns base64 audio_data
response = client.audio.speech.complete(
    model="voxtral-mini-tts-2603",
    input="Hello world",
    voice_id="Oliver - Cheerful",  # from client.audio.voices.list(limit=50)
    response_format="mp3"
)
audio_bytes = base64.b64decode(response.audio_data)

# TTS with voice cloning (free plan — ref_audio, NOT voices.create)
response = client.audio.speech.complete(
    model="voxtral-mini-tts-2603",
    input="Hello world",
    ref_audio=base64_encoded_audio,
    response_format="mp3"
)

# List voices — proxy through /api/voices endpoint
voices = client.audio.voices.list(limit=50)
```

## Key implementation details
- **Two-phase flow**: STT transcribes to editable input field → user reviews/edits → sends to LLM + TTS. Not a single automatic pipeline.
- `AudioFormat` only takes `encoding` and `sample_rate` — do NOT pass `channels` or `bit_depth`.
- Browser sends mixed binary (PCM audio) and JSON (control messages) over the same WebSocket. Backend detects bytes vs text.
- `python-multipart>=0.0.9` required for voice clone file uploads.
- Default voice selected by preference list: `["Jane - Confident", "Oliver - Cheerful", "Jane - Neutral"]`.
- Preset keys in code: `"helper"`, `"tutor"`, `"course"`, `"sarcastic"` (not `general_helper` etc.).

## Suggested file structure
```
project-2-voice-assistant/
├── SPEC.md
├── server.py              # FastAPI backend (STT + LLM + TTS orchestration)
├── static/
│   ├── index.html
│   ├── style.css
│   └── app.js
├── requirements.txt
└── .env.example
```

## Deliverables
- Working frontend (vanilla HTML/CSS/JS in `static/`).
- Working backend (`server.py` using FastAPI on port 8765).
- Configurable prompt/persona system (preset prompts for `helper`, `tutor`, `course`).
- `requirements.txt` with `mistralai[realtime]>=2.3.0`, `fastapi>=0.115.0`, `uvicorn[standard]>=0.34.0`, `python-dotenv>=1.0.0`, `python-multipart>=0.0.9`.
- `.env.example` with `MISTRAL_API_KEY=your-api-key-here`.

## Build notes for coding agent
Implement the system as a simple, explicit state machine rather than a loose set of async callbacks. Finish the end-to-end flow first: user speech -> final transcript -> response text -> TTS playback. Run the server on port 8765 (port 8000 is taken). The backend serves the frontend static files directly. Handle `UnknownRealtimeEvent` gracefully (import from `mistralai.extra.realtime`).[cite:18][cite:20]
