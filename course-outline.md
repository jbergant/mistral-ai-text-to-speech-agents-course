# Build with Mistral AI: Voice, Vision, and Intelligent Agents

## Course positioning
A hands-on, project-driven course that covers Mistral AI's most exciting and differentiated capabilities. Every module produces a working application. No toy demos, no boring RAG tutorials — real apps that showcase what makes Mistral unique.

## Teaching approach: Spec-driven, not type-along
Students don't write code line by line. They learn to think like architects:
1. **Understand the architecture** — how the pieces connect, why each piece exists
2. **Use specifications** — each project includes a student-facing spec that students feed to AI coding tools (Claude Code, Cursor, Codex) to generate the project
3. **Understand the Mistral code** — videos deep-dive into only the Mistral-specific parts: API calls, model config, voice cloning, agent handoffs

This approach is more future-proof, more practical, and teaches the skill that actually matters: knowing what to build and why, not how to type boilerplate.

### Practice ladder: deep-dive → lab → assignment

Each module layers three kinds of practice on top of the videos:

- **Deep-dive video** teaches the Mistral-specific code (the part that matters)
- **In-course Lab** (Udemy "Lecture with Lab" — Jupyter / Python CLI workspace) right after the deep-dive — 5–10 min of hands-on practice on that one capability, with starter code and reference code per task. ~14 labs across the course.
- **Assignment** (Udemy curriculum item) once per project — the student feeds the spec to their own AI coding tool, builds the project, submits a screenshot + reflection. The "Building It with AI" video (V15/V21/V27/V34/V41) is the assignment's solution video. 5 assignments total — one per project.

Labs are workspace-bound: Udemy's lab environments are Python 3.13 CLI / JupyterLab 4 / Linux / SQL / Java only. **No browser, no microphone, no realtime/WebSocket, no Node**, so labs only cover the capabilities that fit a server-side Python sandbox: chat completions, offline STT, TTS file output, OCR, vision, agents/MCP. Realtime + browser + voice UI live in the project work, exercised by the assignment.

## Target audience
- Developers with basic Python/JavaScript experience who want to build with Mistral AI
- Builders who have used OpenAI or other LLM APIs and want to explore Mistral's unique features
- Anyone interested in voice AI, accessibility tech, or multi-agent systems
- People who use AI coding tools and want to learn what's possible with Mistral

## What makes this course different
- **Spec-driven**: students learn to architect and specify projects, then build with AI coding tools — not line-by-line typing
- **Voice-first**: 3 projects use Voxtral STT and TTS, including voice cloning
- **Accessibility angle**: a real dyslexia homework helper that parents can use with their kids
- **Multi-agent orchestration**: not just "chat with a PDF" — actual agent handoffs and tool use
- **Full Mistral stack**: OCR, vision, configurable reasoning, Agents API, MCP — not just chat completions
- **Progressive complexity**: each project builds on skills from the previous one

---

## Module 1: Getting Started with Mistral AI
**Type**: Lecture + code-along (no standalone project)
**Duration**: ~45 min

### Topics
- Mistral AI overview: models, pricing, what sets them apart (open weights, MoE architecture, European sovereignty)
- **Plans and pricing**: Experiment (free) vs Scale (paid) — what works on each plan
  - Free plan: all API endpoints, built-in TTS voices, inline voice cloning (`ref_audio`), rate limited
  - Free plan rate limits: ~1 req/sec, ~2 req/min per model, 500K tokens/min, 1B tokens/month
  - Paid plan: higher rate limits (120+ req/min), persistent custom voices (`voices.create`), data not used for training
  - Paid tiers auto-upgrade at $20, $100, $500, $2000 cumulative spend
  - Tip: if you hit rate limits during exercises, just wait a few seconds and retry
  - Note: everything in this course works on the free plan
- Account setup and API key
- First API calls with the Mistral Python SDK
- Model selection guide: when to use Small 4 vs. Large 3 vs. specialized models
- **Configurable reasoning**: demo the `reasoning_effort` parameter — same model, same prompt, different thinking depth
- Function calling basics: define tools, let the model call them
- Streaming responses

### Key takeaway
Students leave with a working dev environment and an understanding of Mistral's model lineup and unique features like configurable reasoning.

### Hands-on practice
**Labs** (one per video, all Jupyter or Python CLI):
- After V06 — *Your first chat completion* (follow-along, Python CLI)
- After V07 — *Same prompt, three models* (guided challenge, Jupyter — Small 4 vs Medium 3.5 vs Large 3)
- After V08 — *Run low/medium/high `reasoning_effort`* (follow-along, Jupyter)
- After V09 — *Print tokens as they arrive* (follow-along, Python CLI — measure TTFT)
- After V10 — *Define two tools, complete the loop* (guided challenge, Jupyter)
- After V11 — *Describe an image and extract text* (follow-along, Jupyter)
- After V12 — *Built-in voice + `ref_audio` clone* (guided challenge, Jupyter)

