<div align="center">

# Persona

**An AI-powered Lifestyle Companion.**
Persona helps people prepare for their day with confidence — starting with one
question: _"What should I wear today?"_

</div>

---

> Persona is **not** a wardrobe app. The wardrobe is the first capability of a
> companion that will, over time, understand your identity, style, preferences,
> weather, calendar, habits, memories, and lifestyle. See
> [`docs/0001-foundation.md`](docs/0001-foundation.md).

## Monorepo layout

```
persona/
├── apps/
│   ├── mobile/     Expo + React Native client (thin: expresses intent, renders)
│   └── api/        NestJS backend (owns all orchestration)
├── packages/
│   ├── ui/         Design system: tokens + RN primitives
│   ├── shared/     Runtime contracts: intents, AI Gateway interface, Result/errors
│   ├── types/      Pure, dependency-free domain types
│   ├── config/     Typed env schema (zod) + runtime constants
│   ├── eslint-config/  Shared strict ESLint (flat) config
│   └── tsconfig/   Shared TypeScript base configs
├── docs/           Architecture, product, DB, API, security, roadmap, ADRs/RFCs
├── infra/          Local docker-compose (Postgres + Redis)
└── .github/        CI, templates, CODEOWNERS, Dependabot
```

## Quickstart

Prerequisites: **Node ≥ 20**, **pnpm** (via Corepack), and **Docker** (for local
Postgres/Redis).

```bash
corepack enable                                  # activates the pinned pnpm
pnpm install                                     # install the workspace
cp .env.example .env                             # local configuration
echo "JWT_ACCESS_SECRET=$(openssl rand -base64 48)" >> .env  # required signing secret
docker compose -f infra/docker-compose.yml up -d # start Postgres + Redis
pnpm dev                                          # start the API and the mobile app
```

`pnpm dev` builds the shared packages, then starts the NestJS API
(http://localhost:3000/api) and the Expo dev server together via Turborepo.

Verify the API:

```bash
curl http://localhost:3000/api/health
# {"status":"ok","name":"Persona","version":"v1"}
```

## Workspace scripts

| Command          | Description                                 |
| ---------------- | ------------------------------------------- |
| `pnpm dev`       | Run the API and mobile app (Turborepo)      |
| `pnpm build`     | Build every workspace                       |
| `pnpm lint`      | ESLint across the monorepo                  |
| `pnpm typecheck` | Strict TypeScript check across the monorepo |
| `pnpm format`    | Prettier write                              |
| `pnpm test`      | Run tests (structure only in M0)            |

## Tech stack

**Mobile:** React Native · Expo · TypeScript · React Navigation · TanStack Query
· Zustand · React Hook Form · NativeWind
**Backend:** NestJS · Prisma · PostgreSQL · Redis · BullMQ
**Platform:** Cloudflare R2 · PostHog · Sentry · Firebase (FCM) · Railway · Neon
**Tooling:** pnpm · Turborepo · ESLint · Prettier · Husky · commitlint

The stack is locked; see [`docs/0003-architecture.md`](docs/0003-architecture.md).

## Documentation

Start with [`docs/`](docs/). Highlights:
[Foundation](docs/0001-foundation.md) ·
[Product](docs/0002-product.md) ·
[Architecture](docs/0003-architecture.md) ·
[Database](docs/0004-database.md) ·
[API](docs/0009-api.md) ·
[Development guide](docs/0012-development.md).

## Contributing

Read [`CONTRIBUTING.md`](CONTRIBUTING.md). We use Conventional Commits, small
reviewable PRs, and **never change architecture, dependencies, or principles
silently** — significant decisions are recorded as ADRs/RFCs.

## License

Proprietary — see [`LICENSE`](LICENSE).
