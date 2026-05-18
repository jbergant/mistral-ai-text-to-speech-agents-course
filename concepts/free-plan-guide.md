# Free Plan Guide

Everything in this course runs on Mistral's **Experiment** (free) plan. No credit card required.

## What's included on the free plan

- All API endpoints: chat, streaming, function calling, vision, OCR, TTS, STT (realtime + offline), Agents API
- 30+ built-in TTS voices
- Voice cloning via `ref_audio` (inline, per-request)
- Rate limited (see below)

## Rate limits

| Limit | Value |
|---|---|
| Requests per second | ~1 RPS |
| Requests per minute (per model) | ~2 RPM |
| Tokens per minute | 500K |
| Tokens per month | 1B |

When you hit a limit you'll get HTTP 429 or 503. Wait 2–3 seconds and retry. The scripts in this repo have built-in retry logic for this.

## What requires a paid plan

| Feature | Free | Paid |
|---|---|---|
| `ref_audio` voice cloning | ✅ | ✅ |
| `voices.create()` persistent voices | ❌ | ✅ |
| Higher rate limits (120+ RPM) | ❌ | ✅ |
| Data not used for training | ❌ | ✅ |

The only thing you'll miss on the free plan is persistent named voices and higher throughput. For learning and prototyping, the free plan is everything you need.

## Paid tier auto-upgrades

Billing is pay-as-you-go. Tiers auto-upgrade at cumulative spend milestones: $20 → $100 → $500 → $2000. Each tier unlocks higher rate limits.

## Tips for staying within free plan limits

1. **Add a short sleep between script exercises**: if you're running all of Module 00's scripts back-to-back, add `time.sleep(2)` between them.
2. **Don't run multiple server instances**: two instances of a voice project will both hit the API, doubling your request rate.
3. **Use streaming for chat**: streaming gives you a better UX and doesn't cost more — it's the same tokens, just delivered incrementally.
4. **Cache TTS output during development**: if you're testing the same sentence repeatedly, save the MP3 and re-play it instead of regenerating.

## Checking your usage

Log in at [console.mistral.ai](https://console.mistral.ai) → Usage to see real-time token and request counts.
