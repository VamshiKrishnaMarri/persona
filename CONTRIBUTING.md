# Contributing to Persona

Thanks for contributing. This repo is built to a high standard so that it scales
to a large team — please read this before your first PR. The philosophy is in
[`docs/0001-foundation.md`](docs/0001-foundation.md); the day-to-day workflow is
in [`docs/0012-development.md`](docs/0012-development.md).

## Getting set up

```bash
corepack enable
pnpm install
cp .env.example .env
docker compose -f infra/docker-compose.yml up -d
pnpm dev
```

## Ground rules

1. **Documentation before code.** Non-trivial work updates or adds a doc in the
   same PR.
2. **Small, reviewable commits and PRs** (Engineering Principle #10). Prefer a
   stack of focused PRs over one large one.
3. **Every PR stays green.** `pnpm lint`, `pnpm typecheck`, and `pnpm build`
   must pass. CI enforces this.
4. **Never change architecture, dependencies, or principles silently.** A new
   dependency, a module boundary change, or a deviation from a principle
   requires an ADR (`docs/adr/`) or RFC (`docs/rfc/`) and a call-out in the PR.
   See [`docs/0013-rfcs.md`](docs/0013-rfcs.md).
5. **Strict TypeScript, no `any`.** The lint config enforces it.

## Branching & commits

- Branch off `main`: `feat/<short-slug>`, `fix/<short-slug>`, `chore/<slug>`.
- Commit messages follow **Conventional Commits**, enforced by commitlint:

  ```
  <type>(<scope>): <summary>
  ```

  Types: `feat`, `fix`, `docs`, `chore`, `refactor`, `test`, `ci`, `build`,
  `perf`, `style`, `revert`.
  Scopes: `mobile`, `api`, `ui`, `shared`, `types`, `config`, `eslint-config`,
  `tsconfig`, `docs`, `infra`, `ci`, `deps`, `repo`, `release`.

  Example: `feat(api): add signed-url media upload`

## Opening a pull request

- Fill in the PR template, including the **Architecture / dependency notes**
  section.
- Link the issue it closes.
- Describe **how you verified** the change — not just that it compiles.
- A CODEOWNER review is required (see [`.github/CODEOWNERS`](.github/CODEOWNERS)).

## Code review

Reviews are about correctness, clarity, and fit with the architecture — not
taste wars. Be specific and kind. Prefer suggestions over demands. If a
discussion is really about a decision, move it to an ADR/RFC.

By contributing you agree to the [Code of Conduct](CODE_OF_CONDUCT.md).
