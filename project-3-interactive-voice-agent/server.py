"""
Project 3: Interactive Voice Agent with Barge-In
=================================================
Full-duplex conversational agent: continuous listening, silence-based
turn detection, LLM with function calling, TTS with barge-in support.

Pipeline: Continuous Mic → Voxtral STT → Turn Detection → Mistral LLM → Voxtral TTS → Speaker
          (user can interrupt TTS at any time by speaking)

Run:
    cd backend:  python server.py
    cd frontend: npm run dev
Open: http://localhost:5173
"""

import asyncio
import base64
import json
import os
import random
import time
from datetime import datetime
from pathlib import Path
from zoneinfo import ZoneInfo

from dotenv import load_dotenv
from fastapi import FastAPI, WebSocket, WebSocketDisconnect
from fastapi.staticfiles import StaticFiles
from fastapi.responses import FileResponse

from mistralai.client import Mistral
from mistralai.client.models import (
    AudioFormat,
    RealtimeTranscriptionError,
    RealtimeTranscriptionSessionCreated,
    TranscriptionStreamTextDelta,
    TranscriptionStreamSegmentDelta,
    TranscriptionStreamDone,
)
from mistralai.extra.realtime import UnknownRealtimeEvent

load_dotenv()

app = FastAPI()

# --- Models ---
STT_MODEL = "voxtral-mini-transcribe-realtime-2602"
LLM_MODEL = "mistral-small-latest"
TTS_MODEL = "voxtral-mini-tts-2603"

# --- Turn detection ---
SILENCE_TIMEOUT = 1.5   # seconds without STT events → turn complete
MAX_TURN_DURATION = 30   # hard cap per turn

# --- System prompt ---
SYSTEM_PROMPT = (
    "You are a friendly, conversational voice assistant. "
    "Keep responses concise (1-3 sentences) since they will be spoken aloud. "
    "Be natural and helpful. You have tools available — use them when asked."
)

