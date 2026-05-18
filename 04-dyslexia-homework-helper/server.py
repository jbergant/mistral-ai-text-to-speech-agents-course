"""
Project 4: Dyslexia Homework Helper
====================================
Voice-first homework helper: photo → OCR + Vision → LLM explanation → TTS.
Follow-up questions via Voxtral STT. Dyslexia-friendly display.

Pipeline: Camera/Upload → Mistral OCR + Pixtral Vision → LLM Explanation → Voxtral TTS
          Voice follow-ups: Voxtral STT → LLM → TTS

Run:
    cd backend:  python server.py
    cd frontend: npm run dev
Open: http://localhost:5173
"""

import asyncio
import base64
import json
import os
import time
import uuid
from io import BytesIO
from pathlib import Path

from dotenv import load_dotenv
from fastapi import FastAPI, WebSocket, WebSocketDisconnect, UploadFile, File, Form
from fastapi.staticfiles import StaticFiles
from fastapi.responses import FileResponse

from mistralai.client import Mistral
from mistralai.client.models import (
    AudioFormat,
    ImageURLChunk,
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
OCR_MODEL = "mistral-ocr-latest"
VISION_MODEL = "mistral-small-latest"
LLM_MODEL = "mistral-small-latest"
STT_MODEL = "voxtral-mini-transcribe-realtime-2602"
TTS_MODEL = "voxtral-mini-tts-2603"

# --- In-memory session store ---
sessions: dict[str, dict] = {}

# --- System prompts per explanation mode ---
BASE_PROMPT = (
    "You are a kind, patient homework helper for a child with dyslexia. "
    "Always use simple, everyday words. Keep sentences short. "
    "Use concrete examples. Be encouraging — never make the child feel bad "
    "for not understanding something. "
)

MODE_PROMPTS = {
    "read": (
        BASE_PROMPT
        + "The child wants you to READ the content to them clearly. "
        "Rewrite the text in a clear, well-organized way. "
        "Fix any OCR errors. Break long paragraphs into short chunks. "
        "Do NOT add explanations — just make the text easy to read aloud."
    ),
    "explain": (
        BASE_PROMPT
        + "The child wants you to EXPLAIN this content simply. "
        "Summarize what the content is about. Define any hard words. "
        "Give a simple example if it helps. "
        "Keep your explanation under 150 words so it's easy to listen to."
    ),
    "walkthrough": (
        BASE_PROMPT
        + "The child wants you to WALK THEM THROUGH this step by step. "
        "Break the content into numbered steps. "
        "For math problems, show each step of the solution with a brief explanation. "
        "Do NOT just give the answer — guide them through the thinking. "
        "Keep each step to 1-2 short sentences. "
        "Keep total response under 200 words."
    ),
}

FOLLOWUP_PROMPT = (
    BASE_PROMPT
    + "The child is asking a follow-up question about their homework. "
    "Answer based on the homework content and your previous explanation. "
    "Keep your answer under 100 words. "
    "IMPORTANT: Always respond in English, even if the question appears to be in another language "
    "(the speech-to-text may misdetect the language from accented speech)."
)

READING_LEVEL_HINTS = {
    "simple": "Use vocabulary suitable for a 7-8 year old (grade 2-3). Very short sentences.",
    "medium": "Use vocabulary suitable for a 9-10 year old (grade 4-5). Short sentences.",
    "detailed": "Use vocabulary suitable for an 11-12 year old (grade 6-7). Clear but more complete.",
}

REASONING_EFFORT = {
    "read": "low",
    "explain": "low",
    "walkthrough": "low",
}


def get_client() -> Mistral:
    return Mistral(api_key=os.environ["MISTRAL_API_KEY"])


def get_or_create_session(session_id: str | None = None) -> tuple[str, dict]:
    if session_id and session_id in sessions:
        return session_id, sessions[session_id]
    sid = session_id or str(uuid.uuid4())
    sessions[sid] = {
        "conversation": [],
        "ocr_text": "",
        "vision_context": "",
        "image_b64": None,
    }
    return sid, sessions[sid]


# ────────────────────────────────────────────────────────────
# Image processing: OCR + Vision
# ────────────────────────────────────────────────────────────

def run_ocr(client: Mistral, image_b64: str, mime_type: str) -> str:
    """Extract text from image using Mistral OCR."""
    data_url = f"data:{mime_type};base64,{image_b64}"
    response = client.ocr.process(
        model=OCR_MODEL,
        document=ImageURLChunk(image_url=data_url),
    )
    parts = []
    for page in response.pages:
        if page.markdown:
            parts.append(page.markdown)
    return "\n\n".join(parts)


def run_vision(client: Mistral, image_b64: str, mime_type: str) -> str:
    """Get visual understanding (diagrams, layout, math notation) from vision model."""
    data_url = f"data:{mime_type};base64,{image_b64}"
    response = client.chat.complete(
        model=VISION_MODEL,
        messages=[
            {
                "role": "user",
                "content": [
                    {
                        "type": "image_url",
                        "image_url": {"url": data_url},
                    },
                    {
                        "type": "text",
                        "text": (
                            "Describe what you see in this homework page. "
                            "Focus on: diagrams, charts, math equations, "
                            "handwritten notes, layout structure, and anything "
                            "that plain text extraction might miss. "
                            "Be concise — 2-3 sentences max."
                        ),
                    },
                ],
            }
        ],
        max_tokens=300,
    )
    content = response.choices[0].message.content
    if isinstance(content, list):
        return " ".join(block.text for block in content if hasattr(block, "text"))
    return content


def generate_explanation(
    client: Mistral,
    ocr_text: str,
    vision_context: str,
    mode: str,
    reading_level: str,
) -> str:
    """Generate a dyslexia-friendly explanation using LLM."""
    system = MODE_PROMPTS.get(mode, MODE_PROMPTS["explain"])
    system += f"\n\n{READING_LEVEL_HINTS.get(reading_level, READING_LEVEL_HINTS['medium'])}"

    user_content = f"Here is the homework content:\n\n{ocr_text}"
    if vision_context:
        user_content += f"\n\nVisual context (diagrams, layout): {vision_context}"

    effort = REASONING_EFFORT.get(mode, "medium")

    for attempt in range(3):
        response = client.chat.complete(
            model=LLM_MODEL,
            messages=[
                {"role": "system", "content": system},
                {"role": "user", "content": user_content},
            ],
            max_tokens=500,
            reasoning_effort=effort,
        )
        content = response.choices[0].message.content
        if isinstance(content, list):
            result = " ".join(block.text for block in content if hasattr(block, "text"))
        else:
            result = content
        if result and result.strip():
            return result
    return "Sorry, I couldn't generate an explanation right now. Please try again."


def generate_followup_answer(
    client: Mistral,
    session: dict,
    question: str,
    reading_level: str,
) -> str:
    """Answer a follow-up question in context of the homework page."""
    system = FOLLOWUP_PROMPT
    system += f"\n\n{READING_LEVEL_HINTS.get(reading_level, READING_LEVEL_HINTS['medium'])}"

    # Build context from homework + conversation
    messages = [{"role": "system", "content": system}]

    # Add homework context as first user message
    if session["ocr_text"]:
        messages.append({
            "role": "user",
            "content": f"[Homework content]\n{session['ocr_text']}",
        })
        messages.append({
            "role": "assistant",
            "content": "I've read the homework. What would you like to know?",
        })

    # Add conversation history (last 10 turns)
    messages.extend(session["conversation"][-10:])

    # Add the new question
    messages.append({"role": "user", "content": question})

    response = client.chat.complete(
        model=LLM_MODEL,
        messages=messages,
        max_tokens=300,
        reasoning_effort="medium",
    )
    content = response.choices[0].message.content
    if isinstance(content, list):
        return " ".join(block.text for block in content if hasattr(block, "text"))
    return content


# ────────────────────────────────────────────────────────────
# REST endpoints
# ────────────────────────────────────────────────────────────

@app.post("/api/process-image")
async def process_image(
    file: UploadFile = File(...),
    mode: str = Form("explain"),
    reading_level: str = Form("medium"),
    session_id: str = Form(""),
):
    """Upload an image, run OCR + Vision + LLM, return explanation."""
    image_bytes = await file.read()
    image_b64 = base64.b64encode(image_bytes).decode()
    mime_type = file.content_type or "image/jpeg"

    client = get_client()
    session_id, session = get_or_create_session(session_id or None)

    # Run OCR and Vision in parallel
    loop = asyncio.get_event_loop()
    ocr_future = loop.run_in_executor(None, run_ocr, client, image_b64, mime_type)
    vision_future = loop.run_in_executor(None, run_vision, client, image_b64, mime_type)

    ocr_text, vision_context = await asyncio.gather(ocr_future, vision_future)

    # Store in session
    session["ocr_text"] = ocr_text
    session["vision_context"] = vision_context
    session["image_b64"] = image_b64
    session["conversation"] = []

    # Generate explanation
    explanation = await loop.run_in_executor(
        None, generate_explanation, client, ocr_text, vision_context, mode, reading_level
    )

    # Add to conversation history
    session["conversation"].append({"role": "assistant", "content": explanation})

    # Split into sentences for highlight sync
    sentences = split_sentences(explanation)

    return {
        "session_id": session_id,
        "ocr_text": ocr_text,
        "vision_context": vision_context,
        "explanation": explanation,
        "sentences": sentences,
    }


@app.post("/api/followup")
async def followup(
    question: str = Form(...),
    session_id: str = Form(...),
    reading_level: str = Form("medium"),
):
    """Answer a follow-up question about the current homework page."""
    if session_id not in sessions:
        return {"error": "Session not found. Please upload an image first."}

    session = sessions[session_id]
    client = get_client()

    loop = asyncio.get_event_loop()
    answer = await loop.run_in_executor(
        None, generate_followup_answer, client, session, question, reading_level
    )

    # Update conversation
    session["conversation"].append({"role": "user", "content": question})
    session["conversation"].append({"role": "assistant", "content": answer})

    sentences = split_sentences(answer)
    return {"answer": answer, "sentences": sentences}


@app.post("/api/tts")
async def text_to_speech(
    text: str = Form(...),
    voice_id: str = Form(""),
    ref_audio: UploadFile | None = File(None),
):
    """Generate TTS audio for the given text."""
    client = get_client()

    tts_kwargs = {
        "model": TTS_MODEL,
        "input": text,
        "response_format": "mp3",
    }

    if ref_audio and ref_audio.filename:
        audio_bytes = await ref_audio.read()
        if audio_bytes:
            audio_b64 = base64.b64encode(audio_bytes).decode()
            tts_kwargs["ref_audio"] = audio_b64
        elif voice_id:
            tts_kwargs["voice_id"] = voice_id
        else:
            tts_kwargs["voice_id"] = await _get_default_voice(client)
    elif voice_id:
        tts_kwargs["voice_id"] = voice_id
    else:
        tts_kwargs["voice_id"] = await _get_default_voice(client)

    loop = asyncio.get_event_loop()

    # Retry with backoff for rate limits
    for attempt in range(4):
        try:
            response = await loop.run_in_executor(
                None, lambda: client.audio.speech.complete(**tts_kwargs)
            )
            return {"audio_data": response.audio_data, "format": "mp3"}
        except Exception as e:
            if "429" in str(e) or "rate" in str(e).lower():
                await asyncio.sleep(1.0 * (attempt + 1))
                continue
            raise
    return {"error": "TTS rate limited, please try again"}


@app.get("/api/voices")
async def get_voices():
    """List available Voxtral voices."""
    client = get_client()
    response = client.audio.voices.list(limit=50)
    voices = [{"id": v.id, "name": v.name} for v in response.items]
    return {"voices": voices}


_default_voice_cache: str | None = None


async def _get_default_voice(client: Mistral) -> str:
    global _default_voice_cache
    if _default_voice_cache:
        return _default_voice_cache
    response = client.audio.voices.list(limit=50)
    preferred = ["Marie - Curious", "Oliver - Cheerful", "Jane - Confident"]
    for name in preferred:
        match = [v for v in response.items if v.name == name]
        if match:
            _default_voice_cache = match[0].id
            return match[0].id
    if response.items:
        _default_voice_cache = response.items[0].id
        return response.items[0].id
    return ""


@app.post("/api/reset")
async def reset_session(session_id: str = Form("")):
    """Clear a session."""
    if session_id in sessions:
        del sessions[session_id]
    return {"status": "ok"}


# ────────────────────────────────────────────────────────────
# WebSocket: STT for voice follow-up questions
# ────────────────────────────────────────────────────────────

SILENCE_TIMEOUT = 2.0  # seconds without STT events → done speaking
MAX_TURN_DURATION = 30


@app.websocket("/ws")
async def websocket_stt(ws: WebSocket):
    """Handle voice input: receive audio, transcribe, return text."""
    await ws.accept()
    client = get_client()

    try:
        while True:
            # Wait for "start_listening" command — use receive() not
            # receive_text() because the frontend may send binary audio
            # frames before the text command due to ScriptProcessor timing.
            data = await ws.receive()
            if "bytes" in data:
                continue  # discard stray audio before session starts
            if "text" not in data:
                continue
            msg = json.loads(data["text"])
            if msg.get("type") != "start_listening":
                continue

            # Open STT connection
            await ws.send_json({"type": "state", "state": "listening"})

            connection = await client.audio.realtime.connect(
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
                nonlocal listening, has_speech, last_event_time
                while listening:
                    if has_speech and (time.time() - last_event_time) > SILENCE_TIMEOUT:
                        listening = False
                        break

                    try:
                        data = await asyncio.wait_for(ws.receive(), timeout=0.1)
                    except asyncio.TimeoutError:
                        continue

                    if "bytes" in data:
                        await connection.send_audio(data["bytes"])
                    elif "text" in data:
                        msg = json.loads(data["text"])
                        if msg.get("type") == "stop_listening":
                            listening = False
                            break

                await connection.flush_audio()
                await connection.end_audio()

            async def receive_events():
                nonlocal final_text, last_event_time, has_speech
                try:
                    async for event in connection:
                        if isinstance(event, TranscriptionStreamTextDelta):
                            last_event_time = time.time()
                            has_speech = True
                            await ws.send_json({"type": "partial", "text": event.text})
                        elif isinstance(event, TranscriptionStreamSegmentDelta):
                            last_event_time = time.time()
                            has_speech = True
                            transcript_parts.append(event.text)
                        elif isinstance(event, TranscriptionStreamDone):
                            final_text = event.text
                            break
                        elif isinstance(event, RealtimeTranscriptionError):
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
            await ws.send_json({
                "type": "transcript",
                "text": result.strip(),
            })
            await ws.send_json({"type": "state", "state": "idle"})

    except WebSocketDisconnect:
        pass
    except Exception as e:
        try:
            await ws.send_json({"type": "error", "message": str(e)})
        except Exception:
            pass


# ────────────────────────────────────────────────────────────
# Helpers
# ────────────────────────────────────────────────────────────

def split_sentences(text: str) -> list[str]:
    """Split text into sentences for TTS highlight sync."""
    import re
    # Split on sentence-ending punctuation followed by space or end
    raw = re.split(r'(?<=[.!?])\s+', text.strip())
    return [s.strip() for s in raw if s.strip()]


# ────────────────────────────────────────────────────────────
# Serve built frontend (production)
# ────────────────────────────────────────────────────────────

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
