---
trigger: always_on
description: "Delegate verbose CLI runs to cli-runner and multi-file searches to code-search to minimize main-context token usage."
---

# Subagent Delegation (Token Efficiency)

Applies to the primary agent only:
- **Use `cli-runner`** for verbose or multi-step CLI commands (`npm run lint`, `typecheck`, `build`, `test:unit`, `e2e`, Playwright, `sandbox:once`, chained checks). Keep simple one-liners with tiny output (e.g., `git status`) inline to avoid spawn overhead.
- **Use `code-search`** for unknown-location or multi-file codebase/spec searches. Read directly with `read_file` when you already know the exact file path.
- **Reuse idle subagents** via `send_message` for follow-up CLI checks or searches in the same session instead of spawning duplicates.
