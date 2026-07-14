# 0017 — Error Handling

Status: Living document · Milestone: M0 (Engineering Foundation)

**Architecture and conventions.** M0 ships the primitives this strategy is built
on — the `DomainError` hierarchy and the `Result` type in `@persona/shared`, and
the stable error codes in [0009](./0009-api.md) — but **no global exception
filter, retry layer, or transport mapping is wired yet**. This document defines
the complete strategy so error handling is uniform from the first real endpoint
(Auth, Sprint 2), not invented per-module.

The governing rule, already locked ([0009](./0009-api.md), [0001](./0001-foundation.md)
principle 13 "no magic"): **the domain expresses failure in domain terms; the
transport layer maps those to HTTP. The domain never imports transport
concerns, and clients branch on stable `code`s, never on messages.**

---

## 1. The two failure channels

Persona uses **two** deliberate mechanisms, and the choice between them is a rule,
not a preference:

| Channel                                     | When                                                                                                            | Shape                                           |
| ------------------------------------------- | --------------------------------------------------------------------------------------------------------------- | ----------------------------------------------- |
| **`Result<T, E>`** (from `@persona/shared`) | Expected, recoverable outcomes at a service boundary where a typed failure is clearer than a throw ("no magic") | `{ ok: true, value }` \| `{ ok: false, error }` |
| **Thrown errors**                           | Truly exceptional / unrecoverable, and the framework edge (controllers, pipes) where Nest expects throws        | `throw new SomeDomainError(...)`                |

Guidance: prefer `Result` for domain logic that a caller must branch on (e.g.
"item not found for this user"); throw for programmer errors, invariant
violations, and at the HTTP edge where the **global exception filter** (§6) turns
a thrown error into a response. A `Result` that bubbles to the edge unhandled is
converted to a thrown error there — never leaked as a raw union to the client.

---

## 2. Error taxonomy

All errors descend conceptually from two roots: **expected** (the caller could
reasonably hit this; usually 4xx) and **unexpected** (a bug or a dependency
failure; usually 5xx). Every error carries a **stable, machine-readable `code`**.

### 2.1 Domain errors — `@persona/shared/errors.ts`

The base class exists today:

```ts
class DomainError extends Error {
  readonly code: string;
}
```

M0 ships `DomainError`, `NotFoundError` (`NOT_FOUND`), `ForbiddenError`
(`FORBIDDEN`). The **planned full hierarchy** (added as the codes in
[0009](./0009-api.md) become reachable — an additive change, not a rewrite):

| Class                  | `code`                | HTTP | Meaning                                                |
| ---------------------- | --------------------- | ---- | ------------------------------------------------------ |
| `ValidationError`      | `VALIDATION_FAILED`   | 400  | Input failed schema/semantic validation                |
| `UnauthenticatedError` | `UNAUTHENTICATED`     | 401  | No/invalid session                                     |
| `ForbiddenError` ✅    | `FORBIDDEN`           | 403  | Authenticated but not allowed (ownership check failed) |
| `NotFoundError` ✅     | `NOT_FOUND`           | 404  | Resource missing **or soft-deleted**                   |
| `ConflictError`        | `CONFLICT`            | 409  | State conflict (duplicate, version race)               |
| `DomainError` (base)   | `INTERNAL` (fallback) | 500  | Unmapped domain failure                                |

Codes are **additive and stable**; an existing code is never repurposed
([0009](./0009-api.md)). New domains add new subclasses, not new meanings for old
codes.

> Not every code has a domain-error class. **`RATE_LIMITED` (429)** originates
> from the throttler (`@nestjs/throttler`), not a `DomainError`; the global filter
> normalises the framework's 429 to that stable code (docs/0010-security.md).

### 2.2 Validation errors

- **Two layers, one code.** Transport-level validation is the global
  `ValidationPipe({ whitelist: true, transform: true })` ([0006](./0006-backend.md));
  domain/semantic validation uses **zod** schemas (the same schemas that define
  contracts in `@persona/shared`). Both surface as `VALIDATION_FAILED` (400).
- **`details` carries the specifics.** Field-level problems go in the response
  `error.details` (array of `{ path, message }`), so clients can render
  per-field errors without parsing prose.
- **No `any` at boundaries** ([0001](./0001-foundation.md) principle 7): untyped
  input is validated into a typed shape before it reaches domain code.

### 2.3 Infrastructure errors

Failures of our own dependencies (Postgres, Redis, R2). Examples: connection
lost, pool exhausted, migration mismatch, queue unavailable.

- Mapped to **`INTERNAL` (500)** at the edge (never leak driver messages).
- **Reported to Sentry** ([0015](./0015-observability.md)).
- **Retried** where the operation is idempotent and the failure is transient
  (§5). A Prisma `P2025` (record not found) becomes a `NotFoundError`; a
  unique-constraint `P2002` becomes a `ConflictError` — Prisma error-code mapping
  lives in a single infra adapter, not scattered across modules.

### 2.4 AI provider errors — the special case

AI is the riskiest dependency (paid, slow, flaky, rate-limited), so it has its
own handling, centralised in the **AI Gateway** ([0007](./0007-ai.md)):

| Provider failure           | Gateway behaviour                                             | If all providers fail                                               |
| -------------------------- | ------------------------------------------------------------- | ------------------------------------------------------------------- |
| Timeout                    | Fail over to next provider in the capability's fallback chain | `AiUnavailableError` → `INTERNAL` (500) or a typed `AI_UNAVAILABLE` |
| Rate limit (429)           | Back off, then fail over                                      | as above                                                            |
| Transient 5xx              | Retry once, then fail over                                    | as above                                                            |
| **Unsupported capability** | **Fail fast, typed error — never a silent fallback**          | `AI_CAPABILITY_UNSUPPORTED` (500/501)                               |
| Malformed/unsafe output    | Reject; treated as provider error                             | as above                                                            |

