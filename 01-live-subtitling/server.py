"""
Project 1: Live Subtitling App
================================
FastAPI backend that relays browser audio to Voxtral Realtime STT
and streams transcript events back over WebSocket.

Run:  python server.py
Open: http://127.0.0.1:8765
"""

import asyncio
import io
import json
import os
from pathlib import Path

from dotenv import load_dotenv
from fastapi import FastAPI, WebSocket, WebSocketDisconnect, UploadFile, File as FastAPIFile, Form  # noqa: F811
from fastapi.staticfiles import StaticFiles
from fastapi.responses import FileResponse, JSONResponse

from mistralai.client import Mistral
from mistralai.client.models import File as MistralFile
from mistralai.client.models import (
    AudioFormat,
    RealtimeTranscriptionError,
    RealtimeTranscriptionSessionCreated,
    RealtimeTranscriptionSessionUpdated,
    TranscriptionStreamTextDelta,
    TranscriptionStreamSegmentDelta,
    TranscriptionStreamDone,
    TranscriptionStreamLanguage,
)
from mistralai.extra.realtime import UnknownRealtimeEvent

load_dotenv()

app = FastAPI()

STATIC_DIR = Path(__file__).parent / "static"
app.mount("/static", StaticFiles(directory=STATIC_DIR), name="static")

MODEL = "voxtral-mini-transcribe-realtime-2602"
OFFLINE_MODEL = "voxtral-mini-latest"

DELAY_PRESETS = {
    "fast": 240,
    "balanced": 480,
    "accurate": 2400,
}


@app.get("/")
async def index():
    return FileResponse(STATIC_DIR / "index.html")


@app.post("/transcribe")
async def transcribe_file(
    file: UploadFile = FastAPIFile(...),
    diarize: str = Form("false"),
    word_timestamps: str = Form("false"),
    context_bias: str = Form(""),
):
    """Offline transcription with optional diarization, word timestamps, and context bias."""
    client = Mistral(api_key=os.environ["MISTRAL_API_KEY"])

    contents = await file.read()
    audio_file = MistralFile(
        fileName=file.filename or "audio.wav",
        content=contents,
    )

    kwargs = {"model": OFFLINE_MODEL, "file": audio_file}

    use_word_ts = word_timestamps.lower() == "true"
    use_diarize = diarize.lower() == "true"

    # API only accepts one granularity at a time
    kwargs["timestamp_granularities"] = ["segment"]
    if use_diarize:
        kwargs["diarize"] = True

    # Context bias — comma-separated words to boost recognition
    bias_words = [w.strip() for w in context_bias.split(",") if w.strip()] if context_bias else []
    if bias_words:
        kwargs["context_bias"] = bias_words

    try:
        result = client.audio.transcriptions.complete(**kwargs)
    except Exception as e:
        return JSONResponse({"error": str(e)}, status_code=500)

    segments = []
    for seg in result.segments:
        seg_data = {
            "text": seg.text,
            "start": seg.start,
            "end": seg.end,
        }
        if use_diarize:
            seg_data["speaker"] = getattr(seg, "speaker_id", None)
        segments.append(seg_data)

    response = {"text": result.text, "segments": segments}

    # Word timestamps require a second API call with ["word"] granularity
    if use_word_ts:
        try:
            contents_again = audio_file.content if isinstance(audio_file.content, bytes) else contents
            word_file = MistralFile(
                fileName=file.filename or "audio.wav",
                content=contents_again,
            )
            word_result = client.audio.transcriptions.complete(
                model=OFFLINE_MODEL,
                file=word_file,
                timestamp_granularities=["word"],
            )
            response["words"] = [
                {"text": seg.text, "start": seg.start, "end": seg.end}
                for seg in word_result.segments
            ]
        except Exception:
            response["words"] = []

    return response


@app.websocket("/ws")
async def websocket_endpoint(ws: WebSocket):
    await ws.accept()

    # Read client config (optional first message with settings)
    try:
        first_msg = await asyncio.wait_for(ws.receive_text(), timeout=5.0)
        config = json.loads(first_msg)
    except (asyncio.TimeoutError, json.JSONDecodeError):
        config = {}

    delay_preset = config.get("latency", "balanced")
    delay_ms = DELAY_PRESETS.get(delay_preset, 480)

    client = Mistral(api_key=os.environ["MISTRAL_API_KEY"])

    try:
        connection = await client.audio.realtime.connect(
            model=MODEL,
            audio_format=AudioFormat(encoding="pcm_s16le", sample_rate=16000),
            target_streaming_delay_ms=delay_ms,
        )
    except Exception as e:
        await ws.send_json({"type": "error", "message": f"Failed to connect to Voxtral: {e}"})
        await ws.close()
        return

    await ws.send_json({"type": "status", "status": "live"})

    async def receive_audio():
        """Receive audio chunks from browser and send to Voxtral."""
        try:
            while True:
                data = await ws.receive()
                if data.get("type") == "websocket.disconnect":
                    break
                if "bytes" in data:
                    await connection.send_audio(data["bytes"])
                elif "text" in data:
                    msg = json.loads(data["text"])
                    if msg.get("type") == "stop":
                        break
        except WebSocketDisconnect:
            pass
        finally:
            await connection.flush_audio()
            await connection.end_audio()

    async def send_transcripts():
        """Receive transcript events from Voxtral and send to browser."""
        try:
            async for event in connection:
                if isinstance(event, RealtimeTranscriptionSessionCreated):
                    await ws.send_json({"type": "session_created"})

                elif isinstance(event, TranscriptionStreamTextDelta):
                    await ws.send_json({
                        "type": "text_delta",
                        "text": event.text,
                    })

                elif isinstance(event, TranscriptionStreamSegmentDelta):
                    await ws.send_json({
                        "type": "segment",
                        "text": event.text,
                        "start": event.start,
                        "end": event.end,
                    })

                elif isinstance(event, TranscriptionStreamDone):
                    await ws.send_json({
                        "type": "done",
                        "text": event.text,
                    })
                    break

                elif isinstance(event, TranscriptionStreamLanguage):
                    await ws.send_json({
                        "type": "language",
                        "language": event.audio_language if hasattr(event, "audio_language") else str(event),
                    })

                elif isinstance(event, RealtimeTranscriptionError):
                    await ws.send_json({
                        "type": "error",
                        "message": str(event),
                    })
                    break

        except Exception as e:
            try:
                await ws.send_json({"type": "error", "message": str(e)})
            except Exception:
                pass

    # Run audio receiving and transcript sending concurrently
    audio_task = asyncio.create_task(receive_audio())
    transcript_task = asyncio.create_task(send_transcripts())

    try:
        # Wait for either task to finish
        done, pending = await asyncio.wait(
            [audio_task, transcript_task],
            return_when=asyncio.FIRST_COMPLETED,
        )
        for task in pending:
            task.cancel()
            try:
                await task
            except asyncio.CancelledError:
                pass
    finally:
        await connection.close()
        try:
            await ws.close()
        except Exception:
            pass


if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="127.0.0.1", port=8765)
