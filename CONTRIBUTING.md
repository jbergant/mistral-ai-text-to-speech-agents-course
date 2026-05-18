# Contributing

Thanks for taking the time to improve this repo. Contributions welcome.

## Bug reports

Open a [GitHub Issue](../../issues). Please include:
- Python version (`python --version`)
- SDK version (`pip show mistralai`)
- Full error traceback
- Minimal steps to reproduce

For rate limit errors (HTTP 429/503): these are Mistral free-plan limits, not bugs. Wait a few seconds and retry.

## Feature requests and questions

Use [GitHub Discussions](../../discussions), not Issues. Describe the use case — what you're trying to build and why the current code doesn't support it.

## Pull requests

- Fork the repo and create a branch from `main`
- Keep PRs small and focused — one fix or addition per PR
- Match the existing code style: plain Python, no extra frameworks, FastAPI + Vanilla JS for modules 01–02, FastAPI + React/Vite for modules 03–05
- Test your change against the relevant `usageInstructions.md` before submitting
- Add a clear description of what the PR changes and why

## Translations

Translation support is a planned future phase. If you'd like to contribute a translation, open a Discussion first so we can coordinate format and scope.

## Code of conduct

See [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md).
