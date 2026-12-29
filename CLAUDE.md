# PriorPath

A live app that audits medical bills against public Medicare rules: https://priorpath.vercel.app. Fixed rules decide what is wrong. AI only reads PDF bills and explains findings. A person approves every letter.

`docs/ROADMAP.md` says what to build next and why. `docs/ARCHITECTURE.md`, `docs/RUNBOOK.md`, `docs/SECURITY.md` and `docs/LEARNING.md` hold the rest.

## Run and test

- Python 3.12, Node 22, Postgres 17 on port 5433. `.github/workflows/ci.yml` has the exact test settings. Copy those; tests need no real keys.
- Set up: `pip install -r requirements-dev.txt`, then `npm ci` in `web/`
- Backend: `ruff check .`, `ruff format --check .`, `mypy app evals scripts`, `pytest -q`, `alembic check`
- Scores: `python -m evals.run --n 300 --seed 7`, then `git diff --exit-code evals/results`. CI fails if the committed results change.
- Frontend, in `web/`: `npm run lint`, `npm test`, `npm run build`
- Tests empty the database, so never run them while the dev server is using it.

## Rules that must stay true

- A model never decides that something is a billing error. Only `app/rules/` does.
- Every number in an explanation or an edited letter must be in the evidence.
- Synthetic or public data only. Never a real patient's bill, in the app, tests, training or evals.
- Never commit CPT descriptions or raw CMS files. Only code numbers, dates, limits and rates (`data/reference/SOURCES.md`).
- A new model or data release needs its score recorded first, next to the one it replaces. Keep the old one if the new one is worse, and say so.

## Things that bite

- Bills dated after the last loaded Medicare release get "cannot audit". A new release comes every quarter.
- Every raw download needs the AMA/CMS license accepted by the owner, so ask for the files.
- pdfium is not thread-safe: keep the lock in `app/ingest/pdf.py`.
- Reasoning models spend the output cap on thinking. Check `finish_reason`.
- Vercel serves the UI only with the static settings in `pyproject.toml`. Check a preview deploy before you change them.

## Working here

- Branch, pull request under 20 lines, code review, then merge when CI passes. `main` deploys by itself, so open the live site afterwards.
- One worktree per task, in `.claude/worktrees/`. Remove it after the merge.
- No AI attribution in commits, pull requests, code or docs.
- Never print or ask for keys. The names are in `.env.example`; the values live in Vercel.
- Ask before spending money, publishing a model or dataset, or changing settings on Vercel, Neon, GitHub, HubSpot or AWS.