# --- Tool definitions ---
TOOLS = [
    {
        "type": "function",
        "function": {
            "name": "get_current_time",
            "description": "Get the current time in a given timezone.",
            "parameters": {
                "type": "object",
                "properties": {
                    "timezone": {
                        "type": "string",
                        "description": "IANA timezone, e.g. 'US/Eastern', 'Europe/Paris'. Default: UTC.",
                    }
                },
                "required": [],
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "get_weather",
            "description": "Get current weather for a city (simulated).",
            "parameters": {
                "type": "object",
                "properties": {
                    "city": {
                        "type": "string",
                        "description": "City name, e.g. 'Paris', 'New York'.",
                    }
                },
                "required": ["city"],
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "roll_dice",
            "description": "Roll one or more dice.",
            "parameters": {
                "type": "object",
                "properties": {
                    "sides": {"type": "integer", "description": "Sides per die (default 6)."},
                    "count": {"type": "integer", "description": "Number of dice (default 1)."},
                },
                "required": [],
            },
        },
    },
]


MAX_RETRIES = 3
RETRY_DELAY = 1.0  # seconds between retries


async def call_with_retry(fn, *args, **kwargs):
    """Retry a Mistral API call on 503 errors."""
    for attempt in range(MAX_RETRIES):
        try:
            return fn(*args, **kwargs)
        except Exception as e:
            if "503" in str(e) and attempt < MAX_RETRIES - 1:
                await asyncio.sleep(RETRY_DELAY * (attempt + 1))
                continue
            raise


def execute_tool(name: str, args: dict) -> str:
    """Run a tool and return a plain-text result."""
    if name == "get_current_time":
        tz_name = args.get("timezone", "UTC")
        try:
            tz = ZoneInfo(tz_name)
        except Exception:
            tz = ZoneInfo("UTC")
            tz_name = "UTC"
        now = datetime.now(tz)
        return f"Current time in {tz_name}: {now.strftime('%I:%M %p, %A %B %d, %Y')}"

    if name == "get_weather":
        city = args.get("city", "Unknown")
        conditions = ["sunny", "partly cloudy", "cloudy", "rainy", "light rain"]
        temp = random.randint(5, 35)
        return f"Weather in {city}: {temp}\u00b0C, {random.choice(conditions)}"

    if name == "roll_dice":
        sides = args.get("sides", 6)
        count = args.get("count", 1)
        rolls = [random.randint(1, sides) for _ in range(count)]
        if count == 1:
            return f"Rolled a d{sides}: {rolls[0]}"
        return f"Rolled {count}d{sides}: {rolls} (total: {sum(rolls)})"

    return f"Unknown tool: {name}"


# ────────────────────────────────────────────────────────────
# Voice session: one instance per WebSocket connection
# ────────────────────────────────────────────────────────────
class VoiceSession:
    def __init__(self, ws: WebSocket, client: Mistral):
        self.ws = ws
        self.client = client

        # State machine
        self.state = "idle"
        self.conversation: list[dict] = []
        self.voice_id: str | None = None
        self.interrupted = False
        self.session_active = False

        # Message dispatcher queues
        self.audio_queue: asyncio.Queue[bytes] = asyncio.Queue()
        self.control_queue: asyncio.Queue[dict] = asyncio.Queue()

    # --- WebSocket dispatcher -------------------------------------------
    async def message_dispatcher(self):
        """Single reader for the WebSocket. Routes binary audio to
        audio_queue and JSON control messages to control_queue."""
        try:
            while True:
                data = await self.ws.receive()
                if data.get("type") == "websocket.disconnect":
                    await self.control_queue.put({"type": "disconnect"})
                    break
                if "bytes" in data:
                    await self.audio_queue.put(data["bytes"])
                elif "text" in data:
                    msg = json.loads(data["text"])
                    await self.control_queue.put(msg)
        except WebSocketDisconnect:
            await self.control_queue.put({"type": "disconnect"})

    # --- State helpers --------------------------------------------------
    async def set_state(self, new_state: str):
        old = self.state
        self.state = new_state
        await self.emit_event(f"state.{old}_to_{new_state}")
        await self.ws.send_json({"type": "state", "state": new_state})

    async def emit_event(self, name: str, data: dict | None = None):
        try:
            await self.ws.send_json({"type": "event", "name": name, "data": data})
        except Exception:
            pass

    # --- Main entry point -----------------------------------------------
    async def run(self):
        # Start the message dispatcher
        dispatcher = asyncio.create_task(self.message_dispatcher())

        try:
            # Wait for initial config
            try:
                config = await asyncio.wait_for(self.control_queue.get(), timeout=5.0)
            except asyncio.TimeoutError:
                config = {}

            self.voice_id = config.get("voice_id")
            if not self.voice_id:
                self.voice_id = await self._pick_default_voice()

            await self.ws.send_json({"type": "ready", "voice_id": self.voice_id})

            # Command loop
            while True:
                msg = await self.control_queue.get()

                if msg["type"] == "start_session":
                    if "voice_id" in msg:
                        self.voice_id = msg["voice_id"]
                    self.session_active = True
                    await self.conversation_loop()

                elif msg["type"] == "reset":
                    self.conversation.clear()
                    await self.ws.send_json({"type": "reset_done"})

                elif msg["type"] in ("disconnect", "close"):
                    break

        except Exception as e:
            try:
                await self.ws.send_json({"type": "error", "message": str(e)})
            except Exception:
                pass
        finally:
            dispatcher.cancel()
            try:
                await dispatcher
            except asyncio.CancelledError:
                pass

    # --- Conversation loop ----------------------------------------------
    async def conversation_loop(self):
        """Listen → process → speak → repeat until stopped."""
        await self.set_state("listening")

        while self.session_active:
            # Phase 1: Listen
            transcript = await self.listen_and_transcribe()

            if not self.session_active:
                break
            if not transcript or not transcript.strip():
                continue

            # Commit user turn
            await self.emit_event("turn.user", {"text": transcript})
            await self.ws.send_json({"type": "transcript", "text": transcript, "role": "user"})
            self.conversation.append({"role": "user", "content": transcript})

            # Phase 2: Generate LLM response (with tool calls)
            await self.set_state("processing")
            answer = await self.generate_response()

            if not self.session_active:
                break
            if not answer:
                await self.set_state("listening")
                continue

            # Phase 3: Speak + wait for finish or barge-in
            await self.set_state("speaking")
            self.interrupted = False
            await self.speak_and_wait(answer)

            if not self.session_active:
                break

            # Back to listening (whether interrupted or natural end)
            await self.set_state("listening")

        if self.state != "idle":
            await self.set_state("idle")

    # --- STT phase ------------------------------------------------------
    async def listen_and_transcribe(self) -> str:
        """Open a fresh STT connection, stream audio until silence, return transcript."""
        await self.emit_event("stt.connecting")

        connection = await self.client.audio.realtime.connect(
            model=STT_MODEL,
            audio_format=AudioFormat(encoding="pcm_s16le", sample_rate=16000),
            target_streaming_delay_ms=480,
        )

        transcript_parts: list[str] = []
        final_text = ""
        last_event_time = time.time()
        has_speech = False
        listening = True

        async def send_audio():
            """Forward audio from the queue to Voxtral until turn ends."""
            nonlocal listening
            while listening and self.session_active:
                # Check silence timeout (only after speech started)
                if has_speech and (time.time() - last_event_time) > SILENCE_TIMEOUT:
                    await self.emit_event("turn.silence_timeout")
                    listening = False
                    break

                try:
                    chunk = await asyncio.wait_for(self.audio_queue.get(), timeout=0.1)
                    await connection.send_audio(chunk)
                except asyncio.TimeoutError:
                    pass

                # Also drain any control messages (stop_session, etc.)
                try:
                    msg = self.control_queue.get_nowait()
                    if msg["type"] == "stop_session":
                        self.session_active = False
                        listening = False
                        break
                    elif msg["type"] == "reset":
                        self.conversation.clear()
                        await self.ws.send_json({"type": "reset_done"})
                        self.session_active = False
                        listening = False
                        break
                except asyncio.QueueEmpty:
                    pass

            await connection.flush_audio()
            await connection.end_audio()

        async def receive_events():
            """Collect Voxtral STT events."""
            nonlocal final_text, last_event_time, has_speech
            try:
                async for event in connection:
                    if isinstance(event, TranscriptionStreamTextDelta):
                        last_event_time = time.time()
                        has_speech = True
                        await self.ws.send_json({"type": "partial", "text": event.text})

                    elif isinstance(event, TranscriptionStreamSegmentDelta):
                        last_event_time = time.time()
                        has_speech = True
                        transcript_parts.append(event.text)

                    elif isinstance(event, TranscriptionStreamDone):
                        final_text = event.text
                        break

                    elif isinstance(event, RealtimeTranscriptionError):
                        await self.emit_event("stt.error", {"message": str(event)})
                        break
            except Exception:
                pass

        audio_task = asyncio.create_task(send_audio())
        events_task = asyncio.create_task(receive_events())

        await audio_task

        try:
            await asyncio.wait_for(events_task, timeout=10.0)
        except asyncio.TimeoutError:
            events_task.cancel()
            try:
                await events_task
            except asyncio.CancelledError:
                pass

        await connection.close()

        result = final_text if final_text else " ".join(transcript_parts)
        if result.strip():
            await self.emit_event("stt.done", {"text": result.strip()})
        return result.strip()

    # --- LLM phase ------------------------------------------------------
    async def generate_response(self) -> str | None:
        """Call LLM with conversation history. Handles tool calls."""
        messages = [{"role": "system", "content": SYSTEM_PROMPT}] + self.conversation[-20:]

        try:
            response = await call_with_retry(
                self.client.chat.complete,
                model=LLM_MODEL,
                messages=messages,
                tools=TOOLS,
                max_tokens=300,
            )
            choice = response.choices[0]

            # Handle tool calls
            if choice.message.tool_calls:
                # Add the assistant message with tool_calls to history
                self.conversation.append(choice.message.model_dump())

                for tc in choice.message.tool_calls:
                    fn_name = tc.function.name
                    fn_args = (
                        json.loads(tc.function.arguments)
                        if isinstance(tc.function.arguments, str)
                        else tc.function.arguments
                    )

                    await self.emit_event("tool.call", {"name": fn_name, "args": fn_args})
                    await self.ws.send_json({"type": "tool_call", "name": fn_name, "args": fn_args})

                    result = execute_tool(fn_name, fn_args)
                    await self.emit_event("tool.result", {"name": fn_name, "result": result})
                    await self.ws.send_json({"type": "tool_result", "name": fn_name, "result": result})

                    self.conversation.append({
                        "role": "tool",
                        "name": fn_name,
                        "content": result,
                        "tool_call_id": tc.id,
                    })

                # Re-call LLM with tool results
                messages = [{"role": "system", "content": SYSTEM_PROMPT}] + self.conversation[-20:]
                response = await call_with_retry(
                    self.client.chat.complete,
                    model=LLM_MODEL,
                    messages=messages,
                    max_tokens=300,
                )
                choice = response.choices[0]

            answer = choice.message.content
            if isinstance(answer, list):
                answer = " ".join(
                    block.text for block in answer if hasattr(block, "text")
                )

            self.conversation.append({"role": "assistant", "content": answer})
            await self.ws.send_json({"type": "answer", "text": answer})
            await self.emit_event("llm.done", {"text": answer[:100]})
            return answer

        except Exception as e:
            await self.ws.send_json({"type": "error", "message": f"LLM error: {e}"})
            return None

    # --- TTS phase ------------------------------------------------------
    async def speak_and_wait(self, text: str):
        """Generate TTS, send audio, wait for playback to end or barge-in."""
        try:
            tts_kwargs = {
                "model": TTS_MODEL,
                "input": text,
                "response_format": "mp3",
            }
            if self.voice_id:
                tts_kwargs["voice_id"] = self.voice_id

            tts_response = await call_with_retry(
                self.client.audio.speech.complete, **tts_kwargs
            )
            await self.ws.send_json({
                "type": "audio",
                "data": tts_response.audio_data,
                "format": "mp3",
            })
            await self.emit_event("tts.sent")
        except Exception as e:
            await self.ws.send_json({"type": "error", "message": f"TTS error: {e}"})
            return

        # Wait for the client to signal audio_ended or barge_in
        while self.state == "speaking" and self.session_active:
            try:
                msg = await asyncio.wait_for(self.control_queue.get(), timeout=0.1)
            except asyncio.TimeoutError:
                continue

            if msg["type"] == "audio_ended":
                await self.emit_event("tts.finished")
                break
            elif msg["type"] == "barge_in":
                self.interrupted = True
                await self.emit_event("barge_in.detected")
                break
            elif msg["type"] == "stop_session":
                self.session_active = False
                break
            elif msg["type"] == "reset":
                self.conversation.clear()
                await self.ws.send_json({"type": "reset_done"})
                self.session_active = False
                break
            elif msg["type"] == "disconnect":
                self.session_active = False
                break

    # --- Helpers --------------------------------------------------------
    async def _pick_default_voice(self) -> str | None:
        voices = self.client.audio.voices.list(limit=50)
        preferred = ["Oliver - Cheerful", "Paul - Cheerful", "Oliver - Neutral"]
        for name in preferred:
            match = [v for v in voices.items if v.name == name]
            if match:
                return match[0].id
        if voices.items:
            return voices.items[0].id
        return None


# ────────────────────────────────────────────────────────────
# Routes
# ────────────────────────────────────────────────────────────

@app.get("/api/voices")
async def get_voices():
    client = Mistral(api_key=os.environ["MISTRAL_API_KEY"])
    response = client.audio.voices.list(limit=50)
    voices = [
        {"id": v.id, "name": v.name}
        for v in response.items
    ]
    return {"voices": voices}


@app.websocket("/ws")
async def websocket_endpoint(ws: WebSocket):
    await ws.accept()
    client = Mistral(api_key=os.environ["MISTRAL_API_KEY"])
    session = VoiceSession(ws, client)
    await session.run()


# Serve built frontend (production)
DIST_DIR = Path(__file__).parent / "frontend" / "dist"
if DIST_DIR.exists():
    app.mount("/assets", StaticFiles(directory=DIST_DIR / "assets"), name="assets")

    @app.get("/{path:path}")
    async def serve_frontend(path: str):
        file = DIST_DIR / path
        if file.exists() and file.is_file():
            return FileResponse(file)
        return FileResponse(DIST_DIR / "index.html")


if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="127.0.0.1", port=8765)
