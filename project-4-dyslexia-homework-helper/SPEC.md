# Project Spec 4: Dyslexia Homework Helper

## Goal
Build a voice-first homework helper web app designed for kids with dyslexia. The child takes a photo of a worksheet, textbook page, or handout; the system extracts and understands the content using Mistral OCR and Pixtral vision; an LLM explains it in clear, simple language; and Voxtral TTS reads the explanation aloud in a natural, familiar voice. The child can ask follow-up questions using Voxtral STT so they never need to type.

## Product outcome
The finished app should feel like a patient tutor sitting next to the child. Snap a photo, hear the content explained simply, ask questions by talking. The entire interaction loop is visual and auditory — no reading walls of text, no typing. Explanations are adapted for a dyslexia-friendly reading level and displayed with accessible formatting.

## Primary user story
As a child with dyslexia, I can take a picture of my homework, hear it explained to me in simple words, and ask follow-up questions out loud until I understand it.

## Secondary user story
As a parent, I can set up the app with a familiar TTS voice (optionally cloned from a short recording) and configure the reading level so explanations match my child's needs.

## Required stack
- Frontend: React (Vite) web app with dyslexia-friendly UI.
- Backend: Python (FastAPI) orchestration service on port **8765**.
- Mistral SDK: `pip install mistralai[realtime]>=2.3.0` (the `[realtime]` extra is required for WebSocket STT support).
- Import: `from mistralai.client import Mistral`
- Client init: `client = Mistral(api_key=os.environ["MISTRAL_API_KEY"])`
- OCR: `model="mistral-ocr-latest"` via `client.ocr.process()` — extracts text from photos.
- Vision: `model="mistral-small-latest"` via `client.chat.complete()` with base64 image — understands diagrams, charts, math notation, layout context that OCR alone may miss. Use base64 data URLs (Mistral can't fetch many external URLs).
- LLM: `model="mistral-small-latest"` for explanation generation with configurable `reasoning_effort`.
- ASR: `model="voxtral-mini-transcribe-realtime-2602"` via `client.audio.realtime.connect()` for voice questions.
- Audio format for ASR: PCM16 (`pcm_s16le`), mono, 16 kHz.
- TTS: `model="voxtral-mini-tts-2603"` via `client.audio.speech.complete()` for reading explanations aloud.

## Required features
### Photo capture and document understanding
- Camera capture button or file upload for photos of homework pages.
- Send captured image to Mistral OCR for text extraction.
- Send image to Pixtral/vision model for layout and diagram understanding.
- Merge OCR text and vision context into a unified document representation.
- Support for printed text, handwritten text, math equations, diagrams, tables, and mixed content.

### Explanation generation
- LLM receives the extracted content and generates a clear, simple explanation.
- System prompt tuned for dyslexia-friendly communication: short sentences, common words, concrete examples, step-by-step breakdowns.
- Three explanation modes with API keys `read`, `explain`, `walkthrough`: "Read it to me" (just reads the content clearly — this is the default), "Explain it" (simplifies and explains), "Walk me through it" (step-by-step problem solving).
- For math problems: show worked examples step by step rather than just giving the answer.
- Configurable reading level (approximate grade level or simple/medium/detailed toggle).

### Voice interaction
- Large, obvious Talk button for asking follow-up questions.
- Voxtral Realtime STT transcribes the child's question.
- Follow-up questions are answered in the context of the current homework page.
- Clear state indicators: `ready`, `listening`, `thinking`, `speaking`, `error`.
- No typing required for any part of the interaction.

### Text-to-speech output
- Voxtral TTS reads all explanations aloud automatically.
- Natural pacing with pauses between steps and sections.
- Replay button to hear the explanation again.
- Stop button to cancel speech.
- Optional voice cloning from a short reference audio clip (parent or teacher voice) using `ref_audio` parameter (base64-encoded). This works on the free plan — do NOT use `voices.create()` (paid only).

### Dyslexia-friendly display
- Large, configurable font size.
- Dyslexia-friendly font option (OpenDyslexic or similar).
- High-contrast color themes.
- Text displayed in short, chunked paragraphs.
- Current sentence highlighted during TTS playback.
- Key terms highlighted or bolded.
- Minimal visual clutter.

### Session management
- Conversation history for the current homework session.
- Ability to upload a new page without losing conversation context.
- Clear/reset session button.

## Nice-to-have features
- Sentence-level highlight sync during TTS playback.
- Multiple saved voice profiles (mom, dad, teacher).
- Emotion-aware TTS: encouraging tone for explanations, calm tone for corrections.
- Simple progress tracking: pages reviewed in this session.
- Parent/setup mode protected by a simple PIN.
- Export session summary for parents to review later.
- Batch mode: upload multiple pages and get explanations for all.
- Support for additional languages using Voxtral TTS multilingual capabilities.

## Explicit non-goals
- No user accounts or authentication in v1.
- No persistent storage or database in v1.
- No grading or scoring.
- No direct integration with school platforms.
- No chat-based text input — voice is the primary input method.
- No complex tool calling or agent orchestration.

## Functional requirements
### Image processing pipeline
- Accept camera capture or file upload (JPEG, PNG, PDF single page).
- Run OCR and vision in **parallel** using `loop.run_in_executor()` + `asyncio.gather()` (SDK calls are synchronous/blocking, not async-native):
  - OCR: `client.ocr.process(model="mistral-ocr-latest", document=ImageURLChunk(image_url=data_url))` — returns `response.pages` with `page.markdown` for each page.
  - Vision: `client.chat.complete(model="mistral-small-latest", messages=[...])` with base64 image data URL — layout and diagram interpretation.
- Combine results: OCR provides accurate text, vision provides layout and diagram interpretation.
- Handle common homework artifacts: lined paper, margins, printed headers, handwritten answers.

### Explanation engine
- System prompt should specify: target reading level, preference for concrete examples, step-by-step structure, and encouragement.
- Use `reasoning_effort: "low"` for all modes (high intermittently returns empty responses with only ThinkChunk and no TextChunk).
- Cap explanation length to keep responses voice-friendly (target under 60 seconds of speech per response chunk).
- For long content, break into sections and offer to continue.

### Voice input
- Single large Talk button, no hold-to-talk (easier for kids).
- Toggle behavior: tap to start listening, tap again to stop, or auto-stop on silence.
- Partial transcript visible while speaking.
- Final transcript sent to LLM with homework context.

### Voice output
- Voxtral TTS generates speech using `model="voxtral-mini-tts-2603"`.
- Default to a warm, clear built-in voice.
- If a voice clone reference is provided, use `ref_audio` parameter (base64-encoded, free plan). Do NOT use `voices.create()`.
- Audio playback with visible progress.
- Queued playback for multi-section explanations.
- Split explanations into sentences for highlight sync during playback.

## Suggested architecture
### Frontend
- `CameraCapture`: camera access, photo preview, file upload fallback.
- `DocumentViewer`: shows the captured image alongside extracted content.
- `ExplanationPanel`: displays simplified text with dyslexia-friendly formatting.
- `VoiceInput`: talk button, state badge, partial transcript.
- `AudioPlayer`: TTS playback controls, progress, replay.
- `SettingsPanel`: reading level, font size, font family, voice selection, voice clone upload.
- `SessionHistory`: conversation turns for current homework page.

### Backend
- `DocumentProcessor`: orchestrates OCR and vision calls, merges results.
- `ExplanationGenerator`: builds prompts, calls LLM with appropriate reasoning effort.
- `ASRSessionManager`: manages Voxtral Realtime sessions for voice input.
- `TTSService`: calls Voxtral TTS API, handles voice cloning references.
- `SessionStore`: in-memory conversation and document state.

## UI requirements
- Friendly, non-intimidating design suitable for children.
- Large touch targets for all interactive elements.
- Maximum two primary actions visible at any time (take photo, talk).
- Explanation text area uses dyslexia-friendly defaults out of the box.
- Visual feedback for every state transition (loading spinners, state badges).
- No small text, no dense layouts, no overwhelming options on the main screen.
- Settings accessible but tucked away from the main interaction flow.

## Acceptance criteria
- Child can photograph a page of homework and hear an explanation within a reasonable time.
- Follow-up voice questions are answered in context of the photographed page.
- At least three follow-up questions can be asked per page without losing context.
- Explanation text is displayed in a readable, dyslexia-friendly format.
- TTS reads the full explanation aloud automatically.
- Replay and stop buttons work reliably.
- Math problems receive step-by-step walkthrough rather than just an answer.
- Uploading a new photo starts a fresh context without requiring a page reload.
- Voice clone TTS works when a reference audio clip is provided.

## Quality targets
- Prioritize clarity and simplicity of explanations over technical completeness.
- OCR accuracy should handle typical printed homework worksheets reliably.
- Handwritten content may have lower accuracy and that is acceptable in v1.
- TTS should sound natural and warm, not robotic.
- Voice interaction should feel forgiving — the app should handle partial or unclear questions gracefully rather than failing silently.
- UI should be usable by a child without adult assistance after initial setup.

## SDK patterns
```python
from mistralai.client import Mistral
from mistralai.client.models import (
    AudioFormat, ImageURLChunk,
    TranscriptionStreamTextDelta,
    TranscriptionStreamSegmentDelta,
    TranscriptionStreamDone,
    RealtimeTranscriptionSessionCreated,
    RealtimeTranscriptionError,
)
from mistralai.extra.realtime import UnknownRealtimeEvent

client = Mistral(api_key=os.environ["MISTRAL_API_KEY"])

# OCR — returns response.pages with page.markdown
ocr_response = client.ocr.process(
    model="mistral-ocr-latest",
    document=ImageURLChunk(image_url=f"data:{mime_type};base64,{b64_string}")
)
text = "\n".join(page.markdown for page in ocr_response.pages)

# Vision — base64 data URL (bare string, not {"url": ...})
vision_response = client.chat.complete(
    model="mistral-small-latest",
    messages=[{"role": "user", "content": [
        {"type": "text", "text": "Describe what you see..."},
        {"type": "image_url", "image_url": f"data:{mime_type};base64,{b64_string}"}
    ]}],
    max_tokens=300
)

# Parallel OCR + Vision — SDK calls are blocking, use run_in_executor
loop = asyncio.get_event_loop()
ocr_text, vision_context = await asyncio.gather(
    loop.run_in_executor(None, run_ocr, client, image_b64, mime_type),
    loop.run_in_executor(None, run_vision, client, image_b64, mime_type)
)

# LLM — explanation generation
response = client.chat.complete(
    model="mistral-small-latest",
    messages=[...],
    reasoning_effort="low",  # "high" intermittently returns empty (ThinkChunk only)
    max_tokens=500
)

# TTS — per-sentence, batched (3 at a time to avoid 429 rate limits)
response = client.audio.speech.complete(
    model="voxtral-mini-tts-2603",
    input="One sentence at a time.",
    voice_id="Marie - Curious",
    response_format="mp3"
)
audio_bytes = base64.b64decode(response.audio_data)

# TTS with voice cloning (free plan)
response = client.audio.speech.complete(
    model="voxtral-mini-tts-2603",
    input="Here is the explanation",
    ref_audio=base64_encoded_audio,
    response_format="mp3"
)

# STT — use await, NOT async with
connection = await client.audio.realtime.connect(
    model="voxtral-mini-transcribe-realtime-2602",
    audio_format=AudioFormat(encoding="pcm_s16le", sample_rate=16000),
    target_streaming_delay_ms=480
)
await connection.send_audio(pcm_bytes)
await connection.flush_audio()
await connection.end_audio()
await connection.close()

# List voices — served via /api/voices endpoint
voices = client.audio.voices.list(limit=50)
```

## SDK gotchas
- **Realtime `.connect()` does not accept `context_bias` or `language`**: Auto-detection only. Accented speech may be misdetected as another language — handle at the LLM prompt level by instructing English-only responses.
- **`reasoning_effort="high"` intermittently returns empty**: The response contains only `ThinkChunk` and no `TextChunk`. Use `"low"` for all explanation modes. The `generate_explanation()` function retries up to 3 times for empty responses.
- **LLM content can be a list**: `choice.message.content` may be a list of content blocks, not a string. Join with: `" ".join(block.text for block in content if hasattr(block, "text"))`.
- **OCR + Vision must run in `run_in_executor`**: SDK calls are synchronous/blocking, not async-native. Use `asyncio.gather()` with `loop.run_in_executor()` for parallel execution.
- **TTS rate limits (429)**: Mistral returns 429 when per-sentence TTS fires too fast. Retry with backoff (up to 4 attempts). Frontend batches TTS requests 3 at a time.
- **`python-multipart>=0.0.9` required**: FastAPI needs this for `UploadFile` and `Form` parameters.

## Key implementation details
- **Per-sentence TTS**: split explanation into sentences (`re.split(r'(?<=[.!?])\s+', text)`), generate TTS for each sentence individually, play sequentially with highlight sync. Frontend pre-fetches in batches of 3.
- TTS retry with backoff (up to 4 attempts, 1s * attempt delay) for 429 rate limit errors.
- LLM `generate_explanation()` has retry logic (up to 3 attempts) for intermittent empty responses from Mistral.
- Follow-up LLM uses `reasoning_effort="medium"`, conversation history windowed to last 10 turns.
- WebSocket protocol: client sends `{type: "start_listening"}` BEFORE connecting the audio source (prevents race condition), server responds `{type: "state", state: "listening"}`, then raw binary PCM frames, then `{type: "stop_listening"}`. Silence timeout: 2.0s.
- WebSocket handler uses `ws.receive()` (not `ws.receive_text()`) to gracefully discard stray binary frames before `start_listening`.
- Frontend uses `stoppedRef` (useRef) to cleanly cancel sentence playback chain. `audio.onpause` handler resolves Promise when Stop is clicked.
- Frontend uses `sessionIdRef` (useRef) to avoid stale closure in WebSocket `onmessage` callback — the session ID must be current when `handleFollowUp` runs.
- Follow-up prompt instructs LLM to always respond in English (STT may misdetect accented speech as another language).
- Default voice auto-selected by preference list: `["Marie - Curious", "Oliver - Cheerful", "Jane - Confident"]`.
- `python-multipart>=0.0.9` required for file uploads.
- Vite proxy: `/api` and `/ws` (with `ws: true`) to `http://127.0.0.1:8765`.

## Suggested file structure
```
project-4-dyslexia-homework-helper/
├── SPEC.md
├── usageInstructions.md
├── server.py              # FastAPI backend (OCR + Vision + LLM + STT + TTS)
├── frontend/              # React (Vite) app with dyslexia-friendly UI
│   ├── package.json
│   ├── vite.config.js
│   ├── index.html
│   └── src/
│       ├── main.jsx
│       └── App.jsx
├── demo/                  # Sample homework photos for testing
│   ├── math.png
│   └── reading.png
├── requirements.txt
└── .env.example
```

## Deliverables
- Working React frontend (in `frontend/`, run with `npm run dev`).
- Working backend (`server.py` using FastAPI on port 8765).
- System prompts for each explanation mode (`read`, `explain`, `walkthrough`).
- `requirements.txt` with `mistralai[realtime]>=2.3.0`, `fastapi>=0.115.0`, `uvicorn[standard]>=0.34.0`, `python-dotenv>=1.0.0`, `python-multipart>=0.0.9`.
- `.env.example` with `MISTRAL_API_KEY=your-api-key-here`.
- Example homework photos for demo and testing.

## Build notes for coding agent
Build the image-to-explanation pipeline first: photo -> OCR + vision (in parallel) -> LLM explanation -> display. Add TTS playback second. Add voice follow-up questions third. The dyslexia-friendly display and voice cloning are important but should not block the core flow. Keep the UI simple and child-friendly throughout — resist the urge to add developer-facing complexity to the main interface. Run the server on port 8765 (port 8000 is taken). Use base64 data URLs for images (Mistral can't fetch many external URLs). Add retry logic for TTS rate limits (Mistral returns 429 intermittently). Handle `UnknownRealtimeEvent` gracefully (import from `mistralai.extra.realtime`).
