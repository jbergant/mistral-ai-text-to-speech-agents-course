"""
Project 5: Multi-Agent Personal Assistant
FastAPI backend — orchestrates Mistral Agents API with handoffs,
built-in connectors (web search, code interpreter, image generation),
and streams events to the React frontend via SSE.
"""

import asyncio
import base64
import json
import os
import uuid
from contextlib import asynccontextmanager

from dotenv import load_dotenv
from fastapi import FastAPI, Request
from fastapi.responses import StreamingResponse
from starlette.middleware.cors import CORSMiddleware

load_dotenv()

from mistralai.client import Mistral

client = Mistral(api_key=os.environ["MISTRAL_API_KEY"])

# ── Agent IDs (populated at startup) ─────────────────────────────────
agents: dict[str, dict] = {}

# ── Session store ─────────────────────────────────────────────────────
# Each session stores conversation history for context
sessions: dict[str, dict] = {}


def create_agents():
    """Create all agents via the Mistral Agents API."""

    # 1. Research Agent — web search
    research = client.beta.agents.create(
        model="mistral-medium-latest",
        name="Research Agent",
        description="Finds current information using web search. Use ONLY when the answer requires up-to-date data from the internet: recent events, news, current prices, live data. Do NOT use for calculations, math, or chart generation.",
        instructions=(
            "You are a research specialist. Use the web search tool to find accurate, "
            "current information. Always cite your sources. Return findings in a clear, "
            "structured format with key facts highlighted. If you find conflicting information, "
            "note the discrepancy."
        ),
        tools=[{"type": "web_search"}],
    )

    # 2. Data Analyst Agent — code interpreter
    analyst = client.beta.agents.create(
        model="mistral-medium-latest",
        name="Data Analyst Agent",
        description="Runs Python code for calculations, data analysis, and chart/graph generation. Use for math, numbers, statistics, data processing, charts, or computational tasks. Do NOT use for generating artwork or illustrations — that is the Creative Agent's job.",
        instructions=(
            "You are a data analyst. Use the code interpreter to run Python code. "
            "You have access to pandas, numpy, matplotlib, and other common libraries. "
            "When creating charts, always use matplotlib and save to a file. "
            "Show your code and explain your analysis. Return clear numerical results "
            "and well-labeled visualizations."
        ),
        tools=[{"type": "code_interpreter"}],
    )

    # 3. Creative Agent — image generation
    creative = client.beta.agents.create(
        model="mistral-medium-latest",
        name="Creative Agent",
        description="Generates images and artwork from text descriptions using FLUX. Use for illustrations, artwork, logos, portraits, scenes, or any creative visual content. This is the ONLY agent that can generate images.",
        instructions=(
            "You are a creative specialist who generates images. When asked to create "
            "visual content, formulate a detailed, descriptive prompt for the image "
            "generation tool. Describe the style, composition, colors, and mood. "
            "After generating, describe what was created."
        ),
        tools=[{"type": "image_generation"}],
    )

    # 4. Writer Agent — text specialist
    writer = client.beta.agents.create(
        model="mistral-medium-latest",
        name="Writer Agent",
        description="Specializes in writing, summarizing, formatting, and editing text. Use for drafting emails, reports, summaries, blog posts, social media content, or restructuring text.",
        instructions=(
            "You are a writing specialist. Produce clear, well-structured text tailored "
            "to the requested format and audience. When summarizing, capture key points "
            "concisely. When drafting, match the appropriate tone and style. "
            "Use formatting (headers, bullet points, bold) to improve readability."
        ),
    )

    # 5. Router Agent — orchestrator with handoffs to all specialists
    router = client.beta.agents.create(
        model="mistral-medium-latest",
        name="Router Agent",
        description="Main orchestrator that analyzes requests and delegates to specialist agents.",
        instructions=(
            "You are the main assistant coordinating a team of specialist agents. "
            "Analyze each user request and decide the best approach:\n\n"
            "- For calculations, math, charts, graphs, or data analysis → Data Analyst Agent (has code_interpreter — can run Python)\n"
            "- For questions needing CURRENT information from the internet → Research Agent (has web_search)\n"
            "- For generating images or artwork → Creative Agent (has image_generation via FLUX)\n"
            "- For writing, summarizing, or formatting text → Writer Agent\n"
            "- For simple greetings or general knowledge → respond directly\n\n"
            "IMPORTANT routing rules:\n"
            "- Calculate/chart/graph/numbers → Data Analyst (only agent with code_interpreter)\n"
            "- Generate/draw/create an image/illustration/artwork → Creative Agent (only agent with image_generation)\n"
            "- Research Agent CANNOT run code. Data Analyst CANNOT generate artwork.\n\n"
            "For complex requests requiring multiple skills, handle them step by step — "
            "delegate to the right specialist for each part, then synthesize the results.\n\n"
            "Always be helpful, concise, and clear about what you're doing."
        ),
        handoffs=[research.id, analyst.id, creative.id, writer.id],
    )

    return {
        "router": {"id": router.id, "name": "Router Agent"},
        "research": {"id": research.id, "name": "Research Agent"},
        "analyst": {"id": analyst.id, "name": "Data Analyst Agent"},
        "creative": {"id": creative.id, "name": "Creative Agent"},
        "writer": {"id": writer.id, "name": "Writer Agent"},
    }


def cleanup_agents():
    """Delete all agents on shutdown."""
    for key, agent in agents.items():
        try:
            client.beta.agents.delete(agent_id=agent["id"])
        except Exception:
            pass


@asynccontextmanager
async def lifespan(app: FastAPI):
    global agents
    print("Creating agents...")
    agents = create_agents()
    for key, agent in agents.items():
        print(f"  {agent['name']}: {agent['id']}")
    print("Agents ready!")
    yield
    print("Cleaning up agents...")
    cleanup_agents()
    print("Done.")


