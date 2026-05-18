# Module 0: Getting Started with Mistral AI

## Goal
Walk students through Mistral AI setup and core API concepts with hands-on code-along exercises. By the end, students have a working dev environment and have used the key building blocks that every subsequent project depends on.

## Product outcome
A set of small, runnable scripts that demonstrate each core Mistral capability. Not a standalone app — these are the foundation exercises that students reference throughout the course.

## Required stack
- Python 3.10+
- Mistral Python SDK: `mistralai>=2.3.0` (install with `pip install mistralai`)
- For Exercise 7 (TTS): `pip install mistralai` is sufficient
- Import: `from mistralai.client import Mistral`
- Client init: `client = Mistral(api_key=os.environ["MISTRAL_API_KEY"])`
- Standalone Python scripts (no Jupyter needed)

## Exercises

### Exercise 1: Setup and first API call
- Create a Mistral account and generate an API key.
- Install the Mistral Python SDK (`pip install mistralai`).
- Make a basic chat completion call with `model="mistral-small-latest"`.
- Print the response and inspect the usage metadata (tokens, cost).

### Exercise 2: Model comparison
- Send the same prompt to `model="mistral-small-latest"` and `model="mistral-large-latest"`.
- Compare response quality, latency, and token cost.
- Discuss when to use which model.

### Exercise 3: Configurable reasoning
- Send a simple question with `reasoning_effort: "none"` — fast, direct answer.
- Send the same question with `reasoning_effort: "low"` — brief reasoning.
- Send a complex math/logic problem with `reasoning_effort: "high"` — full chain-of-thought.
- Compare the responses, latency, and token usage across all three levels.
- Key takeaway: one model, one API, adjustable thinking depth.

### Exercise 4: Streaming responses
- Make a streaming chat completion call.
- Print tokens as they arrive.
- Discuss why streaming matters for voice and real-time applications (sets up Modules 2-4).

### Exercise 5: Function calling
- Define a simple tool (e.g., `get_weather(city: str)`).
- Send a user message that should trigger the tool.
- Handle the tool call response: extract arguments, simulate execution, send result back.
- Complete the full tool-use loop: user → model → tool call → tool result → final answer.
- Key takeaway: this pattern is the foundation for voice agents (Module 4) and multi-agent tool use (Module 6).

### Exercise 6: Vision (Pixtral)
- Send an image (chart, diagram, or photo) to Mistral Small 4 with a question about it.
- Discuss multimodal input format (base64 vs URL).
- Key takeaway: sets up the OCR + vision pipeline in Module 5.

### Exercise 7: Voxtral TTS — Hello World
- Make a Voxtral TTS API call with `model="voxtral-mini-tts-2603"` to generate speech from text.
- Play the audio locally.
- Try different built-in voices.
- Try zero-shot voice cloning using `ref_audio` parameter (base64-encoded audio clip). This is free-plan compatible — do NOT use `voices.create()` (paid only).
- Key takeaway: instant preview of what students will build in Modules 3-5.

## Nice-to-have exercises
- Mistral OCR: extract text from a document image using `model="mistral-ocr-latest"` (preview for Module 5).
- JSON mode / structured output with `response_format`.
- Batch API for bulk processing.

## Model reference
| Capability | Model string |
|-----------|-------------|
| Chat / reasoning / vision | `mistral-small-latest` |
| Advanced reasoning | `mistral-large-latest` |
| TTS | `voxtral-mini-tts-2603` |
| OCR | `mistral-ocr-latest` |

## SDK patterns
```python
import os
from dotenv import load_dotenv
from mistralai.client import Mistral

load_dotenv()
client = Mistral(api_key=os.environ["MISTRAL_API_KEY"])

# Chat completion
response = client.chat.complete(
    model="mistral-small-latest",
    messages=[{"role": "user", "content": "Hello!"}]
)
print(response.choices[0].message.content)

# Vision (base64 — use bare string, not {"url": ...} wrapper)
response = client.chat.complete(
    model="mistral-small-latest",
    messages=[{"role": "user", "content": [
        {"type": "text", "text": "What's in this image?"},
        {"type": "image_url", "image_url": f"data:image/png;base64,{b64_string}"}
    ]}]
)

# TTS — method is .complete(), param is input=, returns base64 audio_data
response = client.audio.speech.complete(
    model="voxtral-mini-tts-2603",
    input="Hello world",
    voice_id="Oliver - Cheerful",  # from client.audio.voices.list(limit=50)
    response_format="mp3"
)
audio_bytes = base64.b64decode(response.audio_data)

# TTS with voice cloning (free plan — uses ref_audio, NOT voices.create)
response = client.audio.speech.complete(
    model="voxtral-mini-tts-2603",
    input="Hello world",
    ref_audio=base64_encoded_audio,
    response_format="mp3"
)

# List available voices
voices = client.audio.voices.list(limit=50)
for v in voices.data:
    print(v.id, v.name)
```

## Key SDK gotchas
- `reasoning_effort="high"` returns content as a **list** of chunks: `ThinkChunk` (type="thinking") and `TextChunk` (type="text"). Must iterate and filter for text.
- Intermittent 503 errors from Mistral — add retry logic with exponential backoff.
- Vision `image_url` uses a bare string (`"image_url": "data:..."`) not `{"url": "data:..."}`.
- TTS response `.audio_data` is base64-encoded — must `base64.b64decode()` before writing to file.

## Explicit non-goals
- No web app or frontend.
- No complex architecture.
- No deployment.

## Suggested file structure
```
project-0-getting-started/
├── SPEC.md
├── 01_first_api_call.py
├── 02_model_comparison.py
├── 03_configurable_reasoning.py
├── 04_streaming.py
├── 05_function_calling.py
├── 06_vision.py
├── 07_voxtral_tts.py
├── requirements.txt
└── .env.example
```

## Deliverables
- Working Python scripts for each exercise.
- `requirements.txt` with `mistralai>=2.3.0`, `python-dotenv>=1.0.0`, `Pillow>=10.0.0`.
- `.env.example` with `MISTRAL_API_KEY=your-api-key-here`.
- Brief comments in each script explaining what it demonstrates.

## Build notes for coding agent
Each exercise should be a single, self-contained Python script that runs independently. Keep them short and focused — each one teaches exactly one concept. Use print statements liberally so students see what's happening. No frameworks, no abstractions, just direct API calls.
