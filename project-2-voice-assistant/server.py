"""
Project 2: Voice Assistant with Voice Cloning
===============================================
Turn-based voice assistant: speak a question, see the transcript,
hear a natural-sounding answer — optionally in a cloned voice.

Pipeline: Mic → Voxtral STT → Mistral LLM → Voxtral TTS → Speaker

Run:  python server.py
Open: http://127.0.0.1:8765
"""

import asyncio
import base64
import json
import os
from pathlib import Path

from dotenv import load_dotenv
from fastapi import FastAPI, WebSocket, WebSocketDisconnect, UploadFile, File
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

STATIC_DIR = Path(__file__).parent / "static"
app.mount("/static", StaticFiles(directory=STATIC_DIR), name="static")

STT_MODEL = "voxtral-mini-transcribe-realtime-2602"
LLM_MODEL = "mistral-small-latest"
TTS_MODEL = "voxtral-mini-tts-2603"

# Prompt presets
PRESETS = {
    "helper": {
        "name": "General Helper",
        "system": "You are a friendly, concise voice assistant. Give short, clear answers suitable for spoken delivery. Keep responses under 3 sentences unless asked for detail.",
    },
    "tutor": {
        "name": "Technical Tutor",
        "system": "You are a patient technical tutor. Explain concepts clearly and simply, as if speaking to a student. Use analogies when helpful. Keep answers concise but thorough enough to be educational.",
    },
    "course": {
        "name": "Course Q&A",
        "system": "You are a teaching assistant for a Mistral AI course. Help students understand Mistral's APIs, models, and features. Reference Voxtral STT/TTS, configurable reasoning, function calling, vision, OCR, and the Agents API when relevant. Be encouraging and concise.",
    },
    "sarcastic": {
        "name": "Sarcastic Dev",
        "system": "You are a brilliant but sarcastic senior developer. You answer questions correctly but with dry wit and playful eye-rolling. You tease people who ask obvious questions, mock copy-paste coding, and make fun of buzzwords — but you always end up actually helping. Keep it short and punchy. Think of a friend who roasts you but always has your back.",
    },
}

# In-memory state per WebSocket session
# (In production you'd use a proper session store)
sessions = {}


@app.get("/")
async def index():
    return FileResponse(STATIC_DIR / "index.html")


@app.get("/api/presets")
async def get_presets():
    return {k: {"name": v["name"]} for k, v in PRESETS.items()}


@app.get("/api/voices")
async def get_voices():
    """List available TTS voices."""
    client = Mistral(api_key=os.environ["MISTRAL_API_KEY"])
    response = client.audio.voices.list(limit=50)
    voices = [
        {"id": v.id, "name": v.name, "languages": v.languages or []}
        for v in response.items
    ]
    return {"voices": voices}


# Store cloned voice audio in memory (ref_audio base64)
cloned_voice_audio = {}


@app.post("/api/clone-voice")
async def clone_voice(file: UploadFile = File(...)):
    """Upload a reference audio for zero-shot voice cloning (uses ref_audio, no paid plan needed)."""
    audio_bytes = await file.read()
    audio_b64 = base64.b64encode(audio_bytes).decode()

    clone_id = f"clone-{file.filename}"
    cloned_voice_audio[clone_id] = audio_b64

    return {"id": clone_id, "name": file.filename}


@app.websocket("/ws")
async def websocket_endpoint(ws: WebSocket):
    await ws.accept()

    # Read initial config
    try:
        first_msg = await asyncio.wait_for(ws.receive_text(), timeout=5.0)
        config = json.loads(first_msg)
    except (asyncio.TimeoutError, json.JSONDecodeError):
        config = {}

    preset_key = config.get("preset", "helper")
    voice_id = config.get("voice_id")
    system_prompt = PRESETS.get(preset_key, PRESETS["helper"])["system"]
    conversation_history = []

    client = Mistral(api_key=os.environ["MISTRAL_API_KEY"])

    # If no voice_id specified, pick a default
    if not voice_id:
        voices = client.audio.voices.list(limit=50)
        preferred = ["Jane - Confident", "Oliver - Cheerful", "Jane - Neutral"]
        for name in preferred:
            match = [v for v in voices.items if v.name == name]
            if match:
                voice_id = match[0].id
                break
        if not voice_id and voices.items:
            voice_id = voices.items[0].id

    await ws.send_json({"type": "ready", "voice_id": voice_id, "preset": preset_key})

    try:
        while True:
            # Wait for client to signal start of a new turn
            msg = await ws.receive_text()
            data = json.loads(msg)

            if data.get("type") == "start_listening":
                # Update config if changed
                if "preset" in data:
                    preset_key = data["preset"]
                    system_prompt = PRESETS.get(preset_key, PRESETS["helper"])["system"]
                if "voice_id" in data:
                    voice_id = data["voice_id"]

                await handle_stt(ws, client)

            elif data.get("type") == "send_message":
                # User confirmed (possibly edited) text — run LLM + TTS
                if "preset" in data:
                    preset_key = data["preset"]
                    system_prompt = PRESETS.get(preset_key, PRESETS["helper"])["system"]
                if "voice_id" in data:
                    voice_id = data["voice_id"]

                text = data.get("text", "").strip()
                if text:
                    await handle_respond(ws, client, system_prompt, conversation_history, voice_id, text)

            elif data.get("type") == "clear_history":
                conversation_history.clear()
                await ws.send_json({"type": "history_cleared"})

            elif data.get("type") == "close":
                break

    except WebSocketDisconnect:
        pass
    except Exception as e:
        try:
            await ws.send_json({"type": "error", "message": str(e)})
        except Exception:
            pass


