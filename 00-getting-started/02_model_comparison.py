"""
Exercise 2: Model Comparison
=============================
Send the same prompt to Mistral Small 4, Medium 3.5, and Large 3.
Compare response quality, latency, and token cost.
"""

import os
import time
from dotenv import load_dotenv
from mistralai.client import Mistral

load_dotenv()

client = Mistral(api_key=os.environ["MISTRAL_API_KEY"])

PROMPT = "Two medieval peasants are arguing about whether the Earth is round. Write their debate, but one of them keeps bringing up his goat."

models = [
    ("mistral-small-latest", "Mistral Small 4"),
    ("mistral-medium-latest", "Mistral Medium 3.5"),
    ("mistral-large-latest", "Mistral Large 3"),
]

for model_id, model_name in models:
    print(f"\n{'='*60}")
    print(f"Model: {model_name} ({model_id})")
    print("=" * 60)

    start = time.time()
    response = client.chat.complete(
        model=model_id,
        messages=[{"role": "user", "content": PROMPT}],
        max_tokens=300,
    )
    elapsed = time.time() - start

    print(f"\n{response.choices[0].message.content}")
    print(f"\n--- Stats ---")
    print(f"Latency:           {elapsed:.2f}s")
    print(f"Prompt tokens:     {response.usage.prompt_tokens}")
    print(f"Completion tokens: {response.usage.completion_tokens}")
    print(f"Total tokens:      {response.usage.total_tokens}")
    time.sleep(7) 


time.sleep(7) 
print("\n" * 7)
print("\n" + "=" * 60)
print("TAKEAWAY")
print("=" * 60)
print("""
- Mistral Small 4: Fast, cheap, great for most tasks.
  Only 6.5B active params (of 119B total) via MoE.
  Use for: chat, summarization, classification, simple reasoning.

- Mistral Medium 3.5: The sweet spot for dev tasks.
  128B dense model, 256k context window.
  Use for: coding, long documents, agentic workflows.

- Mistral Large 3: Most capable, higher cost.
  41B active params (of 675B total).
  Use for: complex reasoning, nuanced writing, hard problems.

All three support vision, function calling, and configurable reasoning.
""")
