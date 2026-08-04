# Plans and Limits Guide

Mistral controls its plans, prices, and rate limits, and changes them over time. This guide does
not restate them — check the current sources:

- **Pricing**: [mistral.ai/pricing](https://mistral.ai/pricing/api/)
- **Your limits**: log in at [console.mistral.ai](https://console.mistral.ai) — the Limits page
  shows the exact numbers for your account.
- **Tiers**: [Mistral's admin docs](https://docs.mistral.ai/admin/user-management-finops/tier)
  describe the available modes. As of 2026-08-04 they describe a free mode with included monthly
  usage; the exact limits are published only inside your console.

## If you hit a rate limit

You'll get HTTP 429 or 503. Wait 2–3 seconds and retry. The scripts in this repo have built-in
retry logic for this.

## Tips for staying within your limits

1. **Add a short sleep between script exercises**: if you're running all of Module 00's scripts
   back-to-back, add `time.sleep(2)` between them.
2. **Don't run multiple server instances**: two instances of a voice project will both hit the
   API, doubling your request rate.
3. **Use streaming for chat**: it gives better UX and doesn't cost more. Same tokens, just
   delivered incrementally.
4. **Cache TTS output during development**: if you're testing the same sentence repeatedly, save
   the MP3 and re-play it instead of regenerating.

## Checking your usage

Log in at [console.mistral.ai](https://console.mistral.ai) → Usage to see real-time token and
request counts.
