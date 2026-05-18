# Project 4: Dyslexia Homework Helper — Usage Instructions

## Setup

```bash
cd sampleProjects/project-4-dyslexia-homework-helper

# Create and activate virtual environment
python -m venv venv
source venv/bin/activate

# Install dependencies
pip install -r requirements.txt

# Configure API key
cp .env.example .env
# Edit .env and paste your Mistral API key

# Install frontend dependencies
cd frontend
npm install
cd ..
```

## Start the app

Terminal 1 — backend:
```bash
python server.py
```

Terminal 2 — frontend:
```bash
cd frontend
npm run dev
```

Open http://localhost:5173 in your browser.

## Demo photos

Two sample homework photos are included in the `demo/` folder:

- `demo/math.png` — Math worksheet: negative numbers, fractions, word problems, unit conversions, letter patterns
- `demo/reading.png` — Reading comprehension passage

Use these for all testing below.

---

## Feature 1: Photo Upload + OCR + Vision (Math)

The core flow: upload a homework photo, the app runs OCR and Pixtral vision in parallel, then generates a dyslexia-friendly explanation.

### How to test

1. Click the upload area ("Tap to take a photo or upload your homework")
2. Select `demo/math.png`
3. Wait — the state badge shows "Reading your homework..."
4. The app runs:
   - **Mistral OCR** — extracts the text from the worksheet
   - **Pixtral Vision** — understands the layout, diagrams, math notation
   - **LLM** — generates a dyslexia-friendly explanation
5. The explanation appears in the panel below the photo
6. TTS automatically starts reading the explanation aloud
7. Watch the **sentence highlighting** — each sentence lights up as it's spoken

### What to look for

- The OCR correctly extracts the math problems (17 - (-6), fractions, word problems)
- The explanation is simple and encouraging — no jargon, short sentences
- The default mode is "Read It To Me" — a clean, read-aloud version of the content
- Sentence-by-sentence highlighting stays in sync with the audio
- The state badge cycles: Ready → Reading your homework... → Speaking... → Ready

---

## Feature 2: Three Explanation Modes

Same photo, three different ways to explain it. The mode buttons appear above the explanation after a photo is uploaded.

### Test A — Read It To Me

1. With `demo/math.png` still loaded, click **Read It To Me**
2. The app re-processes and generates a clean read-aloud version of the content
3. Listen — it should read the worksheet content clearly, without adding explanations
4. The text on screen should be a cleaned-up, well-organized version of what's on the worksheet

### Test B — Explain It

1. Click **Explain It**
2. The app generates a simplified explanation of what the worksheet is about
3. Listen — it should summarize the concepts (negative numbers, fractions, word problems) in simple language
4. Hard words should be defined, with examples if needed

### Test C — Walk Me Through It

1. Click **Walk Me Through It**
2. The app generates a step-by-step walkthrough of how to solve the problems
3. Listen — it should walk through each problem with numbered steps
4. For math: it should show HOW to solve, not just give the answer
5. For example, for "17 - (-6)" it might say: "Step 1: When you subtract a negative number, it's the same as adding..."

### What to look for

- Each mode produces a noticeably different response
- "Read It To Me" is closest to the original content
- "Explain It" is a summary with definitions
- "Walk Me Through It" is numbered steps with worked examples
- Switching modes re-processes the same image (no need to upload again)
- TTS auto-plays after each mode switch

---

## Feature 3: Voice Follow-Up Questions (Math)

After the explanation, the child can ask follow-up questions by voice — no typing needed.

### How to test

1. With `demo/math.png` loaded and explained, tap **Ask a question**
2. The button pulses red, state badge shows "Listening..."
3. Say:

> "I don't understand the one with the fractions. How do you divide six by one seventh?"

4. Tap the button again to stop (or wait for silence timeout — 2 seconds)
5. The partial transcript appears while you speak
6. After you stop, the state changes to "Thinking..." then "Speaking..."
7. The answer should explain fraction division in simple, encouraging language
8. The answer appears in the conversation history below

### Follow-up chain

9. Tap **Ask a question** again and say:

> "Can you explain it a different way? I still don't get it."

10. The helper should rephrase using a different approach — maybe a visual analogy or a simpler example
11. Check the conversation history — both questions and both answers should be visible

### What to look for

- The talk button is large and obvious — easy for a child to tap
- Partial transcript streams while speaking
- The follow-up answer is in context of the homework page (not a generic answer)
- Conversation history shows the full dialogue
- The tone stays encouraging — never makes the child feel bad for not understanding

---

## Feature 4: Reading Comprehension

The same flow works for text-based homework, not just math.

### How to test

1. Click **New Photo** (or **New Page** in the header)
2. Upload `demo/reading.png`
3. Wait for processing — OCR extracts the passage text
4. The explanation summarizes what the passage is about in simple language
5. Listen to the TTS read the explanation

### Follow-up question

6. Tap **Ask a question** and say:

> "What happened in the story? Can you tell me the main idea in really simple words?"

7. The answer should summarize the passage at the appropriate reading level

### Mode comparison

