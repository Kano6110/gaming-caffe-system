# Gaming Cafe development guide

Read docs/PROJECT_PLAN.md and docs/PROGRESS.md before starting. Preserve README.md and the existing architecture and database notes. Check the current code and Git status before updating progress. Distinguish source evidence from tested behavior.

- Work one phase at a time. A1 is limited to admin/. Obtain approval before implementation following this inspection and before changing server/ or launcher/ during A1.
- Explain unfamiliar technologies before introducing them. Prefer small, readable changes that reuse existing components.
- Keep the backend authoritative for balances, sessions and computer status. Keep mock data separate from live operations.
- Never expose secrets or credentials. Preserve local edits. Do not delete existing files, reset Git, create worktrees or reinstall dependencies unnecessarily. Ask before committing or pushing.
- From admin/ run .\node_modules\.bin\tsc.cmd --noEmit for TypeScript checks. Verify visual and interactive changes in Electron separately. Record checks, limitations and the next step in docs/PROGRESS.md.