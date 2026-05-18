# Module 05: Multi-Agent Personal Assistant

> Ask anything complex. Specialist agents collaborate and hand off to each other. You see the whole chain in the sidebar.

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
│  and summary:            │       done               │
│  [chart image]           │                          │
│  "EV sales grew 38%..."  │  3 agents, 4 tools       │
└──────────────────────────┴─────────────────────────┘
```

## What You'll Build

A multi-agent assistant where five specialist agents handle requests. A Router decides who takes a task. A Research Agent searches the web. A Data Analyst executes Python code. A Creative Agent generates images. A Writer Agent drafts responses. Handoffs happen server-side and show up in the sidebar.

## Prerequisites

- All prior modules. This is the capstone. It builds on concepts from every previous module and introduces the Agents API.
- Python 3.10+
- Node 18+ (React frontend)

## Key Concepts

- **Agents API**: `client.beta.agents.create()` defines an agent with a name, instructions, model, and optional tools. Agents persist server-side and are referenced by ID.
- **Handoffs**: an agent can hand off to another agent by ID. The Mistral platform executes the handoff server-side. Your code just reads the output stream.
- **Built-in connectors**: `web_search`, `code_interpreter`, and `image_generation` are Mistral-managed tools. You declare them in the agent definition; Mistral runs them.
- **Always use `conversations.start()`**: every message, including follow-ups, goes through `client.beta.conversations.start(agent_id=router_id, inputs=...)`. Do NOT use `.append()`. It locks the conversation to the last agent and breaks the router. Keep history in your own session dict.
- **SSE streaming**: agent responses stream as server-sent events. The frontend parses event types (`agent.handoff`, `tool.execution`, `message.output`) to build the sidebar in real time.

## Mistral APIs Used

| Capability | Model | SDK call |
|---|---|---|
| All agents | `mistral-medium-latest` | `client.beta.agents.create()` |
| Web search | built-in connector | declared in agent config |
| Code interpreter | built-in connector | declared in agent config |
| Image generation | built-in connector | declared in agent config |
| Conversation | — | `client.beta.conversations.start()` |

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
| `server.py` | FastAPI backend. Creates 5 agents at startup, manages conversations, streams SSE. |
| `frontend/src/App.jsx` | React UI with conversation panel, agent activity sidebar, and suggestion cards. |
| `SPEC.md` | Full spec. Feed to your AI coding tool to regenerate this project. |

## Explore Further

1. Ask "Research the latest Mistral AI news and write a tweet thread about it". That chains Research to Writer and you'll see both handoffs in the sidebar.
2. Ask "Write Python code to generate a Fibonacci sequence and run it". The Data Analyst agent uses the code interpreter and shows the output.
3. Ask a simple factual question that doesn't need research. The Router should answer directly. Watch the sidebar stay empty.
