# Project Spec 5: Multi-Agent Personal Assistant

## Goal
Build a multi-agent personal assistant using the Mistral Agents API where specialized agents collaborate to handle complex requests. The system demonstrates agent handoffs, built-in connectors (code execution, web search, image generation), MCP tool integration, and persistent conversation state. This is the capstone project of the course and ties together concepts from all previous modules.

## Product outcome
The finished app should let a user ask complex, multi-step questions and watch as the system routes work to the right specialist agent. For example: "Research the latest electric vehicle sales data, create a chart, and summarize the trends" should trigger a web search agent to find data, a code execution agent to build the chart, and a writing agent to produce the summary — all coordinated automatically through agent handoffs.

## Primary user story
As a user, I can ask complex questions that require multiple skills (research, computation, visualization, writing) and the system intelligently delegates to the right agents, showing me the work as it progresses.

## Secondary user story
As a developer following this course, I understand how to define agents, configure handoffs, connect MCP tools, and use built-in connectors — and I can adapt this pattern to my own use case.

## Required stack
- Frontend: React (Vite) web app with agent handoff visualization.
- Backend: Python (FastAPI) orchestration service on port **8765**.
- Mistral SDK: `pip install "mistralai[agents]==2.8.0"` (the `[agents]` extra is required for MCP/RunContext support; version verified against the live API on 2026-08-03).
- Import: `from mistralai.client import Mistral`
- Client init: `client = Mistral(api_key=os.environ["MISTRAL_API_KEY"])`
- Agents: Mistral Agents API — create agents with `client.beta.agents.create()`, start conversations with `client.beta.conversations.start()`, continue with `client.beta.conversations.append()`.
- Models: `model="mistral-medium-latest"` for all agents.
- Built-in tools: `web_search`, `code_interpreter`, `image_generation` — passed via `tools` parameter when creating agents.
- MCP: not implemented in v1 (see "MCP tool integration" below) — the three built-in tools cover the demo scenarios.

## Required features
### Agent definitions
- **Router Agent**: the entry point that analyzes user requests, decides which specialist to hand off to, and synthesizes final responses. Uses `mistral-medium-latest` like all agents. Router instructions include explicit routing rules with capability boundaries (e.g., "Data Analyst CANNOT generate artwork") to prevent misrouting.
- **Research Agent**: equipped with the web search connector. Finds current information, extracts key facts, and returns structured findings. Description explicitly states "Do NOT use for calculations, math, or chart generation" to prevent routing confusion.
- **Data Analyst Agent**: equipped with the code interpreter connector (sandboxed Python). Processes data, runs calculations, generates charts with matplotlib. Description explicitly states "Do NOT use for generating artwork or illustrations."
- **Creative Agent**: equipped with the image generation connector (FLUX). Generates images from descriptions, creates visual content. Description states "This is the ONLY agent that can generate images."
- **Writer Agent**: specializes in summarizing, drafting, and formatting text output. Can produce reports, emails, blog posts, or structured documents. No tools — text generation only.

### Agent handoffs
- Router agent can hand off to any specialist agent using the `handoffs` parameter (list of agent IDs the agent can delegate to). Handoff execution is server-side by default — Mistral orchestrates automatically.
- Specialist agents hand back to the router automatically when their subtask is complete (server-managed).
- Handoff chain is visible in the UI so the user sees which agent is working.
- A single user request can trigger multiple sequential handoffs.

### Built-in connectors
- **Web search**: Research agent uses this to find current information. Show accuracy improvement vs. no-search baseline.
- **Code execution**: Data analyst agent runs Python in a sandboxed environment. Support for pandas, matplotlib, numpy. Generated charts/images returned to the user.
- **Image generation**: Creative agent generates images using FLUX via the built-in connector.

### MCP tool integration
- Not implemented in v1. The three built-in connectors (web search, code interpreter, image generation) plus the Writer agent cover the demo scenarios. MCP integration is a nice-to-have for a future version.

### Conversation management
- Every message uses `conversations.start()` with the Router agent — this ensures correct routing on every turn. Do NOT use `conversations.append()` for follow-ups (it stays with the last active agent, not the Router, and does not accept `agent_id`).
- Conversation context is preserved by prepending the last 6 turns of history to each new request as text context.
- Conversation history displayed in the UI.
- Support for follow-up questions that reference previous context.
- Backend streams events to frontend via SSE (Server-Sent Events).

