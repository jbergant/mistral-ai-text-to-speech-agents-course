"""
Exercise 6: Vision (Pixtral)
=============================
Send an image to Mistral Small 4 and ask questions about it.
We use base64-encoded images which is the most reliable method
and what we'll use in Module 5 (Dyslexia Homework Helper).

Setup: pip install Pillow (for creating test images)
"""
import time
import base64
import os
from pathlib import Path
from dotenv import load_dotenv
from mistralai.client import Mistral

load_dotenv()

client = Mistral(api_key=os.environ["MISTRAL_API_KEY"])

SCRIPT_DIR = Path(__file__).parent

# --- Helper: create a test image ---
def create_test_image(filename, texts, size=(400, 200)):
    """Create a simple image with text for testing vision."""
    try:
        from PIL import Image, ImageDraw
    except ImportError:
        print("Pillow not installed. Run: pip install Pillow")
        return None

    img = Image.new("RGB", size, color="white")
    draw = ImageDraw.Draw(img)
    y = 30
    for text, color in texts:
        draw.text((40, y), text, fill=color)
        y += 50

    path = SCRIPT_DIR / filename
    img.save(path)
    return path


def send_image(image_path, question):
    """Send an image to Mistral vision and return the response."""
    image_data = base64.b64encode(image_path.read_bytes()).decode("utf-8")
    response = client.chat.complete(
        model="mistral-small-latest",
        messages=[
            {
                "role": "user",
                "content": [
                    {"type": "text", "text": question},
                    {"type": "image_url", "image_url": f"data:image/png;base64,{image_data}"},
                ],
            }
        ],
        max_tokens=300,
    )
    return response.choices[0].message.content


# --- Example 1: Math problem ---
print("=== Example 1: Math problem image ===")
math_image = create_test_image("test_math.png", [
    ("2 + 3 = ?", "black"),
    ("Solve this problem.", "gray"),
])

if math_image:
    result = send_image(math_image, "What does this image show? If it contains a math problem, solve it.")
    print(result)

time.sleep(5) 
print("\n" * 7)

# --- Example 2: Handwritten-style notes ---
print("\n=== Example 2: Notes image ===")
notes_image = create_test_image("test_notes.png", [
    ("Chapter 5: Photosynthesis", "black"),
    ("Plants convert sunlight to energy", "darkblue"),
    ("Key: chlorophyll, CO2, H2O", "darkgreen"),
])

if notes_image:
    result = send_image(notes_image, "Read this image and summarize the key concepts in simple language a child could understand.")
    print(result)

time.sleep(5) 
print("\n" * 7)
# --- Example 3: Use your own image ---
print("\n=== Example 3: Your own image ===")
own_image = SCRIPT_DIR / "my_image.png"

if own_image.exists():
    result = send_image(own_image, "Describe what you see in this image in detail.")
    print(result)
else:
    print(f"Place any image at {own_image} and re-run to try with your own image.")


print("""
TAKEAWAY
========
Vision input format (base64):
  {"type": "image_url", "image_url": "data:image/png;base64,<base64_data>"}

Limits: max 10 MB per image, max 8 images per request.

In Module 5, we'll combine vision with OCR to understand homework pages:
  - OCR extracts the raw text accurately
  - Vision understands diagrams, charts, and layout context
  - Together they give the LLM full understanding of the document
""")
