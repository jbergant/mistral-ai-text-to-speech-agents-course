# Project 2: Voice Assistant — Usage Instructions

## Setup

```bash
cd sampleProjects/project-2-voice-assistant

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

## Feature 1: Basic Voice Conversation (STT → LLM → TTS)

The core flow: hold the mic button, speak, release, review the transcript, send it, hear the answer.

### How to test

1. Make sure **General Helper** is selected in the Persona dropdown
2. Hold the mic button (or hold Space when the text input isn't focused)
3. Say:

> "How does Mistral's mixture of experts architecture work? Why is it more efficient than a regular transformer?"

4. Release the button — the transcript appears in the text input field
5. Review the transcript (you can edit it if the STT got something wrong)
6. Click **Send** (or press Enter)
7. Watch the state badge cycle: Listening → Thinking → Speaking
8. The assistant's text answer appears in the chat, then you hear it spoken aloud

### What to look for

- Partial text should stream into the input field while you're still holding the mic
- The final transcript replaces the partials when you release
- The text answer appears before the audio starts playing
- The state badge reflects what's happening at each step

---

## Feature 2: Persona Presets

Three prompt presets change how the assistant responds. Ask the **same question** across all three to see how the answer changes.

### Test A — Technical Tutor

1. Click **Clear Chat**
2. Select **Technical Tutor** from the Persona dropdown
3. Hold mic and say:

> "What's the difference between a voice assistant and an interactive voice agent?"

4. Send — the answer should be educational, with analogies, breaking it down step by step like a patient teacher

### Test B — General Helper

1. Click **Clear Chat**
2. Select **General Helper**
3. Hold mic and say the same thing:

> "What's the difference between a voice assistant and an interactive voice agent?"

4. Send — the answer should be shorter, friendlier, plain language — no teaching analogies

### Test C — Course Q&A

1. Click **Clear Chat**
2. Select **Course Q&A**
3. Hold mic and say the same thing:

> "What's the difference between a voice assistant and an interactive voice agent?"

4. Send — the answer should reference this course specifically — Projects 2 and 3, Voxtral, Mistral — and be encouraging

Compare the three — same question, three different styles of answer. There's also a **Sarcastic Dev** preset — we'll try that one in Voice Selection where we pair it with a sarcastic voice.

---

## Feature 3: Voice Selection + Sarcastic Dev

The Voice dropdown lists all available Voxtral TTS voices. The default is **Jane - Confident**. Here we combine a different persona with a matching voice to show how they work together.

### How to test

1. Click **Clear Chat**
2. Select **Sarcastic Dev** persona AND switch the voice to **Jane - Sarcasm**
3. Hold mic and say:

> "Do I really need to understand how the API works, or can I just copy and paste code from the internet?"

4. Send and listen — sarcastic persona plus sarcastic voice is the full experience
5. Now switch the voice to **Oliver - Cheerful** but keep **Sarcastic Dev** persona
6. Ask the same thing — same sarcastic text, but now it sounds cheerful and friendly
7. Compare — the persona controls what it says, the voice controls how it sounds. Together they define the entire personality.

The voice selection is sent with each turn, so you can switch voices mid-conversation.

---

## Feature 4: Voice Cloning (ref_audio)

Zero-shot voice cloning from a short audio sample. Uses `ref_audio` (free plan), not `voices.create()` (paid only).

### How to test

1. Click **Clone Voice**
2. Select one of the voice cloning samples from the repo:
   `../../voice-cloning/concept-explanation/concept-explanation.mp3`
3. The cloned voice appears in the Voice dropdown as "concept-explanation.mp3 (cloned)"
4. Select it
5. Hold mic and say:

> "Now you sound like me. Tell me something interesting about voice cloning technology."

6. Send — the response should be spoken in a voice that sounds like the reference audio

### What to look for

- The cloned voice option appears in the dropdown immediately after upload
- The TTS output sounds noticeably different from the built-in voices
- The voice captures some characteristics of the reference audio (tone, cadence)
- This works on the free plan — no paid voice creation needed

---

## Feature 5: Conversation History

The assistant remembers the conversation within the session.

### How to test

1. Hold mic and say:

> "I'm Jana, I'm building a Mistral AI course, and my favorite project is the dyslexia homework helper because it actually helps my kid."

2. Send and wait for the response
3. Hold mic and say:

> "What's my favorite project and why do I like it?"

4. Send — the assistant should remember your name, the course, the dyslexia project, and the reason

### Clearing history

1. Click **Clear Chat**
2. Hold mic and ask:

> "What project am I working on?"

3. Send — the assistant should NOT know anymore (history was cleared)

---

## Feature 6: Text Input (type instead of speak)

You can also type messages directly without using the microphone.

### How to test

1. Click in the text input field
2. Type:

> How does the relay pattern work in a real-time voice app? Why can't the browser talk directly to Voxtral?

3. Press Enter or click **Send**
4. The assistant responds with text and voice, same as with voice input

This is useful for testing the LLM + TTS pipeline without needing a microphone.

---

## Feature 7: Stop Speaking

Cancel the assistant's voice mid-playback.

### How to test

1. Ask a question that will generate a long answer:

> "Walk me through every step of building a voice assistant from scratch. Start from the microphone, go through speech to text, then the language model, then text to speech, and explain what happens at each stage."

2. While the assistant is speaking (state badge shows "Speaking"), click **Stop Speaking**
3. The audio stops immediately and the state returns to Idle

---

## Feature 8: Keyboard Shortcut (Space to Talk)

Hold Space to talk, like a walkie-talkie.

### How to test

1. Make sure the text input field is NOT focused (click somewhere else on the page)
2. Hold **Space** — the mic activates (state badge shows "Listening")
3. Say:

> "Can I use Voxtral for live captioning in multiple languages?"

4. Release Space — transcript appears in the input field
5. Press **Enter** to send

Note: Space only works as push-to-talk when the text input is not focused. When the input is focused, Space types a space character as expected.

---

## State Machine

The app has a clear state machine visible in the state badge:

| State | What's happening |
|-------|-----------------|
| **Idle** | Ready for input |
| **Listening** | Mic is active, audio streaming to Voxtral STT |
| **Thinking** | LLM is generating a response |
| **Speaking** | TTS audio is playing |
| **Error** | Something went wrong (check chat for details) |

Each state is visually distinct. The Talk button highlights during Listening. The Stop Speaking button only appears during Speaking.