**No assignment** — Module 1 is the API tour, not a project module.

---

## Module 2: Real-Time Speech Recognition with Voxtral
**Project 1**: Live Subtitling App
**Duration**: ~1.5 hours

### What students build
A web app that captures microphone audio, streams it to Voxtral Realtime, and renders rolling live subtitles with partial and final transcript updates.

### Key concepts taught
- Voxtral Realtime API and WebSocket protocol
- WebSocket relay architecture (browser → Python backend → Voxtral) — the pattern behind every real-time voice app
- Streaming ASR: partial vs. final transcripts
- Audio format requirements (PCM16, 16kHz, mono)
- Context biasing for domain-specific vocabulary (names, jargon, technical terms)
- Offline STT: word-level timestamps and speaker diarization
- Realtime vs. offline model comparison — when to use which
- Writing specs for AI coding tools — first full project spec experience

### How students build it
Students receive a project spec and feed it to their AI coding tool. Videos deep-dive into the Voxtral-specific code: the realtime connection, audio format, transcript events, and the relay pattern.

### Why this project
It's the simplest entry point to Voxtral — one direction (speech → text), visually satisfying, and immediately useful. Students see live captions appear as they speak.

### Mistral features used
- Voxtral Realtime STT
- Voxtral Offline STT (diarization, word-level timestamps)

