"""
Exercise 1: First API Call
==========================
Make a basic chat completion call with Mistral Small 4 and inspect the response.

Setup:
  1. pip install -r requirements.txt
  2. Copy .env.example to .env and add your Mistral API key
  3. python 01_first_api_call.py
"""

import os
from dotenv import load_dotenv
from mistralai.client import Mistral

load_dotenv()

client = Mistral(api_key=os.environ["MISTRAL_API_KEY"])

# --- Basic chat completion ---
response = client.chat.complete(
    model="mistral-small-latest",
    messages=[
        {"role": "user", "content": "Explain what a neural network is in 2 sentences."}
    ],
)

# The response text
print("=== Response ===")
print(response.choices[0].message.content)

# Inspect the metadata
print("\n=== Metadata ===")
print(f"Model:             {response.model}")
print(f"Prompt tokens:     {response.usage.prompt_tokens}")
print(f"Completion tokens: {response.usage.completion_tokens}")
print(f"Total tokens:      {response.usage.total_tokens}")
print(f"Finish reason:     {response.choices[0].finish_reason}")

# --- Adding a system message ---
print("\n=== With system message ===")
response = client.chat.complete(
    model="mistral-small-latest",
    messages=[
        {"role": "system", "content": "You are a pirate. Answer everything in pirate speak."},
        {"role": "user", "content": "What is machine learning?"},
    ],
    temperature=0.7,
    max_tokens=150,
)
print(response.choices[0].message.content)
