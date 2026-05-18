"""
Offline Transcription — Word-Level Timestamps
===============================================
Transcribe a pre-recorded audio file and get precise
start/end times for every single word.

Usage:  python offline_word_timestamps.py path/to/audio.wav
"""

import os
import sys

from dotenv import load_dotenv
from mistralai.client import Mistral
from mistralai.client.models import File

load_dotenv()


def transcribe_with_word_timestamps(file_path: str):
    """Transcribe an audio file with word-level timestamps."""
    client = Mistral(api_key=os.environ["MISTRAL_API_KEY"])

    with open(file_path, "rb") as audio:
        result = client.audio.transcriptions.complete(
            model="voxtral-mini-latest",
            file=File(fileName=os.path.basename(file_path), content=audio),
            timestamp_granularities=["word"],
        )

    # Full transcript
    print("=== Full Transcript ===")
    print(result.text)
    print()

    # Word-level timestamps — each segment is a single word
    print("=== Word Timestamps ===")
    for seg in result.segments:
        start = f"{seg.start:.3f}"
        end = f"{seg.end:.3f}"
        print(f"  [{start}s - {end}s] {seg.text}")


if __name__ == "__main__":
    if len(sys.argv) < 2:
        print("Usage: python offline_word_timestamps.py <audio_file>")
        sys.exit(1)

    transcribe_with_word_timestamps(sys.argv[1])