### Configurable reasoning
- The Agents API handles reasoning internally — `reasoning_effort` is not used in agent creation or conversation calls in v1.

## Nice-to-have features
- Agent creation UI where the user can define new specialist agents with custom instructions.
- Agent performance metrics: which agent handled each part, latency breakdown.
- Export conversation as a structured report.
- Voice input using Voxtral STT (ties back to earlier course modules).
- Voice output using Voxtral TTS for reading summaries aloud.
- Document library connector for uploading reference documents.

## Explicit non-goals
- No authentication or user accounts in v1.
- No persistent storage beyond in-memory session state.
- No fine-tuning or model customization.
- No complex error recovery across agent chains — if an agent fails, surface the error clearly.
- No real-time collaboration or multi-user support.

## Functional requirements
### Agent orchestration
- Define each agent with: name, model, system instructions, available tools/connectors, and handoff targets.
- Router agent receives all initial user messages and decides the routing strategy.
- Handoff transfers the full conversation context to the target agent.
- When a specialist completes its work, control returns to the router for synthesis or further delegation.
- Handle the case where no specialist is needed — router responds directly for simple questions.

### Web search flow
- User asks a question requiring current information.
- Router hands off to Research Agent.
- Research Agent uses web search connector, processes results, returns structured findings.
- Findings are either returned directly or passed to another agent for further processing.

### Code execution flow
- User asks for data analysis, calculations, or chart generation.
- Router hands off to Data Analyst Agent.
- Agent writes and executes Python code in sandbox.
- Generated outputs (numbers, tables, charts) are returned to the conversation.
- Charts are rendered as images in the UI.

### Image generation flow
- User asks for image creation or visual content.
- Router hands off to Creative Agent.
- Agent formulates a prompt and uses the FLUX image generation connector.
- Generated image is displayed in the conversation.

### Multi-step flow
- A multi-agent result builds across one conversation: each turn goes to the Router, which picks
  the right specialist for that turn, and the prepended history carries the data forward.
- Example: a research turn (Research Agent), then a chart turn (Data Analyst reuses the researched
  numbers without re-asking), then a report turn (Writer pulls it together).
- Every handoff is visible in the UI as it happens, and the sidebar chain shows each turn's route.
- Note: the Router may also chain several handoffs inside a single request — the API executes
  chains server-side — but current routing usually resolves a compound request with one specialist,
  so do not build the demo on single-request chaining.

## Suggested architecture
### Frontend
- `ConversationView`: main chat interface with user and assistant messages.
- `AgentActivityPanel`: shows which agent is currently active, handoff history.
- `MediaRenderer`: displays images, charts, and code blocks inline.
- `AgentConfigPanel`: view and optionally edit agent definitions.
- `MCPToolPanel`: (not implemented in v1).

### Backend
- `AgentRegistry`: stores agent definitions and handoff rules.
- `OrchestrationEngine`: manages the Agents API calls, handles handoffs.
- `ConnectorManager`: configures and monitors built-in connectors.
- `MCPBridge`: (not implemented in v1).
- `SessionStore`: in-memory conversation state.
- `StreamRelay`: forwards streaming responses to the frontend.

## UI requirements
- Clean chat interface with clear message attribution (which agent responded).
- Agent activity sidebar showing the current agent, handoff chain, and tool calls.
- Inline rendering of generated images and charts.
- Code blocks with syntax highlighting for executed Python code.
- Streaming text display for real-time response rendering.
- Status indicators for each agent: idle, thinking, executing tool, handing off.
- Simple and professional design — this is the capstone, it should look polished.

## Acceptance criteria
- User can ask a simple question and get a direct response from the router agent.
- User can ask a research question and see the web search agent activated.
- User can request data analysis and see Python code executed with chart output.
- User can request image generation and see the generated image.
- User can get a multi-agent result across one conversation — a research turn, a chart turn, a report turn — with every handoff visible.
- Conversation context persists across multiple turns (via history prepended to each new `conversations.start()`).
- Agent handoff chain is visible in the UI.
- Streaming responses work for all agent types.

