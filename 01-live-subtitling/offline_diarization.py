"""
Offline Transcription — Speaker Diarization
=============================================
Transcribe a pre-recorded audio file with speaker labels.
Voxtral automatically identifies different speakers.

Usage:  python offline_diarization.py path/to/conversation.wav
"""

import os
import sys

from dotenv import load_dotenv
from mistralai.client import Mistral
from mistralai.client.models import File

load_dotenv()


def transcribe_with_diarization(file_path: str):
    """Transcribe an audio file with speaker diarization."""
    client = Mistral(api_key=os.environ["MISTRAL_API_KEY"])

    with open(file_path, "rb") as audio:
        result = client.audio.transcriptions.complete(
            model="voxtral-mini-latest",
            file=File(fileName=os.path.basename(file_path), content=audio),
            diarize=True,
            timestamp_granularities=["segment"],
        )

    # Full transcript
    print("=== Full Transcript ===")
    print(result.text)
    print()

    # Segments with speaker labels
    print("=== Speaker-Tagged Segments ===")
    for segment in result.segments:
        speaker = getattr(segment, "speaker_id", None) or "Unknown"
        start = f"{segment.start:.2f}"
        end = f"{segment.end:.2f}"
        print(f"[{start}s - {end}s] Speaker {speaker}: {segment.text}")


if __name__ == "__main__":
    if len(sys.argv) < 2:
        print("Usage: python offline_diarization.py <audio_file>")
        sys.exit(1)

    transcribe_with_diarization(sys.argv[1])
