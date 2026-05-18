# Module 05: Multi-Agent Personal Assistant

> Ask anything complex. Watch specialist agents collaborate — research, code, write — and hand off to each other automatically.

```
┌──────────────────────────┬─────────────────────────┐
│  CONVERSATION            │  AGENT ACTIVITY          │
│                          │                          │
│  You: "Find EV sales     │  🔀 Router Agent         │
│  data and chart it"      │     → Research Agent     │
│                          │       web_search ✓       │
│  [thinking...]           │     → Data Analyst       │
│                          │       code_interpreter ✓ │
│  Here's the chart        │     → Writer Agent       │
│  and summary:            │       ✓ done             │
│  [chart image]           │                          │
│  "EV sales grew 38%..."  │  3 agents · 4 tools      │
└──────────────────────────┴─────────────────────────┘
```

## What You'll Build

A multi-agent assistant where five specialist agents handle requests automatically: a Router decides who should take a task; a Research Agent searches the web; a Data Analyst executes Python code; a Creative Agent generates images; a Writer Agent drafts final responses. Handoffs are server-side — you never see them unless you look at the sidebar.

## Prerequisites

- All prior modules — this is the capstone. It uses realtime concepts from Module 01, voice patterns from 02–03, vision from 04, and introduces the Agents API.
- Python 3.10+
- Node 18+ (React frontend)

## Key Concepts

- **Agents API**: `client.beta.agents.create()` defines an agent with a name, instructions, model, and optional tools. Agents persist server-side and are referenced by ID.
- **Handoffs**: an agent can hand off to another agent by ID. The Mistral platform executes the handoff server-side — the calling code just reads the output stream.
- **Built-in connectors**: `web_search`, `code_interpreter`, and `image_generation` are Mistral-managed tools. You declare them in the agent definition; Mistral runs them.
- **Always use `conversations.start()`**: every message — including follow-ups — goes through `client.beta.conversations.start(agent_id=router_id, inputs=...)`. Do NOT use `.append()`: it locks the conversation to the last agent and breaks the router's ability to hand off. History is managed in your own session dict, not in the Mistral conversation object.
- **SSE streaming**: agent responses stream as server-sent events. The frontend parses event types (`agent.handoff`, `tool.execution`, `message.output`) to build the sidebar in real time.

## Mistral APIs Used

| Capability | Model | SDK call |
|---|---|---|
| All agents | `mistral-medium-latest` | `client.beta.agents.create()` |
| Web search | built-in connector | declared in agent config |
| Code interpreter | built-in connector | declared in agent config |
| Image generation | built-in connector | declared in agent config |
| Conversation | — | `client.beta.conversations.start()` / `.append()` |

**Install**: `pip install "mistralai[agents]>=2.3.0"` — the `[agents]` extra is required for MCP/RunContext support.

## Setup & Run

**Backend:**
```bash
cd 05-multi-agent-assistant
python -m venv venv && source venv/bin/activate
pip install -r requirements.txt
cp .env.example .env   # add your MISTRAL_API_KEY
python server.py
```

**Frontend (separate terminal):**
```bash
cd 05-multi-agent-assistant/frontend
npm install
npm run dev
```

Open `http://localhost:5173`. Use the suggestion cards to try a multi-step request immediately.

## Key Files

| File | What it does |
|---|---|
| `server.py` | FastAPI — 5 agents created at startup, conversation management, SSE streaming |
| `frontend/src/App.jsx` | React UI — conversation panel, agent activity sidebar, suggestion cards |
| `SPEC.md` | Full spec — feed to your AI coding tool to regenerate this project |

## Explore Further

1. Ask "Research the latest Mistral AI news, summarize it, and write a tweet thread" — this chains Research → Writer and you'll see both handoffs in the sidebar
2. Ask "Write Python code to generate a Fibonacci sequence and run it" — the Data Analyst agent will use the code interpreter and show the output
3. Ask a simple factual question that doesn't need research — the Router Agent should answer directly without triggering any handoffs; watch the sidebar stay empty
