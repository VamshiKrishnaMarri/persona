# ADR 0007 — Sprint 2 dependency baseline and DTO validation approach

Status: Accepted
Date: 2026-07-14
Deciders: Founding engineering team

## Context

Sprint 2 (Auth + Users) and the shared infrastructure need capabilities the M1
foundation deliberately left out: password hashing, signed tokens, structured
logging, a Redis client, an S3-compatible storage client for Cloudflare R2,
HTTP hardening, and a mobile test runner. Governance ([0013](../0013-rfcs.md))
requires that dependency additions be **recorded and justified, never silent**,
and the M1 review left the **DTO validation strategy** (zod vs class-validator)
open (debt T3).

"Better Auth" was considered for the auth surface and **rejected** (see
[Consequences]) — it is a new framework that conflicts with the locked stack,
owns its own schema, and bypasses the repository pattern (ADR
[0006](./0006-repository-ports-and-prisma-adapters.md)). Auth is built
NestJS-native, as [0010](../0010-security.md) documents.

## Decision

**1. Adopt the following dependency baseline** (approved; each maps to an already
documented concern — no new _frameworks_, only libraries within the locked
ecosystem):

| Package(s)                                                                                                  | Concern                                                                                                                      | Doc                                                                |
| ----------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------ |
| `@nestjs/jwt` (pinned `^10` for Nest 10)                                                                    | Signed access tokens                                                                                                         | [0010](../0010-security.md)                                        |
| `@node-rs/argon2`                                                                                           | Password hashing (Argon2id, modern KDF; prebuilt binaries, no native build)                                                  | [0010](../0010-security.md)                                        |
| `@nestjs/throttler`                                                                                         | Rate limiting (auth + future `POST /agent`)                                                                                  | [0010](../0010-security.md), [0019](../0019-performance-budget.md) |
| `helmet`                                                                                                    | Secure HTTP headers                                                                                                          | [0010](../0010-security.md)                                        |
| `nestjs-pino` + `pino` + `pino-http` (+ `pino-pretty` dev)                                                  | Structured logging + correlation IDs                                                                                         | [0015](../0015-observability.md)                                   |
| `ioredis`                                                                                                   | Redis client (cache, session lookups; BullMQ later)                                                                          | [0018](../0018-caching-strategy.md)                                |
| `@aws-sdk/client-s3` + `@aws-sdk/s3-request-presigner`                                                      | Cloudflare R2 (S3-compatible) signed URLs — storage **abstraction** now, Media slice later                                   | [0010](../0010-security.md)                                        |
| `jest`, `jest-expo` (pinned `~52` to match Expo SDK 52), `react-test-renderer`, `@types/jest` (dev, mobile) | Mobile test runner (closes review risk R1). `@testing-library/react-native` is deferred to the first component-render tests. | M1 review                                                          |
| `@types/express@^4` (dev, replaces `^5`)                                                                    | Match NestJS 10's Express 4 runtime (review DEP1)                                                                            | M1 review                                                          |

**2. DTO validation uses `class-validator` + `class-transformer`** (already in the
stack; they drive the existing global `ValidationPipe({ whitelist, transform })`
in `main.ts`). We do **not** add `nestjs-zod` now. `zod` remains the tool for
env/config and shared runtime contracts (`@persona/config`, `@persona/shared`);
`class-validator` is the tool for HTTP DTOs. Unifying on zod is still tracked
(debt T3) and, if pursued, will get its own ADR before it proliferates.

**3. Auth token/hash strategy** (fixing the mechanics ADR
[0005](./0005-session-and-consent-entities.md) deferred to "the Sprint 2 auth
design"): short-lived **JWT access tokens** (`@nestjs/jwt`) + **opaque refresh
tokens** persisted only as `Session.refreshTokenHash` (Argon2id hash), enabling
server-side revocation. Passwords hashed with Argon2id (`@node-rs/argon2`).

## Consequences

**Easier**

- Auth, logging, Redis, R2, and hardening are implementable today without ad-hoc
  choices; each library is the conventional, well-maintained pick for its concern.
- Using the already-present `class-validator` avoids introducing a second
  validation system mid-slice and keeps the existing `ValidationPipe` meaningful.
- `@node-rs/argon2` avoids native-compilation flakiness (`node-gyp`) in dev/CI.

**Harder / obligations**

- Two validation libraries coexist by domain (zod for contracts/env,
  class-validator for DTOs). Accepted deliberately and time-boxed by T3; the
  boundary is clear (contract vs. transport).
- New deps must be reflected in `.env` schema (JWT/R2/log vars) and the Dockerfile
  install stays lean (`@aws-sdk` is tree-shaken; only what R2 needs is imported).
- Adds to the GDPR erasure surface (sessions, R2 objects) — already covered by
  [0014](../0014-event-architecture.md)/[0018](../0018-caching-strategy.md).

**Rejected: Better Auth.** A capable framework, but it (a) is a new framework
against the locked stack and the "no new frameworks" rule, (b) owns its own
`user`/`session`/`account` schema that conflicts with our persistence conventions
and ADR 0005, and (c) mounts its own handler, bypassing the repository/port
pattern (ADR 0006) and the "Auth is the sole issuer/validator" posture
([0010](../0010-security.md)). Building auth from small, replaceable libraries is
more consistent with "everything replaceable" ([0001](../0001-foundation.md)).

**Rejected: `nestjs-zod` right now.** Attractive for a single validation model,
but adding it mid-slice would create churn and a third moving part before auth
even lands. Deferred, not dismissed (T3).
