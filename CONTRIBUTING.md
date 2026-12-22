# Contributing & GitHub Workflow Guidelines

## Branching Strategy
- `main` — Production-ready, reviewed code. Never commit unreviewed changes directly when working in a team.
- `feature/<topic>` — New features (e.g. `feature/playwright-e2e-tests`).
- `fix/<topic>` — Bug fixes (e.g. `fix/ticket-status-validation`).
- `hotfix/<topic>` — Urgent production fixes.

## Conventional Commit Format
Use clear, scoped commit messages:
- `feat(auth): implement password reset flow`
- `fix(tickets): prevent invalid workflow status transition`
- `test(e2e): add Playwright Kanban drag-and-drop test`
- `refactor(api): optimize ticket eager loading`
- `docs(readme): update environment setup guide`

## Pull Request Checklist
Every Pull Request targeting `main` should include:
1. Summary of what was implemented or fixed.
2. Related WorkSphere Ticket ID (e.g. `WS-101` or `E2E-66`) in branch/PR title.
3. List of modified modules/files and any Alembic migration revisions.
4. Screenshots or screen recordings for UI changes.
5. Verification results (`tsc --noEmit`, `eslint`, `playwright test`, backend checks).
6. Known limitations or follow-up items (if any).
