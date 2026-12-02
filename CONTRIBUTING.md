# Contributing

## Branches

`main` is the released state. Work is integrated in `develop`. Create one branch per task
from `develop`: `feature/<name>`, `fix/<name>` or `chore/<name>`. Merge through a pull
request after CI passes and a teammate has reviewed it.

## Commits

Use `feat(module): summary` or `fix(module): summary`, for example
`fix(pricing): keep price above the margin floor`.

Never commit `node_modules`, `.venv`, `.env`, `*.db` or model files.

## Code

- Backend layers: routes → controllers → services → repositories. SQL only in repositories.
- Validate every request body and query with zod.
- Responses: `{ data, meta? }` or `{ error: { code, message, details? } }`.
- ML: type hints, pydantic models, pure functions that can be unit tested.
- Frontend: reuse components, handle loading, empty and error states.

Run the tests and linters listed in the README before opening a pull request.