Two retry scopes compose without duplicating ([0014](./0014-event-architecture.md)):
the **gateway** fails over _between providers within one attempt_; the **queue**
retries the _whole job_. A user-facing `prepare_my_day` that exhausts all
providers returns a clean typed error and a graceful UI state — never a stack
trace or a partial answer.

### 2.5 Storage errors (R2 / media)

- Signed-URL generation failure → `INTERNAL`; the client never talks to R2
  credentials, only to short-lived signed URLs ([0010](./0010-security.md)).
- Upload/download happen **client↔R2 directly**; failures there are surfaced to
  the client by R2's own status and handled in the mobile upload flow (retry with
  a fresh signed URL). The API is not in the byte path.
- A missing/omitted object referenced by a `WardrobeImage` → `NotFoundError`.

### 2.6 Network errors (client side)

Handled in the mobile app, not the API ([0005](./0005-mobile.md)):

- TanStack Query owns retry/backoff for reads (default `retry: 1`, tuned per
  query); mutations are structured for retry with idempotency keys.
- The client branches on the response `error.code`, maps to a friendly message,
  and preserves an **offline-ready** posture (cached last answer remains visible).

---

## 3. Standard API error envelope

Every non-2xx API response — from any layer — has exactly this shape
([0009](./0009-api.md)):

```jsonc
{
  "error": {
    "code": "VALIDATION_FAILED", // stable, machine-readable; clients branch on this
    "message": "Request validation failed.", // human-readable, safe to surface, never sensitive
    "details": [
      // optional, code-specific structured context
      { "path": "payload.date", "message": "Expected ISO-8601 date" },
    ],
    "requestId": "uuid", // ties the error to logs/Sentry (0015)
  },
}
```

Rules:

- `message` is **safe** — no secrets, no internal identifiers, no driver text.
- `details` is **optional and structured** — never a dumped exception.
- `requestId` is **always present** so a user-reported error maps to exact logs.
- The HTTP status matches the code per the table in §2.1. Success responses never
  carry an `error` key.

---

## 4. Global exception strategy

A single **`AllExceptionsFilter`** (Nest global exception filter, registered in
`main.ts` alongside the existing global pipe) is the **only** place errors become
HTTP responses:

1. **`DomainError`** → map `code` → HTTP status (§2.1); serialise the envelope.
   Not reported to Sentry (expected).
2. **Nest `HttpException`** (e.g. from the ValidationPipe) → normalise into the
   envelope with the right code (`VALIDATION_FAILED`, etc.).
3. **Unknown/`Error`** → `INTERNAL` (500), generic safe message, **full detail to
   logs + Sentry** ([0015](./0015-observability.md)), `requestId` returned so the
   opaque 500 is still traceable.

Benefits: every response is uniform; no controller writes ad-hoc error JSON;
Sentry reporting is decided in one place; the domain stays transport-free. The
same filter (or its serialiser) is reused by workers so job failures log
identically.

---

## 5. Retry policy (summary)

Detailed per-queue policy is in [0014 §6](./0014-event-architecture.md). Summary:

| Layer                       | Retries what             | Policy                                                                                                        |
| --------------------------- | ------------------------ | ------------------------------------------------------------------------------------------------------------- |
| **AI Gateway**              | provider calls           | fail over across the capability's provider chain; per-provider timeout + limited retry ([0007](./0007-ai.md)) |
| **BullMQ jobs**             | whole async jobs         | 3–5 attempts, exponential backoff + jitter, dead-letter on exhaustion                                         |
| **Prisma/infra**            | idempotent transient ops | small bounded retry on known-transient codes only                                                             |
| **Mobile (TanStack Query)** | reads/mutations          | `retry: 1` default, tuned per query; mutations idempotent                                                     |

**Never retry** non-idempotent operations without an idempotency key, and never
retry a `VALIDATION_FAILED`/`FORBIDDEN`/`NOT_FOUND` (retrying a 4xx just repeats
the same failure).

---

## 6. Anti-patterns (rejected)

- ❌ Returning `200` with an `error` body ("SOAP-style"). HTTP status must be
  honest.
- ❌ Leaking exception messages / stack traces / SQL to clients.
- ❌ Catch-and-swallow without logging (except telemetry, which self-reports).
- ❌ Branching client logic on `message` strings instead of `code`.
- ❌ Bare `throw new Error('...')` in domain code — use a typed `DomainError`.
- ❌ Per-module bespoke error JSON — the envelope is universal.

---

## 7. Explicit non-deliverables (M0)

- No global exception filter is registered yet.
- Only `DomainError`/`NotFoundError`/`ForbiddenError` exist; the rest of the
  hierarchy is added as its codes become reachable.
- No retry layer, no Sentry wiring (see [0015](./0015-observability.md)).

The filter + the first hierarchy expansion land in **Sprint 2** with the first
real endpoints and reference this document.

---

## Related documents

- [0009 — API](./0009-api.md) · the error codes and envelope (the contract)
- [0007 — AI](./0007-ai.md) · gateway fallback and typed AI failures
- [0014 — Event Architecture](./0014-event-architecture.md) · job retry & dead-lettering
- [0015 — Observability](./0015-observability.md) · what is reported vs. swallowed
- [0010 — Security](./0010-security.md) · never leak secrets/PII in errors
- `@persona/shared` · `result.ts`, `errors.ts` (the M0 primitives)
