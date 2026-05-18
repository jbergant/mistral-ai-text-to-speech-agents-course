# Project 1: Live Subtitling — Usage Instructions

## Setup

```bash
cd sampleProjects/project-1-live-subtitling

# Create and activate virtual environment
python -m venv venv
source venv/bin/activate

# Install dependencies
pip install -r requirements.txt

# Configure API key
cp .env.example .env
# Edit .env and paste your Mistral API key
```

## Start the server

```bash
python server.py
```

Open http://127.0.0.1:8765 in your browser.

---

## Feature 1: Realtime Live Subtitling

The top section of the page does live speech-to-text via WebSocket.

1. Click **Start** — grant microphone access when prompted
2. Speak — you'll see partial text appear in real time, then finalized segments with timestamps below
3. Click **Stop** when done
4. Use **Copy** or **Download .txt** to export the transcript

### What to say

> "So we've got this app that takes your voice, sends it through a Python backend to Voxtral, and you see the words appearing on screen while you're still talking. The whole thing runs on Mistral's free plan. No paid tier needed."

This tests basic realtime transcription. The sentence is course-relevant and natural — you should see text streaming in as you speak.

---

## Feature 2: Dual-Delay Trick (realtime)

The latency dropdown controls `target_streaming_delay_ms` — how long the model waits before emitting text. More delay = more context = better accuracy.

### Test — say the same sentence at each latency

Use this sentence (it has tricky words that benefit from more context):

> "The Mixtral eight times seven B model uses a sparse mixture of experts architecture, routing each token through two of eight expert networks for efficient inference."

1. Set **Latency** to **Fast (240ms)** — click Start, say the sentence, click Stop
2. Click **Clear**, switch to **Balanced (480ms)** — say the same sentence again
3. Click **Clear**, switch to **Accurate (2.4s)** — say the same sentence one more time
4. Compare the three results:
   - **Fast**: text appears almost instantly but may jumble "Mixtral eight times seven B" or "mixture of experts"
   - **Balanced**: good middle ground
   - **Accurate**: noticeable 2-second delay before text appears, but more likely to get technical terms right

The "trick" is that this is a single parameter — `target_streaming_delay_ms`. Students can tune the speed/accuracy tradeoff with one number.

---

## Feature 3: Offline File Transcription

Scroll down to the **File Transcription** section below the divider. This uses the `voxtral-mini-latest` model for batch transcription of pre-recorded audio.

### Test A — Basic transcription

1. Click **Choose File** and select an audio file (use `../../voice-cloning/concept-explanation/concept-explanation.mp3` or any MP3/WAV)
2. Leave all checkboxes unchecked, leave context bias empty
3. Click **Transcribe**
4. You'll see segments with timestamps like: `[0.3s - 5.0s] Let's break this down step by step...`

### Test B — Speaker diarization

1. Upload `twospeakers.wav` (included in the project folder — two speakers saying dates)
2. Check **Speaker diarization**
3. Click **Transcribe**
4. Each segment gets a color-coded speaker label: `Speaker speaker_1`, `Speaker speaker_2`

Expected result:
```
[0.5s – 2.8s] Speaker speaker_1: 11-27-57.
[3.2s – 5.1s] Speaker speaker_2: October 24, 1970.
```

### Test C — Word timestamps

1. Upload any audio file (e.g. `twospeakers.wav` or a voice-cloning sample)
2. Check **Word timestamps**
3. Click **Transcribe**
4. Below the segments you'll see a **Word Timestamps** section with each word and its start time shown inline

Expected result:
```
[0.50s] 11-27-57.  [3.20s] October  [3.60s] 24,  [4.30s] 1970.
```

### Test D — Both together

1. Upload `twospeakers.wav`
2. Check **both** Speaker diarization and Word timestamps
3. Click **Transcribe**
4. You'll see speaker-labeled segments AND word-level timing below

Expected result:
```
[0.5s – 2.8s] Speaker speaker_1: 11-27-57.
[3.2s – 5.1s] Speaker speaker_2: October 24, 1970.

Word Timestamps
[0.50s] 11-27-57.  [3.20s] October  [3.60s] 24,  [4.30s] 1970.
```

---

## Feature 4: Context Biasing (offline)

Context biasing improves recognition of domain-specific or uncommon words. It's available in the **File Transcription** section (offline API only — not supported in realtime).

### How to test

You need an audio file where you say something with an uncommon word. Record yourself saying:

> "I live in Vrhnika, that is in Slovenia."

### Test A — WITHOUT context bias

1. Upload the recording
2. Leave the **Context bias** field empty
3. Click **Transcribe**
4. Note how "Vrhnika" is transcribed — the model will likely get it wrong (e.g. "Vrnica", "Vernika", or something else)

### Test B — WITH context bias

1. Upload the same recording again
2. Type in the **Context bias** field: `Vrhnika`
3. Click **Transcribe**
4. Compare — "Vrhnika" should now be transcribed correctly

Context bias works best with words the model struggles with: uncommon place names, foreign words, brand names, or internal jargon.

---

## CLI Scripts

Three standalone scripts for demonstrating the raw API calls without the web UI. Run from the project directory with the venv activated.

### Basic offline transcription

```bash
python offline_transcribe.py ../../voice-cloning/concept-explanation/concept-explanation.mp3
```

Expected output:
```
=== Full Transcript ===
Let's break this down step by step so you can actually really see what's happening...

=== Segments ===
[0.30s - 5.00s] Let's break this down step by step so you can actually really see what's happening.
[5.50s - 8.10s] The key idea here is simpler than it looks.
[8.70s - 12.60s] Once you isolate the core pieces, it makes a lot more sense.
[13.30s - 18.60s] At a high level, this system is just transforming input into something more useful.
```

### Speaker diarization

```bash
python offline_diarization.py ../../voice-cloning/concept-explanation/concept-explanation.mp3
```

Expected output:
```
=== Speaker-Tagged Segments ===
[0.30s - 5.00s] Speaker speaker_1: Let's break this down step by step...
[5.50s - 8.10s] Speaker speaker_1: The key idea here is simpler than it looks.
```

(Shows `speaker_1` for all segments since this is a single-speaker recording.)

### Word-level timestamps

```bash
python offline_word_timestamps.py ../../voice-cloning/concept-explanation/concept-explanation.mp3
```

Expected output:
```
=== Word Timestamps ===
  [0.300s - 0.600s] Let's
  [0.600s - 0.800s] break
  [0.800s - 1.000s] this
  [1.000s - 1.300s] down
  [1.400s - 1.700s] step
  [1.800s - 1.900s] by
  [2.000s - 2.300s] step
  ...
```