async def handle_stt(ws, client):
    """Listen and transcribe, then send transcript back for user to review/edit."""
    await ws.send_json({"type": "state", "state": "listening"})

    transcript = await do_stt(ws, client)

    if not transcript or not transcript.strip():
        await ws.send_json({"type": "state", "state": "idle"})
        await ws.send_json({"type": "error", "message": "No speech detected"})
        return

    # Send transcript for user to review/edit before sending
    await ws.send_json({"type": "transcript", "text": transcript})
    await ws.send_json({"type": "state", "state": "idle"})


async def handle_respond(ws, client, system_prompt, history, voice_id, user_text):
    """Generate LLM response and speak it."""

    # --- Phase 1: Think (LLM) ---
    await ws.send_json({"type": "state", "state": "thinking"})

    history.append({"role": "user", "content": user_text})

    messages = [{"role": "system", "content": system_prompt}] + history[-20:]  # keep last 20 messages

    try:
        response = client.chat.complete(
            model=LLM_MODEL,
            messages=messages,
            max_tokens=300,
        )
        answer = response.choices[0].message.content
        if isinstance(answer, list):
            answer = " ".join(
                block.text for block in answer if hasattr(block, "text")
            )
    except Exception as e:
        await ws.send_json({"type": "error", "message": f"LLM error: {e}"})
        await ws.send_json({"type": "state", "state": "idle"})
        return

    history.append({"role": "assistant", "content": answer})
    await ws.send_json({"type": "answer", "text": answer})

    # --- Phase 3: Speak (TTS) ---
    await ws.send_json({"type": "state", "state": "speaking"})

    try:
        # Use ref_audio for cloned voices, voice_id for built-in voices
        tts_kwargs = {
            "model": TTS_MODEL,
            "input": answer,
            "response_format": "mp3",
        }
        if voice_id and voice_id in cloned_voice_audio:
            tts_kwargs["ref_audio"] = cloned_voice_audio[voice_id]
        elif voice_id:
            tts_kwargs["voice_id"] = voice_id

        tts_response = client.audio.speech.complete(**tts_kwargs)
        audio_b64 = tts_response.audio_data
        await ws.send_json({"type": "audio", "data": audio_b64, "format": "mp3"})
    except Exception as e:
        await ws.send_json({"type": "error", "message": f"TTS error: {e}"})

    await ws.send_json({"type": "state", "state": "idle"})


async def do_stt(ws, client):
    """Run STT: receive audio chunks from browser, relay to Voxtral, return transcript."""
    audio_queue = asyncio.Queue()
    transcript_parts = []
    final_text = ""
    stt_done = asyncio.Event()

    # Connect to Voxtral Realtime
    connection = await client.audio.realtime.connect(
        model=STT_MODEL,
        audio_format=AudioFormat(encoding="pcm_s16le", sample_rate=16000),
        target_streaming_delay_ms=480,
    )

    async def receive_audio():
        """Receive audio from browser and forward to Voxtral."""
        try:
            while True:
                data = await ws.receive()
                if data.get("type") == "websocket.disconnect":
                    break
                if "bytes" in data:
                    await connection.send_audio(data["bytes"])
                elif "text" in data:
                    msg = json.loads(data["text"])
                    if msg.get("type") == "stop_listening":
                        break
        except WebSocketDisconnect:
            pass
        finally:
            await connection.flush_audio()
            await connection.end_audio()

    async def process_events():
        """Process Voxtral events and collect transcript."""
        nonlocal final_text
        try:
            async for event in connection:
                if isinstance(event, TranscriptionStreamTextDelta):
                    await ws.send_json({"type": "partial", "text": event.text})

                elif isinstance(event, TranscriptionStreamSegmentDelta):
                    transcript_parts.append(event.text)

                elif isinstance(event, TranscriptionStreamDone):
                    final_text = event.text
                    break

                elif isinstance(event, RealtimeTranscriptionError):
                    await ws.send_json({"type": "error", "message": str(event)})
                    break
        except Exception:
            pass
        finally:
            stt_done.set()

    audio_task = asyncio.create_task(receive_audio())
    events_task = asyncio.create_task(process_events())

    # Wait for audio to finish (user released button), then wait for
    # Voxtral to finish processing and return the transcript
    await audio_task

    # Give Voxtral time to send back the transcript after audio ends
    try:
        await asyncio.wait_for(events_task, timeout=10.0)
    except asyncio.TimeoutError:
        events_task.cancel()
        try:
            await events_task
        except asyncio.CancelledError:
            pass

    await connection.close()

    # Use final_text if available, otherwise join segments
    return final_text if final_text else " ".join(transcript_parts)


if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="127.0.0.1", port=8765)
