# Project 3: Interactive Voice Agent — Usage Instructions

## Setup

```bash
cd sampleProjects/project-3-interactive-voice-agent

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

---

## Feature 1: Continuous Listening + Turn Detection

The big difference from Project 2: no push-to-talk. You start a session and just talk. The agent detects when you stop speaking (1.5 seconds of silence) and responds automatically.

### How to test

1. Click **Start Session** — the state badge turns green (LISTENING)
2. Say naturally (don't rush — let the agent detect your pause):

> "How does Mistral's mixture of experts architecture actually work? Like, why is it more efficient than a regular dense transformer?"

3. Stop talking — after about 1.5 seconds of silence, the agent detects the end of your turn
4. Watch the state cycle: LISTENING → PROCESSING → SPEAKING → back to LISTENING
5. The transcript appears in the conversation, then the agent speaks the answer
6. When the agent finishes speaking, it goes right back to listening — you can ask another question immediately

### What to look for

- Partial transcript appears in real time as you speak (green dashed box)
- The silence detection triggers without you pressing anything
- After the agent finishes speaking, it returns to LISTENING automatically
- The state badge reflects every transition

---

## Feature 2: Barge-In (Interruption)

This is the feature that makes it feel like a real conversation. If the agent is talking and you start speaking, it stops immediately and listens to you instead.

### How to test

1. Make sure a session is active (click Start Session if needed)
2. Ask something that will generate a long answer:

> "Walk me through every step of how a voice agent pipeline works. Start from the microphone, go through speech to text, then the language model, then text to speech, and explain what happens at each stage."

3. While the agent is speaking (state badge shows SPEAKING), **start talking** — say anything:

> "Actually, stop. I have a different question."

4. The agent's audio should stop immediately
5. The state switches to LISTENING and picks up your new speech
6. Check the debug panel — you should see a `barge_in.detected` event

### What to look for

- The agent stops speaking within a fraction of a second when you interrupt
- Your new speech is captured and becomes the next turn
- The conversation stays coherent — the interrupted response stays in the transcript
- The debug panel logs the interruption event

---

## Feature 3: Function Calling

The agent has three tools it can use during conversation: current time, weather (simulated), and dice rolling. When you ask something that matches a tool, the agent calls it and incorporates the result into its spoken answer.

### Test A — Get the time

1. Say:

> "What time is it right now in Ljubljana?"

2. Watch the conversation — you should see:
   - A tool call message: `Calling get_current_time({"timezone": "Europe/Ljubljana"})`
   - A tool result message with the actual time
   - The agent's spoken answer incorporating the time

### Test B — Get the weather

1. Say:

> "What's the weather like in Paris right now?"

2. Watch for the tool call and result (weather is simulated — random temperature and conditions)
3. The agent speaks the weather naturally, like it looked it up for you

### Test C — Roll dice

1. Say:

> "Roll two six-sided dice for me."

2. Watch for:
   - Tool call: `Calling roll_dice({"sides": 6, "count": 2})`
   - Tool result with the actual rolls and total
   - The agent announces the result

### Test D — Natural tool use in conversation

1. Ask something that doesn't match any tool:

> "What makes Voxtral different from other speech models?"

2. The agent should answer from its knowledge — no tool calls
3. Then ask:

> "Oh by the way, what time is it in New York?"

4. Now the agent uses the time tool — showing that it picks tools contextually, not randomly

### What to look for

- Tool calls and results appear as separate messages in the conversation (purple monospace text)
- The agent's spoken response incorporates the tool result naturally
- The agent only calls tools when the question actually matches a tool
- The debug panel shows `tool.call` and `tool.result` events

---

## Feature 4: Multi-Turn Conversation

The agent keeps conversation history within the session, so it remembers what you've talked about.

### How to test

1. Say:

> "I'm Jana, I'm building a course about Mistral AI, and the project I'm most excited about is the dyslexia homework helper because it actually helps my kid with reading."

2. Wait for the response
3. Say:

> "Which project am I most excited about and why?"

4. The agent should remember — the dyslexia homework helper, because it helps your kid

### Clearing history

1. Click **Reset** — conversation clears, events clear
2. Say:

> "What project am I working on?"

3. The agent should NOT know anymore — the conversation was reset

---

## Feature 5: Voice Selection

Choose from Voxtral's built-in voices before starting a session.

### How to test

1. Make sure you're in **idle** state (click Stop Session if needed)
2. Pick a voice from the **Voice** dropdown — try "Oliver - Cheerful"
3. Click **Start Session**
4. Say:

> "Tell me one interesting thing about how voice cloning works with Voxtral."

5. Listen to the response in the selected voice
6. Stop the session, switch to a different voice — try "Jane - Sarcasm"
7. Start a new session and ask the same question
8. Compare how the same content sounds in different voices

### What to look for

- The voice dropdown is only enabled when the session is idle
- Different voices have noticeably different character and tone
- The voice selection is sent to the server when the session starts

---

## Feature 6: Debug Panel

The debug panel shows every state machine event in real time. This is how you diagnose timing issues, barge-in behavior, and turn detection.

### How to test

1. Click **Show Debug** if the panel isn't visible
2. Start a session and have a short conversation
3. Watch the events stream in the debug panel:
   - `state.idle_to_listening` — session started
   - `stt.connecting` — opening Voxtral STT connection
   - `turn.silence_timeout` — silence detected, turn complete
   - `stt.done` — final transcript ready
   - `state.listening_to_processing` — generating response
   - `llm.done` — LLM finished
   - `state.processing_to_speaking` — starting TTS
   - `tts.sent` — audio sent to browser
   - `tts.finished` — playback completed
   - `state.speaking_to_listening` — ready for next turn

4. Try a barge-in and watch for `barge_in.detected` in the events

### What to look for

- Every state transition is logged with a timestamp
- Events appear in real time as they happen
- The event names match the state machine described in the SPEC
- Click **Hide Debug** to toggle the panel off for a cleaner view

---

## Feature 7: Session Controls

Three controls manage the session lifecycle.

### How to test

1. **Start Session** — begins continuous listening, mic activates, state goes to LISTENING
2. **Stop Session** — stops listening, stops any audio playback, returns to IDLE. Conversation history is preserved.
3. **Reset** — stops the session AND clears all conversation history and debug events

Test the difference:
1. Start a session, say something, get a response
2. Click **Stop Session** — conversation stays visible
3. Click **Start Session** again — you can continue the conversation
4. Click **Reset** — everything clears, fresh start

---

## State Machine

The app has a visible state machine in the state badge:

| State | Badge Color | What's happening |
|-------|------------|-----------------|
| **idle** | Gray | No active session, waiting for Start |
| **listening** | Green | Mic active, streaming audio to Voxtral STT |
| **processing** | Yellow | LLM generating response (possibly with tool calls) |
| **speaking** | Blue | TTS audio playing — can be interrupted by speaking |
| **error** | Red | Something went wrong |

Each transition is logged in the debug panel. The state machine prevents conflicting operations — you can't generate a response while the agent is speaking, for example.

---

## Key Differences from Project 2

| Feature | Project 2 (Voice Assistant) | Project 3 (Interactive Agent) |
|---------|---------------------------|------------------------------|
| Input mode | Push-to-talk (hold mic button) | Continuous listening |
| Turn detection | Manual (release button) | Automatic (silence timeout) |
| Interruption | Stop Speaking button | Barge-in (just start talking) |
| Function calling | No | Yes (time, weather, dice) |
| Frontend | Vanilla HTML/CSS/JS | React (Vite) |
| Persona presets | Yes (4 presets) | No (single system prompt) |
| Voice cloning | Yes (ref_audio upload) | No |
| Debug panel | No | Yes (state machine events) |
