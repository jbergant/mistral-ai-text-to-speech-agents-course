# Project 5: Multi-Agent Personal Assistant — Usage Instructions

## Setup

```bash
cd sampleProjects/project-5-multi-agent-assistant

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

Watch the console — you should see all 5 agents being created:
```
Creating agents...
  Router Agent: ag_xxxx
  Research Agent: ag_xxxx
  Data Analyst Agent: ag_xxxx
  Creative Agent: ag_xxxx
  Writer Agent: ag_xxxx
Agents ready!
```

Terminal 2 — frontend:
```bash
cd frontend
npm run dev
```

Open http://localhost:5173 in your browser.

---

## Feature 1: Direct Response (Router Agent)

Simple questions get answered directly by the Router — no handoff needed.

### How to test

1. Type in the input field:

> Hey! What can you help me with?

2. The Router Agent handles this directly — no specialist needed
3. Watch the sidebar — only "Router" lights up with a green pulse
4. The response explains the team of specialists it can delegate to

### What to look for

- The sidebar shows Router as the active agent (purple highlight, green pulse dot)
- No handoff chain appears — the Router answered directly
- Simple questions don't trigger any handoffs
- The "M" logo and dark theme give it a polished, professional look

---

## Feature 2: Web Search (Research Agent)

Ask something that requires current information — the Router hands off to the Research Agent.

### How to test

1. Type:

> How much funding did European AI startups raise so far this year?

2. Watch the sidebar — Router lights up first, then Research Agent
3. The handoff chain appears in the sidebar: Router → Research
4. The response includes current data with source citations

### What to look for

- **Handoff pill**: a purple pill showing "Router → Research" appears in the response
- **Tool call pill**: shows "Research" agent using "web_search" tool
- **Source links**: the response includes **Sources:** section with clickable reference links
- **Sidebar chain**: the HANDOFF CHAIN section shows the colored dot trail: Router → Research
- The information should be current (not stale training data)

---

## Feature 3: Code Execution (Data Analyst Agent)

Ask for calculations or charts — the Data Analyst runs Python in a sandboxed environment.

### How to test

1. Type:

> Calculate compound interest on a ten thousand euro investment at seven percent annual return over twenty years. Show a line chart of how it grows year by year.

2. Watch the sidebar — Router → Data Analyst
3. The Data Analyst writes and executes Python code
4. A chart image appears inline in the conversation

### What to look for

- **Handoff pill**: Router → Data Analyst
- **Tool call pill**: Data Analyst using "code_interpreter"
- **Code block**: the Python code used to generate the chart (matplotlib)
- **Inline image**: the generated chart rendered directly in the chat
- The chart should be well-labeled with a title, axis labels, and colors

### Follow-up

5. Type:

> Now compare that with five percent and nine percent returns on the same chart

6. The Data Analyst gets the follow-up (conversation context is preserved)
7. A new chart appears with all three growth curves

---

## Feature 4: Image Generation (Creative Agent)

Ask for visual content — the Creative Agent uses FLUX to generate images.

### How to test

1. Type:

> Generate an illustration of a cozy home office with a cat sleeping on the desk next to a laptop. Warm lighting, watercolor style.

2. Watch the sidebar — Router → Creative
3. The Creative Agent formulates a detailed prompt and generates the image using FLUX
4. The generated image appears inline in the conversation

### What to look for

- **Handoff pill**: Router → Creative
- **Tool call pill**: Creative using "image_generation"
- **Inline image**: the FLUX-generated image rendered in the chat
- **Description**: the agent may describe what was generated
- Image generation may take a few seconds — watch the loading spinner with the Creative Agent badge

---

## Feature 5: Writing (Writer Agent)

Ask for text drafting, summarizing, or formatting — the Writer Agent specializes in prose.

### How to test

1. Type:

> Write a short blog intro about why voice interfaces are more accessible than text for kids with learning differences. Two paragraphs, warm and conversational tone.

2. Watch the sidebar — Router → Writer
3. The Writer Agent produces well-formatted prose

### What to look for

- **Handoff pill**: Router → Writer
- The text should be well-structured with a clear voice
- Markdown formatting renders correctly: bold text, line breaks
- The Writer specializes in prose — noticeably better than a generic model response

---

## Feature 6: Multi-Agent Chain (Complex Request)

This is the flagship demo. A single request triggers multiple agents in sequence.

### How to test

1. Click **+ New Chat** to start fresh
2. Type:

> Research the average salary for AI engineers in the top five European tech hubs. Create a bar chart comparing them, and write a short summary of the trends.

3. Watch the sidebar carefully — multiple agents activate in sequence:
   - Router analyzes the request and plans the delegation
   - Research Agent searches for salary data
   - Data Analyst creates the comparison chart
   - Writer produces the summary
4. The handoff chain in the sidebar shows the full delegation path

### What to look for

- **Multiple handoff pills**: Router → Research → Data Analyst → Writer (or similar chain)
- **Multiple tool calls**: web_search, then code_interpreter
- **Combined output**: research findings, a generated chart, AND a written summary in one response
- The sidebar HANDOFF CHAIN shows 3+ agents in the chain
- This demonstrates the core Agents API value: complex multi-step requests routed automatically

---

## Feature 7: Conversation Context (Follow-Up Questions)

The conversation persists across turns — follow-ups reference previous context.

### How to test

1. With the salary chart from Feature 6 still visible, type:

> Which of those cities has the best salary adjusted for cost of living?

2. The system knows which cities you're talking about (from the previous turn)
3. The Data Analyst runs the calculation using the previous data

### Follow-up chain

4. Type:

> Summarize everything we found into a short report I could send to someone

5. The Writer Agent produces a formatted summary of everything discussed

### What to look for

- Follow-ups reference previous context without re-stating it
- `conversation_id` is maintained across turns (the backend updates it on each `.append()`)
- Different agents can be called in different turns of the same conversation
- The conversation history in the chat shows the full dialogue

---

## Feature 8: Reset / New Chat

Clear the conversation and start fresh.

### How to test

1. Click **+ New Chat** in the header
2. The chat clears, conversation history is gone
3. The sidebar handoff chain resets
4. The welcome screen with suggestion cards reappears
5. Start a new conversation — it gets a fresh session and conversation

### What to look for

- The reset calls `/api/reset` which clears the server-side session
- A new `conversation_id` is created on the next message
- The welcome screen shows 4 suggestion cards (one per specialist agent)
- Clicking a suggestion card fills the input field

---

## Feature 9: Agent Activity Sidebar

The sidebar provides real-time visibility into which agent is working.

### How to test

1. Send any message that triggers a handoff
2. Watch the left sidebar as the request processes:
   - The active agent gets a purple-highlighted row with a green pulse dot
   - The HANDOFF CHAIN section builds up as agents are called
   - Each agent in the chain has a colored dot matching its identity

### Agent color coding

| Agent | Color | Icon |
|-------|-------|------|
| **Router** | Purple | Crosshair |
| **Research** | Blue | Globe |
| **Data Analyst** | Green | Bar chart |
| **Creative** | Amber | Palette |
| **Writer** | Pink | Pen |

---

## Feature 10: Suggestion Cards

The welcome screen offers quick-start suggestions, one for each specialist. These are generic starter prompts built into the app — the demo sentences in Features 1–7 above are more purposeful and course-connected.

### How to test

1. On the welcome screen (or after clicking + New Chat), see the 4 suggestion cards:
   - "What are the latest trends in AI?" (Research — blue globe)
   - "Create a bar chart of the top 5 programming languages" (Data Analyst — green chart)
   - "Generate an image of a futuristic city at sunset" (Creative — amber palette)
   - "Write a professional email declining a meeting" (Writer — pink pen)
2. Click any card — it fills the input field
3. Press Enter to send — the appropriate specialist agent handles it

---

## Architecture Overview

### How it works

1. **Startup**: Server creates 5 agents via `client.beta.agents.create()` — 4 specialists + 1 router with `handoffs=` pointing to all specialist IDs
2. **User message**: Frontend POSTs to `/api/chat`, backend starts/appends a conversation via `client.beta.conversations.start()` / `.append()`
3. **Routing**: Mistral's Agents API handles handoff orchestration server-side — the router decides which specialist to delegate to based on the agent descriptions
4. **Response parsing**: `parse_outputs()` iterates `response.outputs` entries: `agent.handoff`, `tool.execution`, `message.output` (with text chunks, tool references, and file downloads)
5. **Streaming**: Events are sent to the frontend via SSE (`text/event-stream`)
6. **Cleanup**: On server shutdown, all agents are deleted via `client.beta.agents.delete()`

### Key API pattern

```
conversations.start() → conversation_id
conversations.append(conversation_id, ...) → NEW conversation_id (must update!)
```

---

## Key Differences from Projects 1–4

| Feature | Projects 1–4 | Project 5 (Multi-Agent) |
|---------|-------------|------------------------|
| API | Chat, STT, TTS, OCR, Vision | **Agents API** (beta) |
| Models | mistral-small-latest | **mistral-medium-latest** |
| Orchestration | Manual (single model) | **Automatic handoffs** between agents |
| Tools | Custom function calling | **Built-in connectors** (web search, code interpreter, image gen) |
| Conversation | Manual message history | **Managed conversations** (start/append) |
| Output format | Simple text/audio | **Structured events** (handoffs, tool calls, files, references) |
| Frontend | Feature-specific UI | **Chat + agent activity sidebar** |
