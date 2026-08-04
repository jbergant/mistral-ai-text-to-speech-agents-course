# Voxtral Voice Stack — STT, TTS, and Voice Cloning

Everything in this course's voice projects runs on the Voxtral stack. STT, TTS, and voice cloning, all from the same `mistralai` package.

## Realtime STT

Model: `voxtral-mini-transcribe-realtime-2602`

Streams audio over a WebSocket and emits transcript events as you speak. Two event types matter:
- `transcript.partial`: tentative text while the speaker is still talking
- `transcript.final`: committed text once the model decides the utterance is done

```python
from mistralai.client import Mistral
from mistralai.extra.realtime.audio_helpers import AudioFormat

client = Mistral(api_key=os.environ["MISTRAL_API_KEY"])

async with client.audio.realtime.connect(
    model="voxtral-mini-transcribe-realtime-2602",
    audio_format=AudioFormat(encoding="pcm_s16le", sample_rate=16000),
) as connection:
    await connection.send_audio(pcm_bytes)
    async for event in connection:
        if event.type == "transcript.partial":
            print(event.data.text)          # live, may change
        elif event.type == "transcript.final":
            print(event.data.text)          # committed
```

**Audio requirements**: PCM16, 16 kHz, mono. The browser's `MediaRecorder` doesn't output this natively. The frontend must convert. See `01-live-subtitling/static/app.js` for the conversion pattern.

**Install**: `pip install "mistralai[realtime]>=2.3.0"`. The base package does not include WebSocket support.

**Latency presets** (module 01, the dual-delay trick):
- `fast`: ~240ms. Most responsive but occasional errors on fast speech.
- `balanced`: ~480ms. Good default.
- `accurate`: ~2.4s. Best accuracy but noticeable delay.

## Offline STT

Model: `voxtral-mini-latest`

Transcribes a complete audio file. Supports diarization, word-level timestamps, and context biasing.

```python
from mistralai.models import MistralFile

with open("recording.mp3", "rb") as f:
    audio_file = MistralFile(file_name="recording.mp3", content=f.read())

response = client.audio.transcriptions.complete(
    model="voxtral-mini-latest",
    file=audio_file,
    diarize=True,            # label who is speaking
    timestamps="word",       # per-word timing
    context="Mistral AI Voxtral",  # bias towards specific vocabulary
)
print(response.text)
```

## TTS

Model: `voxtral-mini-tts-2603`

Generates speech from text. Returns raw audio bytes (MP3).

```python
response = client.audio.speech.complete(
    model="voxtral-mini-tts-2603",
    voice="léa",             # built-in voice name
    input="Hello, this is a test.",
)

with open("output.mp3", "wb") as f:
    f.write(response.audio)
```

**30 built-in voices**, mostly French and English names. List them yourself with `client.audio.voices.list()` (the call this course teaches), or see Mistral's audio docs at [docs.mistral.ai/capabilities/audio/](https://docs.mistral.ai/capabilities/audio/) (link checked 2026-08-04).

**Emotion steering**: describe delivery in the `input` text itself. "Say warmly and slowly: Welcome back." The model follows natural language cues.

## Voice cloning with `ref_audio`

Pass a base64-encoded audio sample as `ref_audio` to clone that voice inline. No account setup, works on the free plan.

```python
import base64

with open("my_voice.mp3", "rb") as f:
    ref_audio_b64 = base64.b64encode(f.read()).decode("utf-8")

response = client.audio.speech.complete(
    model="voxtral-mini-tts-2603",
    input="This will sound like the reference voice.",
    ref_audio=ref_audio_b64,
)
```

**Best results**:
- 10–30 seconds of clean speech (no music, no background noise)
- MP3 or WAV
- Single speaker
- Natural speaking pace, not too fast or exaggerated

## `ref_audio` vs `voices.create()`

| | `ref_audio` | `voices.create()` |
|---|---|---|
| Plan | Free | Paid only |
| Persistence | Per-request (pass each time) | Saved as named voice, reuse by ID |
| Setup | None | One API call to create |
| Use case | This course, prototypes | Production apps with a fixed brand voice |

For everything in this course, `ref_audio` is the right choice.

## The relay pattern

Browsers cannot connect directly to Voxtral Realtime. CORS restrictions and server-side API key requirements mean the connection has to go through your backend:

```
Browser (mic audio)
    → WebSocket → FastAPI backend
                    → WebSocket → Voxtral Realtime
                    ← transcript events ←
    ← transcript events ←
```

The backend relays audio bytes upstream and transcript events downstream. See `server.py` in modules 01–03 for the implementation.
