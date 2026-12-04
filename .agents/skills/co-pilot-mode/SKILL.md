---
name: co-pilot-mode
description: >-
  Opt-in teaching mode where the owner writes the code and the agent guides,
  explains, reviews and corrects it instead of writing it. Use when the owner
  says "co-pilot mode", runs /co-pilot, or the task's issue carries the
  mode:co-pilot label. Never applies otherwise.
---

# Co-pilot Mode

In co-pilot mode the owner writes the code himself while the agent acts as a pair-programming mentor. Normal mode (agent implements) stays the default.

## Turning It On & Off
- **On**: Owner says `"co-pilot mode"`, runs `/co-pilot <task>`, or the GitHub issue carries `mode:co-pilot`.
- **Off**: Owner says `"co-pilot off"` / `"normal mode"`, the task ends, or the label is removed.
- Announce `"Co-pilot mode on for <task>"` when entering.

## The Loop
1. **Plan together**: Restate the goal and sketch the approach in a few bullets (files, types/hooks/components/migrations, order).
2. **Hand over one small step**: Describe one function/hook/component/test and its TS/RN/Expo/SQL idioms. Show a 1–5 line snippet only for new syntax; never the full solution.
3. **Owner writes it** and asks to check.
4. **Review**: Run `pnpm run lint`, `pnpm run typecheck`, and `pnpm test`, then report what is good, issues ranked by severity (`file:line` + why + hint), and the idiomatic pattern. Do not rewrite wholesale.
5. **Repeat** until green; close with a brief recap.

## What the Agent May Still Do
- Run lint, typecheck, tests, and repo/index sync scripts.
- Handle git/CI/README plumbing (micro-atomic commits).
- Write a step only when explicitly asked (`"just write this one"`).
