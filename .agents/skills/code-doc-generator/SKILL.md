---
name: code-doc-generator
description: >-
  Generates and audits thorough inline TSDoc/JSDoc documentation for every
  written or modified TypeScript/TSX symbol and keeps README.md in sync.
---

# Code Documentation Generator Playbook

1. Inspect all created/modified files in `git diff`.
2. Add or refine TSDoc/JSDoc (`/** ... */` with `@param`, `@returns`, and `@example` for non-trivial helpers) on every exported `interface`, `type`, `enum`, component, custom hook, constant, and function in `src/`.
3. For UI components, document props and accessibility semantics (`accessibilityRole`, `accessibilityLabel`).
4. Update `README.md` if public screens, scripts, or setup steps changed.
5. Verify with `pnpm run lint` and `pnpm run typecheck`.
