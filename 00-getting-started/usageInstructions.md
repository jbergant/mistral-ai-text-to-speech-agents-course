# Module 1: Getting Started with Mistral AI — Usage Instructions

## Setup

```bash
cd sampleProjects/project-0-getting-started

# Create and activate virtual environment
python -m venv venv
source venv/bin/activate

# Install dependencies
pip install -r requirements.txt

# Configure API key
cp .env.example .env
# Edit .env and paste your Mistral API key
```

Each exercise is a standalone Python script. Run them one at a time.

---

## Exercise 1: First API Call (`01_first_api_call.py`)

Your first contact with the Mistral API — a basic chat completion call.

### How to test

```bash
python 01_first_api_call.py
```

### What it does

1. Sends "Explain what a neural network is in 2 sentences" to `mistral-small-latest`
2. Prints the response and metadata (model name, token counts, finish reason)
3. Then sends a second message with a pirate system prompt: "You are a pirate. Answer everything in pirate speak." + "What is machine learning?"
4. Shows how system messages change the model's behavior

### What to look for

- The response is concise (2 sentences as requested)
- Metadata shows prompt tokens, completion tokens, total tokens
- The pirate response actually sounds like a pirate
- `temperature=0.7` and `max_tokens=150` are set on the second call

---

## Exercise 2: Model Comparison (`02_model_comparison.py`)

Same prompt, two models — see the difference in quality and speed.

### How to test

```bash
python 02_model_comparison.py
```

### What it does

1. Sends the same creative prompt to both `mistral-small-latest` and `mistral-large-latest`:

> "Two medieval peasants are arguing about whether the Earth is round. Write their debate, but one of them keeps bringing up his goat."

2. Measures latency for each
3. Prints token usage comparison
4. Shows a takeaway about when to use which model

### What to look for

- Both models handle the creative prompt, but Large should produce more nuanced writing
- Latency: Small is noticeably faster
- Token usage: both use similar prompt tokens but may differ in completion
- The goat keeps showing up in both versions (the model follows the constraint)

---

## Exercise 3: Configurable Reasoning (`03_configurable_reasoning.py`)

One model, three reasoning depths — `none`, `low`, `high`.

### How to test

```bash
python 03_configurable_reasoning.py
```

### What it does

**Part 1** — simple question: "What is the capital of France?"
- Runs with `reasoning_effort="none"`, `"low"`, and `"high"`
- For a simple factual question, all three give the same answer
- But token usage and latency increase with reasoning depth

**Part 2** — complex problem: the classic fox/chicken/grain river crossing puzzle
- `none`: may give an incorrect or shallow answer
- `low`: better reasoning but might miss edge cases
- `high`: full chain-of-thought with `[THINKING]` blocks visible in output

### What to look for

