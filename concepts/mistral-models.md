# Mistral Models — Which to Use When

## Model lineup

| Model | Best for | Notes |
|---|---|---|
| `mistral-small-latest` | Chat, function calling, vision, streaming | Default choice — fast, cheap, capable. Used in modules 00–04. |
| `mistral-large-latest` | Complex reasoning, long documents, hard analysis | Higher quality, higher cost. Use when Small 4 isn't good enough. |
| `mistral-medium-latest` | Agent orchestration | Balance of quality and speed for multi-step tasks. Used in module 05. |
| `voxtral-mini-tts-2603` | Text-to-speech | 30+ built-in voices, emotion steering, voice cloning via `ref_audio`. |
| `voxtral-mini-transcribe-realtime-2602` | Realtime speech-to-text | WebSocket streaming. Low latency. Requires `mistralai[realtime]`. |
| `voxtral-mini-latest` | Offline speech-to-text | File transcription, diarization, word timestamps. |
| `mistral-ocr-latest` | Document OCR | Extracts structured text from PDFs and images. Returns markdown per page. |
| `pixtral-12b-2409` | Vision — diagrams, charts, photos | Understands layout and visual context that OCR alone misses. |

## When to use Small vs Large

Use `mistral-small-latest` by default. Switch to `mistral-large-latest` when:
- The task requires multi-step reasoning over long context
- Small consistently gives wrong or shallow answers on the same prompt
- You're doing document analysis or complex code generation

For real-time voice applications, always stick with Small — latency matters more than marginal quality gains.

## Configurable reasoning (`reasoning_effort`)

Available on `mistral-small-latest` and `mistral-large-latest`. Same model, different thinking depth:

```python
# Fast, no internal reasoning — best for simple factual questions
client.chat.complete(model="mistral-small-latest", reasoning_effort="none", messages=[...])

# Default — balanced speed and quality
client.chat.complete(model="mistral-small-latest", reasoning_effort="low", messages=[...])

# Full reasoning — best for math, logic, multi-step problems
client.chat.complete(model="mistral-small-latest", reasoning_effort="high", messages=[...])
```

`reasoning_effort="high"` roughly doubles latency. Use it for:
- Homework explanations (module 04 — adaptive based on content complexity)
- Multi-step word problems
- Code generation that needs to get it right first time

Don't use it for voice assistant responses — the latency is noticeable and users don't benefit from the extra thinking on conversational replies.

## What makes Mistral different

- **Open weights**: flagship models are publicly released — you can self-host, fine-tune, and audit
- **MoE architecture**: tokens route through 2 of 8 expert networks. More efficient at scale than dense transformers.
- **EU sovereignty**: all inference runs in Europe. Designed for GDPR compliance.
- **Full voice stack in one SDK**: STT (realtime + offline), TTS, voice cloning — no third-party services needed
