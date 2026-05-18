"""
Exercise 7: Voxtral TTS — Hello World
=======================================
Generate speech from text using Voxtral TTS.
Try different voices and zero-shot voice cloning.

This previews what we'll build in Modules 3-5.
"""

import base64
import os
from pathlib import Path
from dotenv import load_dotenv
from mistralai.client import Mistral

load_dotenv()

client = Mistral(api_key=os.environ["MISTRAL_API_KEY"])

OUTPUT_DIR = Path(__file__).parent / "audio_output"
OUTPUT_DIR.mkdir(exist_ok=True)


# --- Step 1: List available voices ---
print("=== Available voices ===")
voices_response = client.audio.voices.list(limit=50)
print(f"Total voices: {voices_response.total}")
for voice in voices_response.items:
    langs = ", ".join(voice.languages) if voice.languages else "N/A"
    print(f"  - {voice.name} (id: {voice.id}) — languages: {langs}")

# Pick a good default voice for demos
if voices_response.items:
    # Prefer a cheerful or neutral English voice
    preferred = ["Oliver - Cheerful", "Paul - Cheerful", "Oliver - Neutral", "Paul - Neutral"]
    default_voice = None
    for name in preferred:
        match = [v for v in voices_response.items if v.name == name]
        if match:
            default_voice = match[0]
            break
    if not default_voice:
        default_voice = voices_response.items[0]
    print(f"\nUsing voice: {default_voice.name} ({default_voice.id})")
else:
    print("\nNo voices found. Check your API key and account.")
    exit(1)


# --- Step 2: Cheerful voice ---
print("\n=== Cheerful voice (Oliver) ===")
response = client.audio.speech.complete(
    model="voxtral-mini-tts-2603",
    input="Hello! This is Voxtral, Mistral's text-to-speech model. I can speak in nine languages with natural expression.",
    voice_id=default_voice.id,
    response_format="mp3",
)

output_path = OUTPUT_DIR / "01_cheerful_oliver.mp3"
output_path.write_bytes(base64.b64decode(response.audio_data))
print(f"Voice: {default_voice.name}")
print(f"Saved to: {output_path}")


# --- Step 3: Emotion steering — same text, different mood (Jane sad, then Paul angry) ---
print("\n=== Sad voice (Jane) ===")
sad_voice = next((v for v in voices_response.items if v.name == "Jane - Sad"), None)
if sad_voice:
    response = client.audio.speech.complete(
        model="voxtral-mini-tts-2603",
        input="I tried my best, but sometimes things just don't work out the way you hope.",
        voice_id=sad_voice.id,
        response_format="mp3",
    )
    output_path = OUTPUT_DIR / "02_sad_jane.mp3"
    output_path.write_bytes(base64.b64decode(response.audio_data))
    print(f"Voice: {sad_voice.name}")
    print(f"Saved to: {output_path}")
    print("Compare this with the cheerful Oliver above — same model, different voice and emotion.")


print("\n=== Angry voice (Paul) ===")
angry_voice = next((v for v in voices_response.items if v.name == "Paul - Angry"), None)
if angry_voice:
    response = client.audio.speech.complete(
        model="voxtral-mini-tts-2603",
        input="I told you three times already! The deadline was yesterday and nobody even started!",
        voice_id=angry_voice.id,
        response_format="mp3",
    )
    output_path = OUTPUT_DIR / "04_angry_paul.mp3"
    output_path.write_bytes(base64.b64decode(response.audio_data))
    print(f"Voice: {angry_voice.name}")
    print(f"Saved to: {output_path}")


# --- Step 4: French voice (Marie) ---
print("\n=== French voice (Marie) ===")
marie_voice = next((v for v in voices_response.items if v.name == "Marie - Curious"), None)
if marie_voice:
    response = client.audio.speech.complete(
        model="voxtral-mini-tts-2603",
        input="Bonjour! Je suis Voxtral, le modele de synthese vocale de Mistral. Je parle francais naturellement.",
        voice_id=marie_voice.id,
        response_format="mp3",
    )

    output_path = OUTPUT_DIR / "03_french_marie.mp3"
    output_path.write_bytes(base64.b64decode(response.audio_data))
    print(f"Voice: {marie_voice.name}")
    print(f"Saved to: {output_path}")


# --- Step 5: Voice cloning ---
print("\n=== Voice cloning ===")
ref_audio_path = Path(__file__).parent / "reference_voice.mp3"

if ref_audio_path.exists():
    print(f"Using reference audio: {ref_audio_path}")
    ref_audio_b64 = base64.b64encode(ref_audio_path.read_bytes()).decode()

    response = client.audio.speech.complete(
        model="voxtral-mini-tts-2603",
        input="This speech should sound like the voice in the reference audio. Voxtral can clone a voice from just three seconds of audio.",
        ref_audio=ref_audio_b64,
        response_format="mp3",
    )

    output_path = OUTPUT_DIR / "05_cloned_voice.mp3"
    output_path.write_bytes(base64.b64decode(response.audio_data))
    print(f"Saved to: {output_path}")
else:
    print(f"To try voice cloning, place a short audio clip (3+ seconds) at:")
    print(f"  {ref_audio_path}")
    print("Then re-run this script. Voxtral can clone a voice from just 3 seconds!")


# --- Step 6: Cross-lingual cloning — your voice speaking French ---
print("\n=== Cross-lingual cloning (your voice in French) ===")
if ref_audio_path.exists():
    response = client.audio.speech.complete(
        model="voxtral-mini-tts-2603",
        input="Bonjour! C'est incroyable, je parle francais maintenant avec votre voix. La technologie est vraiment magique.",
        ref_audio=ref_audio_b64,
        response_format="mp3",
    )
    output_path = OUTPUT_DIR / "06_cloned_french.mp3"
    output_path.write_bytes(base64.b64decode(response.audio_data))
    print(f"Saved to: {output_path}")
    print("Your English voice, now speaking French. Same ref_audio, different language text.")
else:
    print("Skipped — no reference_voice.mp3 found. Add one and re-run.")


# --- Step 7: Reusable voice profiles (requires paid plan) ---
print("\n=== Reusable voice profiles ===")
print("Note: Creating persistent voice profiles (voices.create) requires a paid Mistral plan.")
print("Zero-shot cloning via ref_audio (Step 5 above) works on the free plan.")
print("On a paid plan, you could do:")
print("  voice = client.audio.voices.create(name='my-voice', sample_audio=b64, ...)")
print("  # Then use voice.id in any future TTS call without resending audio")


print(f"""
TAKEAWAY
========
Voxtral TTS capabilities:
  - 9 languages: English, French, German, Spanish, Dutch, Portuguese, Italian, Hindi, Arabic
  - Zero-shot voice cloning from ~3 seconds of audio (free, via ref_audio)
  - Persistent voice profiles (paid plan, via voices.create)
  - Cross-lingual synthesis (clone a French voice, have it speak English)

Audio files saved to: {OUTPUT_DIR}/

In the course:
  - Module 3: Voice assistant speaks answers with cloned voices
  - Module 4: Interactive agent uses TTS with emotion steering
  - Module 5: Homework helper reads explanations in a parent's voice
""")
