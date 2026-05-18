"""
Exercise 5: Function Calling
==============================
Define tools, let the model decide when to call them, execute the function,
and send the result back for a final answer.

This pattern is the foundation for:
- Voice agents that perform actions (Module 4)
- Multi-agent tool use (Module 6)
"""

import json
import time
import os
from dotenv import load_dotenv
from mistralai.client import Mistral

load_dotenv()

client = Mistral(api_key=os.environ["MISTRAL_API_KEY"])

# --- Step 1: Define your tools ---
tools = [
    {
        "type": "function",
        "function": {
            "name": "get_weather",
            "description": "Get the current weather for a city",
            "parameters": {
                "type": "object",
                "properties": {
                    "city": {
                        "type": "string",
                        "description": "The city name, e.g. 'Paris' or 'New York'",
                    },
                    "unit": {
                        "type": "string",
                        "enum": ["celsius", "fahrenheit"],
                        "description": "Temperature unit",
                    },
                },
                "required": ["city"],
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "get_time",
            "description": "Get the current time in a timezone",
            "parameters": {
                "type": "object",
                "properties": {
                    "timezone": {
                        "type": "string",
                        "description": "IANA timezone, e.g. 'Europe/Paris'",
                    },
                },
                "required": ["timezone"],
            },
        },
    },
]

# Simulated tool implementations
def get_weather(city, unit="celsius"):
    # In a real app, this would call a weather API
    fake_data = {
        "paris": {"temp": 18, "condition": "Partly cloudy"},
        "new york": {"temp": 22, "condition": "Sunny"},
        "tokyo": {"temp": 26, "condition": "Humid"},
    }
    data = fake_data.get(city.lower(), {"temp": 20, "condition": "Unknown"})
    temp = data["temp"] if unit == "celsius" else int(data["temp"] * 9 / 5 + 32)
    symbol = "C" if unit == "celsius" else "F"
    return json.dumps({"city": city, "temperature": f"{temp}{symbol}", "condition": data["condition"]})


def get_time(timezone):
    from datetime import datetime
    import zoneinfo
    try:
        tz = zoneinfo.ZoneInfo(timezone)
        now = datetime.now(tz)
        return json.dumps({"timezone": timezone, "time": now.strftime("%H:%M:%S")})
    except Exception:
        return json.dumps({"error": f"Unknown timezone: {timezone}"})


# Map function names to implementations
available_functions = {
    "get_weather": get_weather,
    "get_time": get_time,
}

# --- Step 2: Send a message that should trigger a tool call ---
messages = [
    {"role": "user", "content": "What's the weather like in Paris and what time is it there?"}
]

print("=== User message ===")
print(messages[0]["content"])

response = client.chat.complete(
    model="mistral-small-latest",
    messages=messages,
    tools=tools,
    tool_choice="auto",
)

# --- Step 3: Handle tool calls ---
assistant_message = response.choices[0].message

if assistant_message.tool_calls:
    print(f"\n=== Model wants to call {len(assistant_message.tool_calls)} tool(s) ===")

    # Add the assistant's message (with tool_calls) to the conversation
    messages.append(assistant_message)

    for tool_call in assistant_message.tool_calls:
        function_name = tool_call.function.name
        function_args = json.loads(tool_call.function.arguments)

        print(f"\nCalling: {function_name}({function_args})")

        # Execute the function
        func = available_functions[function_name]
        result = func(**function_args)

        print(f"Result:  {result}")

        # Add the tool result to the conversation
        messages.append({
            "role": "tool",
            "name": function_name,
            "content": result,
            "tool_call_id": tool_call.id,
        })

    # --- Step 4: Send everything back for the final answer ---
    print("\n=== Final response ===")
    response = client.chat.complete(
        model="mistral-small-latest",
        messages=messages,
        tools=tools,
    )
    print(response.choices[0].message.content)

else:
    # Model answered directly without calling tools
    print("\n=== Direct response (no tools called) ===")
    print(assistant_message.content)

time.sleep(7) 
print("\n" * 7)
print("""
TAKEAWAY
========
The function calling loop:
  1. Define tools with JSON schemas
  2. Send user message + tool definitions to the model
  3. Model returns tool_calls (name + arguments)
  4. You execute the functions and send results back
  5. Model generates a final answer using the results

In Module 4, this becomes: user speaks -> model calls tools -> result spoken back.
In Module 6, agents have different tools and hand off to each other.
""")
