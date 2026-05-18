# Module 00: Getting Started with Mistral AI

> Seven scripts. One API key. Every core Mistral capability in under an hour.

## What You'll Build

Seven standalone Python scripts that cover the full Mistral API surface: chat completions, model comparison, configurable reasoning, streaming, function calling, vision, and text-to-speech with voice cloning. Run them in order — each one builds on the last.

## Prerequisites

- Python 3.10+
- A [Mistral API key](https://console.mistral.ai) — free plan is enough
- No prior module required

## Key Concepts

- **Model selection**: `mistral-small-latest` vs `mistral-large-latest` — cost vs quality trade-off
- **Configurable reasoning**: `reasoning_effort="none"` | `"low"` | `"high"` — same model, different thinking depth
- **Streaming**: tokens arrive as they're generated; time-to-first-token matters for UX
- **Function calling**: the model decides when to call your tools and with what arguments
- **Vision**: images go in as base64 — Mistral doesn't fetch external URLs
- **Voice cloning**: `ref_audio` lets you clone any voice on the free plan

## Mistral APIs Used

| Capability | Model | SDK call |
|---|---|---|
| Chat | `mistral-small-latest` | `client.chat.complete()` |
| Reasoning | `mistral-small-latest` | `chat.complete(reasoning_effort="high")` |
| Streaming | `mistral-small-latest` | `client.chat.stream()` |
| Function calling | `mistral-small-latest` | `chat.complete(tools=[...])` |
| Vision | `mistral-small-latest` | message with `image_url` (base64) |
| TTS | `voxtral-mini-tts-2603` | `client.audio.speech.complete()` |
| Voice cloning | `voxtral-mini-tts-2603` | `speech.complete(ref_audio=...)` |

## Setup & Run

```bash
cd 00-getting-started
python -m venv venv && source venv/bin/activate
pip install -r requirements.txt
export MISTRAL_API_KEY=your_key_here
```

Then run each script:

```bash
python 01_first_api_call.py
python 02_model_comparison.py
python 03_configurable_reasoning.py
python 04_streaming.py
python 05_function_calling.py
python 06_vision.py
python 07_voxtral_tts.py
```

Each script prints its output to the terminal. Script 07 writes an MP3 file to `audio_output/`.

## Key Files

| File | What it does |
|---|---|
| `01_first_api_call.py` | Basic chat completion — prints response + token usage |
| `02_model_comparison.py` | Same prompt to Small and Large — compare quality, latency, cost |
| `03_configurable_reasoning.py` | `reasoning_effort` at none / low / high on the same math problem |
| `04_streaming.py` | Streams tokens and measures time-to-first-token |
| `05_function_calling.py` | Full tool-use loop: weather + time tools, model calls them |
| `06_vision.py` | Sends a base64-encoded image and asks questions about it |
| `07_voxtral_tts.py` | TTS with emotion steering + voice cloning via `ref_audio` |
| `SPEC.md` | Full spec — feed this to Claude Code or Cursor to regenerate the scripts |

## Explore Further

1. Try `reasoning_effort="high"` on a tricky logic puzzle — watch the response time jump and quality improve
2. In `07_voxtral_tts.py`, record 10 seconds of your own voice and pass it as `ref_audio` — free voice cloning
3. In `05_function_calling.py`, add a third tool (e.g., `get_stock_price`) and ask a question that triggers it
