# 0012 — Development

Status: Living document · Milestone: M0 (Engineering Foundation)

This is the developer guide: how to get the repository running, how the task
graph works, how environment and commits are managed, and how work flows from
branch to merge. A new engineer should be productive after this page.

## Prerequisites

| Tool    | Version     | Notes                                                      |
| ------- | ----------- | ---------------------------------------------------------- |
| Node.js | `>=20.11.0` | Pinned in `.nvmrc`. Use `nvm use`.                         |
| pnpm    | `9.15.9`    | Do not install globally — use corepack.                    |
| Docker  | recent      | For local Postgres + Redis via `infra/docker-compose.yml`. |
| Git     | recent      | Conventional Commits enforced by hooks.                    |

## Setup

```bash
# 1. Use the pinned Node version
nvm use                      # reads .nvmrc (20.11.0)

# 2. Activate the pinned pnpm via corepack
corepack enable

# 3. Install all workspace dependencies
pnpm install

# 4. Create your local environment file
cp .env.example .env         # fill in as needed; M0 needs no secrets

# 5. Start local infrastructure (Postgres + Redis)
docker compose -f infra/docker-compose.yml up -d

# 6. Run everything (API + Expo) via Turborepo
pnpm dev
```

`pnpm dev` runs `turbo run dev`, which starts **both** the NestJS API
(`nest start --watch`) and the Expo app (`expo start`) in parallel. The API
serves `http://localhost:3000/api` (health at `/api/health`); Expo prints its
dev server URL/QR code.

Local infra defaults (from `.env.example` / `docker-compose.yml`):

- Postgres: `postgresql://persona:persona@localhost:5432/persona`
- Redis: `redis://localhost:6379`

Application processes run on the host for fast iteration; only stateful backing
services are containerized. Production uses Neon (Postgres) and managed Redis.

## Turborepo task graph

Tasks are defined in `turbo.json`. The core rule: build-like tasks depend on
their dependencies being built first (`^build`), so packages are always compiled
before the apps and packages that consume them.

| Task        | `dependsOn` | Notes                                              |
| ----------- | ----------- | -------------------------------------------------- |
| `build`     | `^build`    | Outputs `dist/**`, `.expo/**`, `build/**`. Cached. |
| `dev`       | —           | `cache: false`, `persistent: true`. Long-running.  |
| `lint`      | `^build`    | Depends on upstream builds (types must exist).     |
| `typecheck` | `^build`    | No outputs; relies on built package types.         |
| `test`      | `^build`    | Outputs `coverage/**`.                             |
| `clean`     | —           | `cache: false`.                                    |

`globalDependencies` includes `.env` and `packages/tsconfig/**`, so changing
either invalidates caches. `globalEnv` includes `NODE_ENV`.

Common commands (root `package.json`):

```bash
pnpm build       # turbo run build
pnpm dev         # turbo run dev  (API + Expo)
pnpm lint        # turbo run lint
pnpm typecheck   # turbo run typecheck
pnpm test        # turbo run test
pnpm format      # prettier --write
pnpm clean       # turbo run clean + remove node_modules
```

## Environment strategy

- **One root `.env`.** The API reads `.env` and `../../.env` (workspace root);
  `.env.example` is the documented template. `.env` is git-ignored.
- **Validated by `@persona/config`.** The zod schema in
  `packages/config/src/env.ts` is the authoritative definition; the app fails
  fast at boot on anything missing or malformed (see [0006](./0006-backend.md)).
- **Never commit secrets.** Only `EXPO_PUBLIC_*` values reach the client. Add
  new variables to the schema in the sprint that consumes them (see
  [0010](./0010-security.md)).

## Commit conventions

**Conventional Commits**, enforced by **commitlint** on the `commit-msg` hook
(`commitlint.config.cjs`). Format:

```
<type>(<scope>): <subject>
```

Allowed scopes (from `commitlint.config.cjs`):

| Group         | Scopes                                                         |
| ------------- | -------------------------------------------------------------- |
| Apps          | `mobile`, `api`                                                |
| Packages      | `ui`, `shared`, `types`, `config`, `eslint-config`, `tsconfig` |
| Cross-cutting | `docs`, `infra`, `ci`, `deps`, `repo`, `release`               |

Examples:

```
feat(api): add prepare_my_day intent handler
fix(mobile): correct safe-area padding on home screen
docs(docs): document the hybrid API model
chore(deps): bump expo to 52.0.1
```

`body-max-line-length` is disabled, so bodies may wrap naturally. Use the body
to explain _why_; the subject says _what_.

### Pre-commit

The `pre-commit` hook (Husky) runs **lint-staged**:

- `*.{ts,tsx}` → `eslint --fix` then `prettier --write`
- `*.{js,jsx,json,md,yml,yaml}` → `prettier --write`

Only staged files are processed, so commits stay fast. Husky is installed via
the root `prepare` script on `pnpm install`.

## Branching & PR flow

- **Branch** off the default branch; never commit business changes directly to
  it. Branch names follow the commit type/scope, e.g.
  `feat/api-prepare-my-day`.
- **Small, reviewable commits** (principle 10 in [0001](./0001-foundation.md)).
- **Open a PR** describing what and why, linking any issue/RFC.
- **A PR must, before merge:**
  - compile (`pnpm build`),
  - pass lint (`pnpm lint`) and typecheck (`pnpm typecheck`),
  - pass tests (`pnpm test`),
  - update the docs it affects (documentation before/with code).
- **Never silently change** architecture, dependencies, or principles — those go
  through an RFC/ADR (see [0013](./0013-rfcs.md)).
- **Review norms** are in [`CONTRIBUTING.md`](../CONTRIBUTING.md).

CI (GitHub Actions) runs the same build/lint/typecheck/test gates on every PR.

## Testing layout

The test **structure** exists in M0; business tests arrive with business logic.

| Layer       | Where                                | Tooling                               |
| ----------- | ------------------------------------ | ------------------------------------- |
| Unit        | co-located with source (`*.spec.ts`) | Jest (API), RN test tooling (mobile). |
| Integration | per module, against a test database  | Jest + Prisma test schema.            |
| E2E         | app-level flows                      | Nest e2e (API), Expo/RN e2e (mobile). |

Design-for-test is a principle, not an afterthought: services depend on injected
interfaces (e.g. `IAiGateway`), env parsing takes its source as an argument, and
the domain is free of transport concerns — so units test without heavy setup
(see [0001](./0001-foundation.md), principle 14).