### Hands-on practice
**Labs:**
- After V18 — *Transcribe and diarize a 60-second clip* (follow-along, Jupyter — workspace-friendly offline equivalent; V16 realtime is browser-side and can't run in a Udemy workspace)

**Assignment:** *Build the Live Subtitling app with your AI coding tool* — solution video is V15 (Building It with AI). Students feed the spec to Claude Code / Cursor, run the app locally, submit a screenshot of subtitles appearing live + answer 4 reflection + verification questions.

---

## Module 3: Voice Assistants with Voxtral TTS
**Project 2**: Voice Assistant with Voice Cloning
**Duration**: ~2 hours

### What students build
A turn-based voice assistant: speak a question, see the transcript, hear a natural-sounding answer spoken back — optionally in a cloned voice from just 3 seconds of reference audio.

### Key concepts taught
- Voxtral TTS API: voices, languages, voice cloning
- Zero-shot voice cloning via `ref_audio` (works on free plan, no persistent voice needed)
- Free vs paid cloning: `ref_audio` (inline, free) vs `voices.create()` (persistent, paid plan)
- Turn-based voice interaction design (state machine: idle → listening → thinking → speaking)
- The STT → LLM → TTS pipeline — three Mistral API calls chained together
- Prompt engineering for voice-friendly responses (short, clear, speakable)
- Cross-lingual synthesis (ask in English, hear the answer in French)

### How students build it
Students receive a project spec and feed it to their AI coding tool. Videos deep-dive into the three-stage Mistral pipeline (STT → LLM → TTS), voice cloning with ref_audio, and voice selection.

### Why this project
This is where voice cloning lands — the "wow" moment of the course. Students clone their own voice and hear the assistant respond in it.

### Mistral features used
- Voxtral Realtime STT
- Voxtral TTS (voice cloning, multilingual)
- Mistral Small 4 (LLM)

### Hands-on practice
**Labs:**
- After V22 — *Three-call STT→LLM→TTS pipeline against a provided WAV* (guided challenge, Jupyter — pure API, no realtime)
- After V23 — *Clone with `ref_audio`, output 3 MP3s* (follow-along, Jupyter — A/B vs built-in voice)

**Assignment:** *Build the Voice Assistant (with cloned voice) with your AI coding tool* — solution video is V21. Students submit a screenshot of the assistant replying in their own cloned voice + reflection + verification questions.

---

## Module 4: Advanced Voice — Interactive Agents
**Project 3**: Interactive Voice Agent with Barge-In
**Duration**: ~1.5 hours (4 videos + lab + assignment)

### What students build
A full-duplex conversational agent that listens continuously, manages turns dynamically, speaks back, and handles interruption — the user can cut off the agent mid-sentence and it pivots cleanly.

### Key concepts taught
- Continuous listening vs. push-to-talk
- Turn detection with silence timeout and VAD heuristics
- Barge-in / interruption handling — the hardest voice pattern
- Event-driven state machines for voice applications
- Function calling from voice (voice command → tool execution → spoken result)
- Emotion steering with Voxtral TTS
- Dual-delay STT optimization (fast preview + accurate replacement)

### How students build it
Students receive a project spec (which specifies React/Vite — the AI coding tool handles framework setup). Videos deep-dive into continuous listening, barge-in detection, and combining function calling with real-time voice.

### Why this project
This is the technically hardest voice project and teaches real-world patterns for building production voice agents. Barge-in is the feature that makes it feel like a conversation instead of a form.

### Mistral features used
- Voxtral Realtime STT
- Voxtral TTS (emotion steering)
- Mistral Small 4 (LLM + function calling)

### Hands-on practice
**Labs:**
- After V28 — *Function-calling tool-use loop with transcribed input* (guided challenge, Jupyter — pre-supplied transcripts in place of mic capture; the realtime+barge-in parts of V25/V28 stay in the assignment, since the workspace can't run a browser audio loop)

**Assignment:** *Build the Interactive Voice Agent with your AI coding tool* — solution video is V27. Students submit a screenshot showing a barge-in moment + verification questions on the VAD config and the function-calling-from-voice glue code.

---

## Module 5: Vision, OCR, and Accessibility
**Project 4**: Dyslexia Homework Helper
**Duration**: ~1.5 hours (4 videos + labs + assignment)

### What students build
A voice-first homework helper for kids with dyslexia. Take a photo of a worksheet → OCR + vision extracts content → LLM explains it simply → TTS reads it aloud in a familiar voice. Follow-up questions via voice, no typing required.

### Key concepts taught
- Mistral OCR API for document text extraction
- Pixtral / Mistral Small 4 vision for image understanding (diagrams, math, charts)
- Combining OCR + vision for richer document understanding
- Adaptive reasoning effort: high for math problems, low for read-aloud
- Dyslexia-friendly UX design (fonts, chunking, highlighting)
- Building a complete multimodal pipeline: camera → OCR → vision → LLM → TTS
- Voice cloning for accessibility (parent/teacher voice)

### How students build it
Students receive a project spec and feed it to their AI coding tool. This is the most complex spec — the video shows how AI handles a 5-capability app. Deep-dives cover OCR + vision merging, adaptive reasoning_effort routing, and parent voice cloning.

### Why this project
This is the heart of the course. It uses 5 Mistral capabilities in one app, it has a genuine human purpose, and it's something students can actually use with their families. It's also the most differentiated project — no other AI course builds this.

### Mistral features used
- Mistral OCR
- Pixtral / Mistral Small 4 (vision)
- Mistral Small 4 (LLM with configurable reasoning)
- Voxtral Realtime STT
- Voxtral TTS (voice cloning)

### Hands-on practice
**Labs:**
- After V35 — *Extract text + describe a worksheet* (follow-along, Jupyter — OCR + Vision merge)
- After V35 — *Route a prompt by `reasoning_effort`* (guided challenge, Jupyter — read content, decide effort, run two ways, compare)

**Assignment:** *Build the Dyslexia Homework Helper with your AI coding tool* — solution video is V34. Students submit a screenshot of the helper reading a worksheet + verification questions on the OCR/Vision merge and the reasoning-effort routing.

---

## Module 6: Multi-Agent Systems — The Capstone
**Project 5**: Multi-Agent Personal Assistant
**Duration**: ~1.5 hours (4 videos + labs + assignment)

### What students build
A multi-agent assistant where specialized agents (researcher, data analyst, writer, creative) collaborate through handoffs to handle complex requests. Connected to external tools via MCP.

### Key concepts taught
- Mistral Agents API: defining agents, configuring tools, setting handoff rules
- Agent handoffs: routing, delegation, and synthesis
- Built-in connectors: web search, code execution (sandboxed Python), image generation (FLUX)
- MCP (Model Context Protocol): connecting external tools and APIs
- Persistent conversation state and context management
- Streaming multi-agent responses
- Designing agent specialization (what makes a good agent boundary)

### How students build it
Students receive the capstone spec and feed it to their AI coding tool. Videos deep-dive into agent definitions, handoff rules, routing logic, and MCP tool integration — the orchestration layer that makes multi-agent systems work.

### Why this project
This is the capstone that shows Mistral's full platform, not just individual models. Multi-agent orchestration with real tool use is where the industry is heading, and Mistral's Agents API makes it accessible. It's also the project most likely to inspire students' own applications.

### Mistral features used
- Mistral Agents API
- Mistral Small 4 + Large 3 (multiple models for different agents)
- Built-in connectors (web search, code execution, image generation)
- MCP tool integration
- Configurable reasoning effort

### Hands-on practice
**Labs:**
- After V42 — *Two agents with a router — trigger a visible handoff* (follow-along, Jupyter)
- After V42 — *Web search connector + add one MCP tool* (guided challenge, Jupyter)

**Assignment:** *Build the Multi-Agent Personal Assistant with your AI coding tool* — solution video is V41. Students submit a screenshot of a handoff chain + verification questions on the agent definitions and handoff rules.

---

## Module 7: Production, Compliance, and What's Next
**Type**: Lecture (no project)
**Duration**: ~45 min

### Part 1: EU Data Sovereignty and Compliance
- Why Mistral's European origin matters: data residency, legal jurisdiction
- GDPR considerations when building AI apps (data processing, user consent, right to deletion)
- EU AI Act overview: risk categories and what they mean for your app
- Practical compliance checklist: what to do before shipping an AI product in the EU
- Mistral vs. US providers: where data lives, who can access it, what the contracts say
- Open-weight advantage for compliance: audit the model, host it yourself, full control

### Part 2: Cost and Deployment
- **Mistral plans deep dive**: Experiment (free) vs Scale (paid)
  - Free: all endpoints, 30 built-in TTS voices, inline cloning (`ref_audio`), rate limited, data may train models
  - Paid: higher rate limits, persistent custom voices (`voices.create`), data not used for training
  - Per-feature pricing: chat ($0.10-$2/M tokens), STT ($0.006/min), TTS ($0.016/1K chars)
- Real cost breakdown: what each project in this course would cost at 1K / 10K / 100K users
- Cost optimization: model selection (Small 4 vs Large 3), batching, caching, reasoning_effort routing
- Deployment options: Mistral API (La Plateforme), self-hosting on GPU servers, edge deployment with Ministral
- **Rate limits in detail**: free plan (~1 RPS, ~2 RPM per model) vs paid tiers (auto-upgrade at $20/$100/$500/$2000)
- API key management, rate limits, and monitoring in production
- Where Mistral is heading: Forge, Leanstral, edge deployment

### Part 3: Wrap-Up
- Recap: what we built and the Mistral features we used
- Student project ideas and next steps

---

## Course summary

| Module | Project | Key Mistral Features | Complexity |
|--------|---------|---------------------|------------|
| 1. Getting Started | (code-along) | API, models, reasoning effort, function calling | Intro |
| 2. Speech Recognition | Live Subtitling | Voxtral STT (realtime + offline), context biasing, diarization | Beginner |
| 3. Voice Assistants | Voice Assistant + Cloning | Voxtral STT + TTS, voice cloning | Intermediate |
| 4. Advanced Voice | Interactive Voice Agent | STT + TTS + function calling, barge-in, dual-delay | Advanced |
| 5. Vision & Accessibility | Dyslexia Homework Helper | OCR + Vision + LLM + STT + TTS | Advanced |
| 6. Multi-Agent Capstone | Multi-Agent Assistant | Agents API, MCP, connectors | Advanced |
| 7. Production & Compliance | (lecture) | EU sovereignty, GDPR, EU AI Act, cost, deployment | Outro |

**Total projects**: 5
**Total labs**: ~14 in-course labs (Jupyter / Python CLI), 5–10 min each
**Total assignments**: 5 (one per project) — students build the project from the spec with their AI coding tool
**Estimated total course duration**: ~5 hours (~41 videos) + optional ~2 hours of lab practice + ~7 hours of assignments
**Teaching approach**: Spec-driven — students use AI coding tools to build from specs, videos deep-dive into Mistral-specific code only, labs reinforce single capabilities, assignments apply everything to a project
**Mistral features covered**: Voxtral STT, Voxtral TTS (voice cloning, multilingual, emotion), OCR, Vision/Pixtral, LLM (Small 4, Large 3), configurable reasoning, function calling, Agents API, MCP, built-in connectors (web search, code execution, image generation)
**Student deliverables per project**: Student-facing spec (for AI coding tools) + understanding of Mistral-specific code + a built app submitted as the assignment

## Progression logic

```
Module 1: API basics + reasoning
    ↓
Module 2: Add STT (one-way audio)
    ↓
Module 3: Add TTS + voice cloning (two-way audio)
    ↓
Module 4: Add real-time interaction + function calling (full voice agent)
    ↓
Module 5: Add vision + OCR (multimodal, combines everything)
    ↓
Module 6: Add agents + tools + MCP (platform-level orchestration)
```

Each module introduces 1-2 new Mistral capabilities while building on everything before it. No module exists in isolation. By the end, students have used virtually every major Mistral feature.