app = FastAPI(lifespan=lifespan)
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)


# ── Helpers ───────────────────────────────────────────────────────────

def agent_name_from_id(agent_id: str) -> str:
    """Look up agent name from its ID."""
    for info in agents.values():
        if info["id"] == agent_id:
            return info["name"]
    return "Unknown Agent"


def parse_outputs(outputs):
    """Parse conversation outputs into frontend-friendly events."""
    events = []
    for entry in outputs:
        entry_type = getattr(entry, "type", None)

        # Agent handoff: Router → Specialist
        if entry_type == "agent.handoff":
            events.append({
                "type": "handoff",
                "from": getattr(entry, "previous_agent_name", "Unknown"),
                "to": getattr(entry, "next_agent_name", "Unknown"),
            })

        # Tool execution (web_search, code_interpreter, image_generation)
        elif entry_type == "tool.execution":
            agent_name = agent_name_from_id(entry.agent_id) if hasattr(entry, "agent_id") else "Unknown"
            events.append({
                "type": "tool_call",
                "agent": agent_name,
                "tool": getattr(entry, "name", "unknown"),
                "arguments": getattr(entry, "arguments", ""),
            })

        # Message output — content is a list of TextChunk, ToolReferenceChunk, etc.
        elif entry_type == "message.output":
            agent_name = agent_name_from_id(entry.agent_id) if hasattr(entry, "agent_id") else "Router Agent"
            content = getattr(entry, "content", None)

            if isinstance(content, str):
                # Simple string content
                events.append({"type": "text", "agent": agent_name, "content": content})
            elif isinstance(content, list):
                # List of chunks — combine text chunks, handle files
                text_parts = []
                references = []
                for chunk in content:
                    chunk_type = getattr(chunk, "type", None)
                    if chunk_type == "text":
                        text_parts.append(chunk.text)
                    elif chunk_type == "tool_reference":
                        title = getattr(chunk, "title", "")
                        url = getattr(chunk, "url", "")
                        if title and url:
                            references.append(f"[{title}]({url})")
                    elif chunk_type == "tool_file":
                        # Image generation or code interpreter output
                        try:
                            file_bytes = client.files.download(file_id=chunk.file_id).read()
                            b64 = base64.b64encode(file_bytes).decode()
                            ext = getattr(chunk, "file_type", "png")
                            events.append({
                                "type": "image",
                                "data": f"data:image/{ext};base64,{b64}",
                                "name": getattr(chunk, "file_name", "image"),
                            })
                        except Exception as e:
                            events.append({"type": "error", "message": f"Failed to download: {e}"})
                    elif chunk_type == "image_url":
                        image_url = getattr(chunk, "image_url", "")
                        if not isinstance(image_url, str):
                            # newer SDKs may wrap the URL in an object
                            image_url = getattr(image_url, "url", "")
                        events.append({
                            "type": "image",
                            "data": image_url,
                            "name": "chart",
                        })

                # Emit combined text
                full_text = "".join(text_parts)
                if references:
                    full_text += "\n\n**Sources:**\n" + "\n".join(f"- {r}" for r in references)
                if full_text.strip():
                    events.append({"type": "text", "agent": agent_name, "content": full_text})

    return events


# ── API Routes ────────────────────────────────────────────────────────

@app.get("/api/agents")
async def get_agents():
    """Return list of active agents."""
    return {"agents": agents}


@app.post("/api/chat")
async def chat(request: Request):
    """Send a message and stream back agent events via SSE."""
    body = await request.json()
    message = body.get("message", "")
    session_id = body.get("session_id")

    if not session_id or session_id not in sessions:
        session_id = str(uuid.uuid4())
        sessions[session_id] = {"conversation_id": None, "history": []}

    session = sessions[session_id]

    async def event_stream():
        # Send session_id first
        yield f"data: {json.dumps({'type': 'session', 'session_id': session_id})}\n\n"

        try:
            yield f"data: {json.dumps({'type': 'status', 'agent': 'Router Agent', 'status': 'thinking'})}\n\n"

            # Build input with conversation history for context
            if session["history"]:
                context = "Previous conversation:\n"
                for turn in session["history"][-6:]:  # last 6 turns
                    context += f"User: {turn['user']}\nAssistant: {turn['assistant']}\n\n"
                context += f"Current request: {message}"
                full_input = context
            else:
                full_input = message

            # Always start a new conversation via the Router so routing
            # is correct every time (append stays with the last agent)
            response = client.beta.conversations.start(
                agent_id=agents["router"]["id"],
                inputs=full_input,
                store=True,
            )
            session["conversation_id"] = response.conversation_id

            # Parse and stream outputs
            events = parse_outputs(response.outputs)
            for event in events:
                yield f"data: {json.dumps(event)}\n\n"

            # Save to history
            assistant_text = " ".join(
                e.get("content", "")[:200] for e in events if e.get("type") == "text"
            )
            session["history"].append({"user": message, "assistant": assistant_text})

            yield f"data: {json.dumps({'type': 'done'})}\n\n"

        except Exception as e:
            yield f"data: {json.dumps({'type': 'error', 'message': str(e)})}\n\n"

    return StreamingResponse(event_stream(), media_type="text/event-stream")


@app.post("/api/reset")
async def reset_session(request: Request):
    """Reset a conversation session."""
    body = await request.json()
    session_id = body.get("session_id")
    if session_id and session_id in sessions:
        del sessions[session_id]
    return {"status": "ok"}


@app.get("/api/health")
async def health():
    return {"status": "ok", "agents": len(agents)}


if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8765)
