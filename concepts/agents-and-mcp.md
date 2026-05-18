# Agents API and MCP

Used in module 05. This is Mistral's platform for multi-agent orchestration.

## Install

```bash
pip install "mistralai[agents]>=2.3.0"
```

## Defining an agent

An agent is a named LLM with instructions, a model, and optional tools. Create them at server startup and delete on shutdown.

```python
from mistralai.client import Mistral

client = Mistral(api_key=os.environ["MISTRAL_API_KEY"])

research = client.beta.agents.create(
    name="Research Agent",
    model="mistral-medium-latest",
    instructions="You search the web to find accurate, up-to-date information...",
    tools=[{"type": "web_search"}],
)
```

## Built-in connectors (tools)

Declare these in `tools=[]` when creating the agent. Mistral runs them — you don't implement them.

| Tool type | What it does |
|---|---|
| `{"type": "web_search"}` | Searches the web and returns results with citations |
| `{"type": "code_interpreter"}` | Executes Python code in a sandbox, returns output + charts |
| `{"type": "image_generation"}` | Generates images via FLUX (returns image URL) |

**Note**: the parameter is `tools=`, not `connectors=`. The code execution tool is `"code_interpreter"`, not `"code_execution"`.

## Handoffs

An agent can hand off to other agents. Pass a list of agent IDs at creation time:

```python
router = client.beta.agents.create(
    name="Router Agent",
    model="mistral-medium-latest",
    instructions=(
        "You route requests to the right specialist.\n"
        "- Web research → Research Agent\n"
        "- Code/charts/math → Data Analyst Agent\n"
        "- Images → Creative Agent\n"
        "- Writing → Writer Agent\n"
        "Answer simple questions directly without handing off.\n"
        "Do NOT answer questions that require current information — hand off to Research Agent."
    ),
    handoffs=[research.id, analyst.id, creative.id, writer.id],
)
```

Handoffs are server-side — the platform routes the conversation to the specialist and returns results to the caller. You don't implement the routing logic.

**Write explicit capability boundaries in instructions.** Vague instructions like "hand off when relevant" cause routing failures. Tell each agent exactly what it should NOT do so boundaries are unambiguous.

## Sending messages — always use `conversations.start()`

Every message — including follow-up turns — goes through `conversations.start()` with the router agent:

```python
response = client.beta.conversations.start(
    agent_id=router_agent_id,
    inputs=[{"role": "user", "content": user_message}],
    stream=True,
)
```

**Do NOT use `conversations.append()`** — it locks the conversation to the last agent that responded and breaks the router's ability to hand off on the next turn. Manage conversation history yourself (keep a list of message dicts) and pass context through your system prompt or message history, not through the Mistral conversation object.

## Reading the response stream

Responses stream as server-sent events. Three entry types to handle:

```python
for event in response:
    entry_type = event.data.type if hasattr(event, "data") else None

    if entry_type == "agent.handoff":
        # Router handed off to a specialist
        specialist_name = agent_name_from_id(event.data.agent_id)

    elif entry_type == "tool.execution":
        # A built-in tool ran (web_search, code_interpreter, image_generation)
        tool_name = event.data.tool_name
        tool_result = event.data.result

    elif entry_type == "message.output":
        # Text response from an agent
        for chunk in event.data.content:
            if hasattr(chunk, "text"):
                print(chunk.text, end="", flush=True)
```

## Agent lifecycle

Create all agents at server startup using FastAPI's lifespan handler. Delete them on shutdown to avoid orphaned agents accumulating in your Mistral account.

```python
from contextlib import asynccontextmanager

@asynccontextmanager
async def lifespan(app: FastAPI):
    create_agents()   # runs on startup
    yield
    delete_agents()   # runs on shutdown

app = FastAPI(lifespan=lifespan)
```

## MCP (Model Context Protocol)

MCP allows agents to connect to external tools via a standard protocol — file systems, databases, APIs, anything with an MCP server. The Mistral Agents API supports MCP tool connections.

This course introduces the concept but MCP integration is left as an extension — the `SPEC.md` for module 05 includes notes on how to wire it in once the core agent pattern is working.