## Definition of done
- `pip install -r requirements.txt` succeeds in a fresh virtual environment; `python server.py` starts and prints five agent ids; `GET /api/health` returns `{"status":"ok","agents":5}`.
- Every step of "How to verify done" below passes, in order, in one session.
- No unhandled traceback in the server log during the verification run.
- Stopping the server deletes all five agents — no orphaned agents remain on your Mistral account.
- No files changed outside this project's folder, and no dependencies beyond requirements.txt.

## How to verify done
Run the backend and frontend, then send these prompts in order. Each step names what must be visible; a step without its named result is a fail.
1. Health: `curl http://localhost:8765/api/health` returns `{"status":"ok","agents":5}`.
2. "Hey! What can you help me with?" — only the Router row activates; the handoff chain shows Router alone; the reply describes the team.
3. "How much funding did European AI startups raise so far this year?" — a Router → Research handoff pill, a `web_search` tool pill, and an answer ending in a Sources list with links.
4. "Generate an illustration of a cozy home office with a cat sleeping on the desk next to a laptop. Warm lighting, watercolor style." — a Router → Creative pill, an `image_generation` pill, an image rendered inline.
5. Click "+ New Chat", then: "Research the average salary for AI engineers in the top five European tech hubs." — Router → Research, per-city salary figures.
6. "Now create a bar chart comparing all five of those salaries." — Router → Data Analyst, a `code_interpreter` pill, and a chart whose five values match step 5's figures, without the agent asking for the data again. Say "bar chart", not "chart image" — see SDK gotchas.
7. "Summarize everything we found into a short report I could send to someone." — Router → Writer, a structured report reusing step 5's data.

Steps 3–7 call the live Mistral API, so the exact texts and figures differ on every run; the named pills, panels, and artifacts must not.

## Quality targets
- Routing: the six verification prompts (steps 2–7) each activate the intended agent — at least five of six on any single run.
- Handoff visibility: every handoff appears as a pill in the conversation and as an entry in the sidebar chain when it happens.
- Progress: after sending a prompt, the first status event appears in the UI within two seconds.

## SDK patterns
```python
from mistralai.client import Mistral

client = Mistral(api_key=os.environ["MISTRAL_API_KEY"])

# Create agents with built-in tools (NOT "connectors")
research_agent = client.beta.agents.create(
    model="mistral-medium-latest",
    name="Research Agent",
    description="Finds current information using web search.",  # description is required
    instructions="You are a research specialist...",
    tools=[{"type": "web_search"}]  # tools=, NOT connectors=
)

data_agent = client.beta.agents.create(
    model="mistral-medium-latest",
    name="Data Analyst",
    description="Runs Python code for data analysis and charts.",
    instructions="You are a data analyst...",
    tools=[{"type": "code_interpreter"}]  # "code_interpreter", NOT "code_execution"
)

creative_agent = client.beta.agents.create(
    model="mistral-medium-latest",
    name="Creative Agent",
    description="Generates images using FLUX.",
    instructions="You are a creative specialist...",
    tools=[{"type": "image_generation"}]  # FLUX via Mistral platform
)

# Router with handoffs — create after specialists so IDs are available
router_agent = client.beta.agents.create(
    model="mistral-medium-latest",
    name="Router",
    description="Main orchestrator.",
    instructions="Route user requests to the right specialist...",
    handoffs=[research_agent.id, data_agent.id, creative_agent.id]
)

# Start a conversation — returns conversation_id + outputs
response = client.beta.conversations.start(
    agent_id=router_agent.id,
    inputs="Research the latest EV sales data",
    store=True
)
conv_id = response.conversation_id

# For follow-ups: always use conversations.start() with history context
# Do NOT use conversations.append() — it stays with the last active agent
# (not the Router) and does NOT accept agent_id to override this.
# Instead, prepend previous turns as text context:
history_context = "Previous conversation:\nUser: Research the latest EV sales data\nAssistant: ...\n\n"
response = client.beta.conversations.start(
    agent_id=router_agent.id,
    inputs=history_context + "Current request: Now create a chart from that data",
    store=True,
)

# Parse response.outputs — list of entry objects with different types:
for entry in response.outputs:
    if entry.type == "agent.handoff":
        # entry.previous_agent_name, entry.next_agent_name
        pass
    elif entry.type == "tool.execution":
        # entry.name (e.g. "web_search"), entry.arguments, entry.agent_id
        pass
    elif entry.type == "message.output":
        # entry.content is a LIST of chunks, not a string:
        for chunk in entry.content:
            if chunk.type == "text":
                print(chunk.text)
            elif chunk.type == "tool_reference":
                print(chunk.title, chunk.url)  # web search sources
            elif chunk.type == "tool_file":
                # Image gen / code interpreter output — download file
                file_bytes = client.files.download(file_id=chunk.file_id).read()

# Cleanup on shutdown
client.beta.agents.delete(agent_id=router_agent.id)
```

