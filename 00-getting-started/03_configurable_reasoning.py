"""
Exercise 3: Configurable Reasoning
====================================
One model, one API, adjustable thinking depth via the reasoning_effort parameter.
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

    # When reasoning_effort is "high", content may be a list of Pydantic objects:
    #   ThinkChunk (type="thinking", thinking=[TextChunk, ...])
    #   TextChunk  (type="text", text="...")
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


# --- Simple question: reasoning doesn't matter much ---
print("\n" + "#" * 60)
print("PART 1: Simple question — 'What is the capital of France?'")
print("#" * 60)

simple_prompt = "What is the capital of France?"

for effort in ["none", "low", "high"]:
    response, elapsed = call_with_reasoning(simple_prompt, effort)
    print_response(response, elapsed, effort)
    time.sleep(2)  # pause between API calls

time.sleep(50) 
print("\n" * 5) # print 5 newlines to separate the two parts
# --- Complex problem: reasoning makes a real difference ---
print("\n" + "#" * 60)
print("PART 2: Complex problem — math/logic puzzle")
print("#" * 60)

complex_prompt = """
A farmer has a fox, a chicken, and a bag of grain. He needs to cross a river
in a boat that can only carry him and one item at a time. If left alone together,
the fox will eat the chicken, and the chicken will eat the grain.
How does the farmer get everything across safely? Show your reasoning.
"""

for effort in ["none", "low", "high"]:
    response, elapsed = call_with_reasoning(complex_prompt, effort)
    print_response(response, elapsed, effort)
    print("\n" + "-" * 60)
    time.sleep(1)  # small pause between API calls

print("\n" + "=" * 60)
print("TAKEAWAY")
print("=" * 60)
print("""
- reasoning_effort="none": Fastest, cheapest. Good for simple factual questions.
- reasoning_effort="low":  Brief reasoning. Good for moderate tasks.
- reasoning_effort="high": Full chain-of-thought. Best for math, logic, complex problems.

This is unique to Mistral — one model, one API call, adjustable depth.
In production, you can route simple queries to "none" and hard ones to "high".
""")
