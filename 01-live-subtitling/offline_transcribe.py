"""
Offline Transcription — Basic
==============================
Transcribe a pre-recorded audio file using Mistral's offline STT.
Returns segment-level timestamps with the full transcript.

Usage:  python offline_transcribe.py path/to/audio.wav
"""

import os
import sys

from dotenv import load_dotenv
from mistralai.client import Mistral
from mistralai.client.models import File

load_dotenv()


def transcribe_file(file_path: str):
    """Transcribe an audio file and print segments with timestamps."""
    client = Mistral(api_key=os.environ["MISTRAL_API_KEY"])

    with open(file_path, "rb") as audio:
        result = client.audio.transcriptions.complete(
            model="voxtral-mini-latest",
            file=File(fileName=os.path.basename(file_path), content=audio),
            timestamp_granularities=["segment"],
        )

    # Full transcript
    print("=== Full Transcript ===")
    print(result.text)
    print()

    # Segment-level timestamps
    print("=== Segments ===")
    for segment in result.segments:
        start = f"{segment.start:.2f}"
        end = f"{segment.end:.2f}"
        print(f"[{start}s - {end}s] {segment.text}")


if __name__ == "__main__":
    if len(sys.argv) < 2:
        print("Usage: python offline_transcribe.py <audio_file>")
        sys.exit(1)

    transcribe_file(sys.argv[1])
