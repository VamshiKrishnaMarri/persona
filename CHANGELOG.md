# Changelog

All notable changes to this project are documented here.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

_Nothing yet._

## [0.0.0] - 2026-07-11

### Added — Milestone 1: Engineering Foundation

- **Monorepo** using Turborepo + pnpm workspaces.
- **`apps/api`** — NestJS application that boots and serves `GET /api/health`,
  with bounded, empty feature-module seams (Auth, Users, Media, Wardrobe,
  Recommendations, Memory, Context, Persona Core, Notifications, Analytics),
  fail-fast environment validation, and a lazy Prisma data-access layer.
- **`apps/mobile`** — Expo / React Native app that boots, with monorepo-aware
  Metro, NativeWind, React Navigation, and TanStack Query wired.
- **Packages** — `ui`, `shared`, `types`, `config`, `eslint-config`, `tsconfig`,
  each with a single, documented responsibility.
- **Database** — Prisma + PostgreSQL configured; minimal `User` model
  demonstrating UUID, audit-timestamp, and soft-delete conventions.
- **Tooling** — strict TypeScript, flat ESLint (no `any`), Prettier, Husky,
  lint-staged, and commitlint (Conventional Commits).
- **CI** — GitHub Actions running format-check, lint, typecheck, and build.
- **Infrastructure** — docker-compose for local Postgres + Redis; production
  Dockerfile for the API.
- **Documentation** — `docs/0001`–`docs/0013`, ADRs, and RFC/ADR templates.
- **Governance** — issue/PR templates, CODEOWNERS, Dependabot, label taxonomy,
  and repository policy documents.

No business features are included in this milestone by design.

[Unreleased]: https://github.com/VamshiKrishnaMarri/persona/compare/v0.0.0...HEAD
[0.0.0]: https://github.com/VamshiKrishnaMarri/persona/releases/tag/v0.0.0
