# GitHub Course Repo — Build Progress

**Goal**: Transform `sampleProjects` into a world-class standalone GitHub course repo,
on par with `microsoft/ai-agents-for-beginners`. BuyMeACoffee: `https://buymeacoffee.com/jana`.

---

## Status

### ✅ Done

- [x] Initialized `sampleProjects` as its own git repo
- [x] Added remote origin: `git@github.com:jbergant/mistral-ai-text-to-speech-agents-course.git`
- [x] Initial commit (all 6 projects + README + .gitignore)
- [x] Added as submodule in parent repo (`mistral_coure`) — `.gitmodules` present
- [x] Parent repo committed and pushed
- [x] Renamed all project folders to numbered style:
  - `project-0-getting-started` → `00-getting-started`
  - `project-1-live-subtitling` → `01-live-subtitling`
  - `project-2-voice-assistant` → `02-voice-assistant`
  - `project-3-interactive-voice-agent` → `03-interactive-voice-agent`
  - `project-4-dyslexia-homework-helper` → `04-dyslexia-homework-helper`
  - `project-5-multi-agent-assistant` → `05-multi-agent-assistant`
- [x] `LICENSE` (MIT, 2025, Jana Bergant)
- [x] `README.md` — full rewrite with hero, badges, curriculum table, learning path, BuyMeACoffee
- [x] `.env.example` at root level (`MISTRAL_API_KEY=your-api-key-here`)
- [x] `00-getting-started/README.md`
- [x] `01-live-subtitling/README.md`
- [x] `02-voice-assistant/README.md`
- [x] `03-interactive-voice-agent/README.md`
- [x] `04-dyslexia-homework-helper/README.md`
- [x] `05-multi-agent-assistant/README.md`

**Nothing committed yet in this session** — all changes above are staged/unstaged locally.

---

### 🔲 Still To Do

#### Phase 2 — Community layer

- [ ] `CONTRIBUTING.md` — bug reports, PRs, questions → Discussions, translation notes
- [ ] `CODE_OF_CONDUCT.md` — Contributor Covenant 2.1, enforcement contact: `jana.bergant@gmail.com`
- [ ] `STUDY_GUIDE.md` — reading order, time estimates, skill dependency tree, common issues table

#### Phase 3 — Reference depth (`concepts/` directory)

- [ ] `concepts/README.md` — index linking to the 4 files below
- [ ] `concepts/mistral-models.md` — model table, use cases, free vs paid, `reasoning_effort`
- [ ] `concepts/voxtral-voice-stack.md` — STT realtime vs offline, TTS, `ref_audio` vs `voices.create()`
- [ ] `concepts/agents-and-mcp.md` — Agents API, `conversations.start()` vs `.append()` gotcha, handoffs
- [ ] `concepts/free-plan-guide.md` — rate limits, what works on Experiment plan, paid tier triggers

#### Phase 4 — Commit and push

- [ ] Commit all changes in `sampleProjects` repo
- [ ] Push `sampleProjects` to `git@github.com:jbergant/mistral-ai-text-to-speech-agents-course.git`
- [ ] Update submodule reference in parent repo (`mistral_coure`) to new commit SHA
- [ ] Push parent repo

#### Phase 5 — GitHub repo settings (manual, on github.com)

- [ ] Enable GitHub Discussions (Settings → Features → Discussions)
- [ ] Verify LICENSE shows as "MIT license" in the right sidebar
- [ ] Add repo description and topics: `mistral-ai`, `voice-ai`, `python`, `fastapi`, `llm`, `tts`, `speech-recognition`

---

## How to Resume

```bash
cd /Users/jana/work/mistralCourse/sampleProjects
git status   # see what's staged vs unstaged
```

All folder renames and new files (README.md files, LICENSE, .env.example) are already created.
Pick up from Phase 2: write CONTRIBUTING.md, CODE_OF_CONDUCT.md, STUDY_GUIDE.md, then concepts/.

---

## End-to-End Verification Checklist

Run these checks after everything is committed and pushed:

### Local

```bash
# 1. Verify folder structure
ls /Users/jana/work/mistralCourse/sampleProjects
# Expected: 00-getting-started  01-live-subtitling  02-voice-assistant
#           03-interactive-voice-agent  04-dyslexia-homework-helper  05-multi-agent-assistant
#           concepts  LICENSE  README.md  .env.example  CONTRIBUTING.md
#           CODE_OF_CONDUCT.md  STUDY_GUIDE.md  course-outline.md  in_progress  .gitignore

# 2. Verify each module has a README
for d in 0{0..5}-*; do echo "$d/README.md: $(test -f $d/README.md && echo OK || echo MISSING)"; done

# 3. Verify LICENSE exists
cat LICENSE | head -3
# Expected: MIT License / Copyright (c) 2025 Jana Bergant

# 4. Verify submodule is registered in parent
cat /Users/jana/work/mistralCourse/.gitmodules
# Expected: [submodule "sampleProjects"] with correct URL

# 5. Verify submodule commit is current in parent repo
git -C /Users/jana/work/mistralCourse submodule status
# Should show the latest commit SHA of sampleProjects
```

### On GitHub (open in browser after push)

- [ ] `github.com/jbergant/mistral-ai-text-to-speech-agents-course` — README renders with all badges visible
- [ ] BuyMeACoffee badge links to `https://buymeacoffee.com/jana`
- [ ] Clicking `00-getting-started/` in the file tree shows its README as the folder landing page
- [ ] Right sidebar shows "MIT license"
- [ ] Right sidebar shows the repo description and topics (set manually in Settings)
- [ ] `.env.example` is visible at the root
- [ ] `concepts/` folder exists and has 4 markdown files

### Quick smoke test (from a fresh clone)

```bash
git clone --recurse-submodules git@github.com:jbergant/mistral-ai-text-to-speech-agents-course.git /tmp/test-clone
cd /tmp/test-clone/00-getting-started
python -m venv venv && source venv/bin/activate
pip install -r requirements.txt
export MISTRAL_API_KEY=your_real_key
python 01_first_api_call.py
# Should print a chat response and token usage
rm -rf /tmp/test-clone
```