8. Try **Read It To Me** — the passage is read clearly, cleaned up from OCR
9. Try **Walk Me Through It** — breaks the passage into parts and explains each one

---

## Feature 5: Sentence Highlighting During TTS

As the TTS reads the explanation, each sentence highlights in sequence.

### How to test

1. Upload any demo photo and let the explanation generate
2. Watch the explanation panel as TTS plays
3. Each sentence gets a pink/red highlight background as it's being spoken
4. The highlight moves to the next sentence when the current one finishes

### What to look for

- Highlighting stays roughly in sync with the audio
- Only one sentence is highlighted at a time
- When playback finishes, the highlight clears

---

## Feature 6: Stop and Replay

Control the TTS playback.

### How to test

1. Upload a photo and let TTS start playing
2. While the assistant is speaking (state badge shows "Speaking..."), click **Stop**
3. Audio stops immediately, state returns to Ready
4. Click **Replay** — the full explanation plays again from the beginning
5. Sentence highlighting resets and tracks the replayed audio

---

## Feature 7: Voice Cloning (Parent Voice)

This is the emotional core of the project. A child hears their homework explained in their parent's voice.

### How to test

1. Click **Settings** (top right)
2. Under **Clone Voice**, click **Upload audio clip**
3. Select a voice sample — use one from the repo:
   `../../../../voice-cloning/genuine-excitement/genuine-excitement.mp3`
4. The file name appears next to "Clone Voice"
5. Click **Done** to close settings
6. Upload a homework photo (or click **Replay** if one is already loaded)
7. Listen — the explanation should be spoken in a voice that sounds like the reference clip

### What to look for

- The cloned voice option persists across explanations and follow-ups in the same session
- The voice sounds noticeably different from the built-in voices
- Click **Settings** → **Remove** next to the clone to go back to the built-in voice
- Uses `ref_audio` parameter (free plan) — no `voices.create()` needed

---

## Feature 8: Dyslexia-Friendly Display Settings

The display is designed for kids with dyslexia. Settings let you customize the experience.

### How to test

1. Click **Settings**
2. Toggle **Dyslexia Font** ON — text switches to OpenDyslexic font
3. Toggle it OFF — text switches to a standard sans-serif
4. Drag the **Font Size** slider — text size changes live (range: 16-36px)
5. Change **Reading Level**:
   - **Simple (ages 7-8)** — very short sentences, basic vocabulary
   - **Medium (ages 9-10)** — slightly longer sentences, more detail
   - **Detailed (ages 11-12)** — clearer but more complete explanations
6. Click **Done**
7. Upload a photo — the explanation should match the selected reading level

### What to look for

- OpenDyslexic font renders correctly (heavier bottom weighting on letters)
- Font size affects the explanation panel and the whole app
- Reading level affects the complexity of the generated explanation
- Settings persist within the session (don't reset on new photos)

---

## Feature 9: Voice Selection

Choose from Voxtral's built-in voices.

### How to test

1. Click **Settings**
2. Open the **Voice** dropdown
3. Select a different voice — try switching between a few
4. Click **Done**
5. Upload a photo or click **Replay**
6. The explanation plays in the selected voice

### Default voice

The app auto-selects a warm voice on startup: looks for "Marie - Curious", then "Oliver - Cheerful", then "Jane - Confident". If none exist, uses the first available voice.

---

## Feature 10: New Page / Reset

Start fresh without reloading the browser.

### How to test

1. Upload `demo/math.png`, get an explanation, ask a follow-up question
2. Click **New Photo** in the mode bar — clears the image, lets you pick a new file
3. Upload `demo/reading.png` — new explanation, fresh conversation
4. Click **New Page** in the header — clears everything (image, explanation, conversation, session)
5. You're back to the upload screen

### What to look for

- "New Photo" keeps the same session but replaces the image and explanation
- "New Page" fully resets the session (conversation history is cleared)
- No page reload needed for either

---

## State Machine

The app has clear state indicators in the header badge:

| State | Badge | What's happening |
|-------|-------|-----------------|
| **Ready** | Gray | Waiting for action |
| **Reading your homework...** | Purple | OCR + Vision + LLM processing the photo |
| **Listening...** | Red (pulsing) | Mic active, recording voice question |
| **Thinking...** | Purple | LLM generating follow-up answer |
| **Speaking...** | Blue | TTS audio playing |

---

## Key Differences from Projects 2 and 3

| Feature | Project 2 (Voice Assistant) | Project 3 (Voice Agent) | Project 4 (Homework Helper) |
|---------|---------------------------|------------------------|---------------------------|
| Input | Voice only | Voice only | Photo + Voice |
| New APIs | — | — | OCR + Vision |
| Voice input | Push-to-talk (hold) | Continuous listening | Toggle tap (tap to start/stop) |
| TTS style | Full response | Full response | Per-sentence with highlighting |
| Target user | General | General | Children with dyslexia |
| Voice cloning | Upload in main UI | No | Upload in Settings |
| Display | Standard chat | Standard chat | Dyslexia-friendly (font, size, contrast) |
| Explanation modes | Persona presets | Single prompt | Read / Explain / Walk Through |
