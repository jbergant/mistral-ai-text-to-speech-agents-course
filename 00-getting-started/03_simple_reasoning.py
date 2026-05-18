"""
Exercise 3a: Configurable Reasoning — Simple Question
=====================================================
Run the same trivia question at none / low / high effort and compare.
"""

import os
import time
from dotenv import load_dotenv
from mistralai.client import Mistral

load_dotenv()

client = Mistral(api_key=os.environ["MISTRAL_API_KEY"])


def call_with_reasoning(prompt, reasoning_effort, retries=3):
    """Call Mistral Small 4 with a specific reasoning effort level."""
    for attempt in range(retries):
        try:
            start = time.time()
            response = client.chat.complete(
                model="mistral-small-latest",
                messages=[{"role": "user", "content": prompt}],
                reasoning_effort=reasoning_effort,
            )
            elapsed = time.time() - start
            return response, elapsed
        except Exception as e:
            if attempt < retries - 1:
                wait = 2 ** attempt
                print(f"  (API returned an error, retrying in {wait}s...)")
                time.sleep(wait)
            else:
                raise


def print_response(response, elapsed, label):
    """Print the response, handling both string and structured content."""
    print(f"\n{'='*60}")
    print(f"Reasoning effort: {label}")
    print("=" * 60)

    content = response.choices[0].message.content

    if isinstance(content, list):
        for block in content:
            if block.type == "thinking":
                print("\n[THINKING]")
                for t in block.thinking:
                    print(f"  {t.text}")
            elif block.type == "text":
                print(f"\n[ANSWER]\n{block.text}")
    else:
        print(f"\n{content}")

    print(f"\n--- Stats ---")
    print(f"Latency:           {elapsed:.2f}s")
    print(f"Prompt tokens:     {response.usage.prompt_tokens}")
    print(f"Completion tokens: {response.usage.completion_tokens}")
    print(f"Total tokens:      {response.usage.total_tokens}")


print("\n" + "#" * 60)
print("Simple question — 'What is the capital of France?'")
print("#" * 60)

simple_prompt = "What is the capital of France?"

for effort in ["none", "low", "high"]:
    response, elapsed = call_with_reasoning(simple_prompt, effort)
    print_response(response, elapsed, effort)
    print("\n" * 2)
    time.sleep(3)