- `reasoning_effort="high"` returns structured content: `[THINKING]` blocks (the model's reasoning) followed by `[ANSWER]` (the final response)
- The thinking blocks show step-by-step reasoning for the river crossing
- Latency increases significantly from none → low → high
- Token usage jumps with high reasoning (thinking tokens count)
- Has retry logic with exponential backoff for intermittent 503 errors

---

## Exercise 4: Streaming (`04_streaming.py`)

Stream tokens as they arrive instead of waiting for the full response.

### How to test

```bash
python 04_streaming.py
```

### What it does

1. Sends "Write a short poem about a robot learning to sing" — **non-streaming** first
2. Prints the full response and total time
3. Then sends the same prompt **streaming**
4. Tokens appear one by one in the terminal as they arrive
5. Prints time-to-first-token vs total time

### What to look for

- Non-streaming: blank wait, then the full poem appears at once
- Streaming: tokens appear immediately, one by one — you see the poem being written
- Time-to-first-token for streaming is much lower than the non-streaming total time
- The streaming API uses `client.chat.stream()` instead of `client.chat.complete()`
- Each chunk is accessed via `chunk.data.choices[0].delta.content`

---

## Exercise 5: Function Calling (`05_function_calling.py`)

The model decides when to call your functions, you execute them, and it uses the results.

### How to test

```bash
python 05_function_calling.py
```

### What it does

1. Defines two tools: `get_weather(city)` and `get_time(timezone)`
2. Sends: "What's the weather like in Paris and what time is it there?"
3. The model returns `tool_calls` — it wants to call both functions
4. The script executes the simulated functions and sends results back
5. The model produces a final answer combining both results

### What to look for

- The model decides to call **two** tools from a single user message
- Tool calls include structured arguments: `{"city": "Paris"}` and `{"timezone": "Europe/Paris"}`
- After executing both functions and sending results back, the model writes a natural-language answer combining weather and time
- The full loop: user → model → tool_calls → execute → tool_results → final answer
- `tool_choice="auto"` lets the model decide whether to call tools or answer directly

---

## Exercise 6: Vision (`06_vision.py`)

Send images to the model and ask questions about them.

### How to test

```bash
python 06_vision.py
```

### What it does

1. **Math problem image** — creates a simple PNG with "2 + 3 = ?" and asks the model to solve it
2. **Notes image** — creates a PNG with "Chapter 5: Photosynthesis" notes, asks for a child-friendly summary
3. **Your own image** — if you place any image at `my_image.png`, it analyzes that too

### What to look for

- The model reads text from the generated images and understands context
- For the math image, it should identify and solve "2 + 3 = 5"
- For the notes image, it should summarize photosynthesis in simple language
- Images are sent as base64 data URLs: `"data:image/png;base64,{base64_data}"`
- The `image_url` field uses a bare string (not `{"url": "..."}` wrapper)

---

## Exercise 7: Voxtral TTS (`07_voxtral_tts.py`)

Text-to-speech with built-in voices, emotion steering, and voice cloning.

### How to test

```bash
python 07_voxtral_tts.py
```

### What it does

1. **Lists all available voices** — prints name, ID, and languages for each
2. **Cheerful voice** — generates "Hello! This is Voxtral..." with Oliver - Cheerful, saves to `audio_output/01_cheerful_oliver.mp3`
3. **Sad voice** — generates a melancholy sentence with Jane - Sad, saves to `audio_output/02_sad_jane.mp3`
4. **French voice** — generates French text with Marie - Curious, saves to `audio_output/03_french_marie.mp3`
5. **Angry voice** — generates an angry sentence with Paul - Angry, saves to `audio_output/04_angry_paul.mp3`
6. **Voice cloning** — if `reference_voice.mp3` exists, clones that voice using `ref_audio` parameter
7. **Cross-lingual cloning** — same cloned voice, but speaking French. Your voice saying "Bonjour!" — saves to `audio_output/06_cloned_french.mp3`

### Testing voice cloning

To test voice cloning:
1. Place a short audio clip (ten to twenty seconds) at `reference_voice.mp3`
   — or use one from the repo: `cp ../../voice-cloning/genuine-excitement/genuine-excitement.mp3 reference_voice.mp3`
2. Re-run the script
3. Listen to `audio_output/05_cloned_voice.mp3` — it should sound like the reference

### What to look for

- All audio files saved to `audio_output/`
- Listen to the files — the emotions are clearly different (cheerful vs sad vs angry)
- The French voice speaks natural-sounding French
- Voice cloning uses `ref_audio` parameter (base64-encoded) — free plan compatible
- `voices.create()` mentioned as paid-plan-only alternative
- The response contains `.audio_data` (base64) which must be decoded before saving

### Audio output files

| File | Voice | Content |
|------|-------|---------|
| `01_cheerful_oliver.mp3` | Oliver - Cheerful | Voxtral introduction |
| `02_sad_jane.mp3` | Jane - Sad | Melancholy sentence |
| `03_french_marie.mp3` | Marie - Curious | French greeting |
| `04_angry_paul.mp3` | Paul - Angry | Angry deadline complaint |
| `05_cloned_voice.mp3` | Cloned from reference | Voxtral cloning demo |
| `06_cloned_french.mp3` | Cloned from reference | Your voice speaking French |

---

## Key Differences from Projects 1–5

| Aspect | Project 0 (Getting Started) | Projects 1–5 |
|--------|---------------------------|---------------|
| Format | Standalone Python scripts | Full web apps (FastAPI + frontend) |
| UI | Terminal output only | Browser-based |
| Purpose | Learn individual API calls | Build real applications |
| Complexity | One concept per script | Multiple APIs working together |
| Testing | Run each script, read output | Interactive demo in browser |
