# 0010 — Security & Privacy

Status: Living document · Milestone: M0 (Engineering Foundation)

Persona models intimate personal data — photos, body profile, habits,
relationships. Privacy is a product requirement, not a compliance afterthought.
This document defines the privacy posture, image handling, secrets management,
auth posture, and a threat-model checklist. It is written for GDPR-style
compliance readiness even before a global launch.

## Privacy-first principles

- **Minimum data.** We collect only what a feature needs to work, and we
  document why each field exists (see [0004](./0004-database.md)).
- **Explicit consent.** Sensitive capture — camera/photos, location, calendar —
  requires an explicit, revocable grant. Consent state is recorded.
- **The person owns their data.** Full export and full erasure are supported on
  request (see "Data-subject rights").
- **Least privilege everywhere.** Every credential, token, and permission is
  scoped to the narrowest need.
- **No secrets on the client.** The mobile app never holds provider keys; only
  `EXPO_PUBLIC_*` values ship to the device.

## Image handling

Images are the most sensitive asset and get the strictest handling. They live in
**Cloudflare R2**; the database stores references only, never bytes (see
`WardrobeImage` in [0004](./0004-database.md)).

- **Signed URLs.** Uploads and downloads use short-lived, single-purpose signed
  URLs issued by the Media module. The client PUTs/GETs directly to R2; image
  bytes never transit the API. URLs expire quickly and are scoped to one object.
- **Minimal permissions.** R2 credentials are server-side only and scoped to the
  Persona bucket. The client receives a signed URL, never a credential.
- **Encryption.** Data in transit is TLS everywhere. Objects are encrypted at
  rest; where a photo is used to derive structured data, we retain the derived
  data and apply the erasure workflow to the source image per retention policy.
- **Explicit consent.** Camera/photo-library access is requested with a clear
  purpose string and is revocable in settings.
- **Content isolation.** Object keys are namespaced per user
  (`wardrobe/<userId>/…`) so access checks are simple and leaks are contained.

## Data-subject rights (GDPR-style)

Persona is built for erasure and export from day one (see the erasure design in
[0004](./0004-database.md)):

- **Erasure.** A verified "delete my data / account" request soft-deletes
  immediately (data disappears from the product) and enqueues a background
  hard-delete job (BullMQ) that cascades a physical delete across all tables and
  purges the user's R2 objects within the retention window — finalized in
  [RFC 0001](./rfc/0001-data-retention-and-erasure.md) (Accepted): 30-day grace
  with hard-delete at day 30, 7-day PITR. Derived data
  (`StyleProfile`, `PersonaMemory`, context/provider blobs) is treated as
  personal data and included.
- **Export.** A user can request a machine-readable export of their data.
- **Auditability.** The erasure job is idempotent and records a tamper-evident
  proof that erasure occurred, without retaining the erased content.
- **Consent ledger.** Grants and revocations (camera, location, calendar,
  analytics) are recorded and honored.

## Secrets management

- **Env only, never committed.** All secrets are supplied via environment
  variables. `.env` is git-ignored; `.env.example` documents the shape with no
  values. No secret ever lands in the repo, in client code, or in logs.
- **Validated at boot.** The server validates its environment against the zod
  schema in `@persona/config` and **fails fast** if a required secret is missing
  or malformed (see [0006](./0006-backend.md)). `undefined` never leaks to
  runtime.
- **Scoped per sprint.** Only variables needed to boot are required in M0;
  provider secrets (AI keys, R2, Sentry DSN, FCM) enter the schema in the sprint
  that consumes them, so an unconfigured future feature cannot be half-enabled.
- **Production secrets** live in the platform's secret store (Railway / Neon
  managed config), never in files.

## Auth & session posture

Full authentication is delivered in Sprint 2 (see [0011](./0011-roadmap.md));
the posture is:

- Bearer-token sessions over TLS; the **Auth** module is the sole issuer and
  validator, and guards protected routes.
- Tokens are short-lived with refresh; revocation is supported.
- Passwords (if used) are hashed with a modern KDF; third-party identity is
  supported via provider IDs on `User`.
- Authorization is per-user ownership: a request may only touch rows it owns.
  Object keys and UUIDs are non-guessable, but access is still checked, never
  assumed from obscurity.

The concrete token format, lifetimes, and refresh flow are specified in the
Sprint 2 auth design.

## Threat-model checklist

A living checklist applied in design and review. It is not exhaustive; it is the
baseline every feature is measured against.

| Area                  | Control                                                                                   |
| --------------------- | ----------------------------------------------------------------------------------------- |
| Transport             | TLS everywhere; HSTS in production; no plaintext endpoints.                               |
| Input                 | Global `ValidationPipe` + zod contracts; unknown fields stripped; no `any` at boundaries. |
| AuthN                 | Central Auth module; short-lived tokens; refresh + revocation.                            |
| AuthZ                 | Per-user ownership checks on every resource; no cross-user access.                        |
| Secrets               | Env-only, git-ignored, validated at boot, in platform secret store for prod.              |
| Object storage        | Signed, short-lived, single-object URLs; per-user key namespaces; no client credentials.  |
| PII / erasure         | Soft delete + auditable hard-delete job; export; consent ledger.                          |
| Injection             | Prisma parameterized queries; no string-built SQL.                                        |
| Logging               | No secrets or raw PII in logs; errors to Sentry with scrubbing.                           |
| Dependencies          | Locked stack; each addition justified/ADR'd; lockfile committed; supply-chain reviewed.   |
| Rate limiting / abuse | Applied at the edge and on `POST /agent` (cost-bearing) as providers wire in.             |
| Client                | No secrets on device; only `EXPO_PUBLIC_*`; consent-gated native permissions.             |

## Reporting a vulnerability

Responsible disclosure is described in the repository's
[`SECURITY.md`](../SECURITY.md). Report privately to `security@persona.app`; do
not open a public issue for security matters.