## Key implementation details
- Agents are created at server startup (lifespan handler) and deleted on shutdown.
- `description=` field is required on `client.beta.agents.create()`.
- `response.outputs` entries have types: `"agent.handoff"`, `"tool.execution"`, `"message.output"`.
- `message.output` content can be a **string** OR a **list** of `TextChunk` + `ToolReferenceChunk`. Handle both cases.
- Web search references come as `ToolReferenceChunk` with `.title` and `.url`.
- Image generation and code interpreter file outputs come as `tool_file` chunks — download via `client.files.download(file_id=...)`.
- Backend streams parsed events to frontend via SSE (`text/event-stream`).
- `agents.list()` has a bug with metadata param — avoid calling without explicit args.
- Vite proxy: `/api` to `http://127.0.0.1:8765`.

## SDK gotchas
- **`conversations.append()` stays with the last active agent**: If the previous turn was handled by the Creative Agent, the next `append()` goes to Creative — not the Router. This breaks routing for unrelated follow-ups.
- **`conversations.append()` does NOT accept `agent_id`**: There is no way to force routing back to the Router on append. The workaround: always use `conversations.start()` with the Router and prepend conversation history as text context (last 6 turns).
- **Agent descriptions control routing quality**: The Router uses agent descriptions to decide handoffs. Generic descriptions cause misrouting (e.g., "statistics" in Research description causes math requests to go to Research instead of Data Analyst). Include explicit capability boundaries: "Do NOT use for X" and "This is the ONLY agent that can Y."
- **`message.output` content can be a string or list**: Handle both `isinstance(content, str)` and `isinstance(content, list)` cases.
- **The word "image" in a chart request routes to the Creative agent**: it will paint a picture of a chart with invented numbers. Ask for "a bar chart", not "a chart image". (Verified 2026-08-04.)

## Suggested file structure
```
project-5-multi-agent-assistant/
├── SPEC.md
├── usageInstructions.md   # Demo walkthrough with exact test prompts
├── server.py              # FastAPI backend (agent orchestration)
├── frontend/              # React (Vite) app with agent handoff visualization
│   ├── package.json
│   ├── vite.config.js
│   ├── index.html
│   └── src/
│       ├── main.jsx
│       └── App.jsx
├── requirements.txt
└── .env.example
```

## Deliverables
- Working React frontend (in `frontend/`, run with `npm run dev`).
- Working backend (`server.py` using FastAPI on port 8765).
- Agent definitions for all five agents (created via Agents API at startup, deleted on shutdown).
- `requirements.txt` with `mistralai[agents]>=2.3.0`, `fastapi>=0.115.0`, `uvicorn[standard]>=0.34.0`, `python-dotenv>=1.0.0`.
- `.env.example` with `MISTRAL_API_KEY=your-api-key-here`.

## Build notes for coding agent
Start with the router agent responding to simple questions directly. Then add one specialist at a time: web search first (easiest to verify), then code execution (most visual), then image generation, then writer. The handoff mechanism is the core learning — make sure it is explicit and well-logged, not hidden behind abstractions. Run the server on port 8765 (port 8000 is taken). Create all agents at server startup via lifespan handler and delete them on shutdown. Use `client.beta.agents.create()` for agents, `client.beta.conversations.start()` for all messages (do NOT use `.append()` — it stays with the last agent and breaks routing). The param is `tools=` not `connectors=`, and the code execution tool is `"code_interpreter"` not `"code_execution"`. Image generation runs via the Mistral platform. All agents use `model="mistral-medium-latest"`. Agent descriptions must include explicit capability boundaries ("Do NOT use for X") to prevent routing confusion. When you believe the build is done, run every step of "How to verify done" yourself and iterate until each passes — only then report done.
