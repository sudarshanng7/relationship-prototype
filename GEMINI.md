# Gemini CLI & Antigravity Specifics

Loaded together with [AGENTS.md](AGENTS.md) via `.gemini/settings.json`. All shared rules live in `AGENTS.md`.

- **Skills**: Discovered from `.agents/skills/` via `.agents/skills.json`.
- **Slash commands**: `.gemini/commands/*.toml`.
- **Specialist agents**: `.gemini/agents/*.md` (choose model tier per invocation; do not hardcode Gemini-only `model:` fields in frontmatter).
- **Handovers**: Checkpoint deferred tracks in `.gemini/handovers/<branch-slug>.md`.
