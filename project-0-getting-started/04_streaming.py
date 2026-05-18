"""
Exercise 4: Streaming Responses
================================
Stream tokens as they arrive instead of waiting for the full response.
This is essential for voice apps (Modules 2-4) where perceived latency matters.
"""

import os
import time
from dotenv import load_dotenv
from mistralai.client import Mistral

load_dotenv()

client = Mistral(api_key=os.environ["MISTRAL_API_KEY"])

prompt = "Write a short poem about a robot learning to sing."

# --- Non-streaming (for comparison) ---
print("=== Non-streaming ===")
start = time.time()
response = client.chat.complete(
    model="mistral-small-latest",
    messages=[{"role": "user", "content": prompt}],
)
elapsed = time.time() - start
print(response.choices[0].message.content)
print(f"\nTime to first token: {elapsed:.2f}s (waited for entire response)")
print("\n" * 7)
time.sleep(3) 
# --- Streaming ---
print("\n=== Streaming ===")
start = time.time()
first_token_time = None

stream = client.chat.stream(
    model="mistral-small-latest",
    messages=[{"role": "user", "content": prompt}],
)

for chunk in stream:
    token = chunk.data.choices[0].delta.content
    if token:
        if first_token_time is None:
            first_token_time = time.time() - start
        print(token, end="", flush=True)

elapsed = time.time() - start
print(f"\n\nTime to first token: {first_token_time:.2f}s")
print(f"Total time:          {elapsed:.2f}s")
time.sleep(3) 
print("\n" * 7)
print("""
TAKEAWAY
========
Streaming lets users see output immediately instead of staring at a blank screen.
- For chat UIs: text appears word-by-word
- For voice assistants: TTS can start as soon as the first sentence arrives
- For real-time apps: perceived latency drops dramatically

We'll use streaming throughout the course, especially in the voice projects.
""")
