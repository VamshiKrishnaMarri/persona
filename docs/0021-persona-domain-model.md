# 0021 — Persona Domain Model

Status: Living document · Milestone: M0 (Engineering Foundation)

This document is the **canonical business vocabulary of Persona**. When any
doc, module name, Prisma model, type, API field, event, or conversation uses a
domain noun, it means what this document says it means — nothing more, nothing
less. Where another document disagrees about _terminology_, this file is the
contract; where it disagrees about _timing_, [`0011-roadmap.md`](./0011-roadmap.md)
wins.

It complements — does not restate — the persistence design in
[`0004-database.md`](./0004-database.md) (physical tables, columns, indexes) and
the module boundaries in [`0006-backend.md`](./0006-backend.md) (who owns what).
This doc is about **meaning and ownership of concepts**, so that fourteen models
and ten modules stay one coherent language.

---

## How to read an entry

Every concept below is defined with the same seven facets:

- **Purpose** — the one thing this concept exists to represent.
- **Responsibilities** — what it is accountable for holding true.
- **Ownership** — the single module that owns its lifecycle and storage
  (per the module-per-feature rule in [0006](./0006-backend.md)). One owner, always.
- **Lifecycle** — how it is created, mutated, and ended.
- **Relationships** — how it connects to other concepts.
- **Allowed modules** — who may touch it, and _how_. The rule from
  [0006](./0006-backend.md) is absolute: **no module reads another module's
  tables.** Cross-module access is through the owning module's service (an
  in-process port), never a shared query.
- **Future evolution** — where the concept is expected to grow, so today's shape
  does not foreclose it.

**Status tags** used below:

| Tag        | Meaning                                                                                                                                                                                      |
| ---------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `MVP`      | Backs the one MVP question; lands Sprints 2–8.                                                                                                                                               |
| `future`   | Documented so architecture accommodates it; not scheduled.                                                                                                                                   |
| `proposed` | A concept the design _implies_ but no entity yet backs. Flagged here as an open modelling question; adding the entity is an RFC (see [Open modelling questions](#open-modelling-questions)). |

> **Persona is a person model, not a wardrobe app** ([0001](./0001-foundation.md)).
> The vocabulary below is deliberately larger and more identity-centric than an
> "outfit picker" would need. The wardrobe nouns are the first slice; the
> identity, style, memory, and context nouns are the reason the architecture
> exists.

---

## The domain at a glance

```mermaid
graph TD
  U[User] --> P[Profile]
  U -.-> BP[BodyProfile]
  U -.-> SP[StyleProfile]
  U --> WI[WardrobeItem]
  WI --> WIMG[WardrobeImage]
  U --> REC[Recommendation]
  REC --> OUT[Outfit]
  OUT -->|OutfitItem| WI
  REC --> RSN[Recommendation Reason]
  REC --> FB[Feedback]
  FB --> PM[PersonaMemory]
  SP -. derived from .-> PM
  U --> EV[Event / Calendar Context]
  CTX[Context Snapshot] --> WS[Weather Snapshot]
  CTX --> EV
  REC -.captures.-> CTX
  U --> NOT[Notification]
  INT[Intent] -->|prepare_my_day| CORE((Persona Core))
  CORE -->|capability request| AIR[AI Response]
```

Solid = persisted ownership relationship. Dotted = derived / referential.
`Intent`, `Context Snapshot`, and `AI Response` are **runtime** concepts (they
flow through orchestration); the rest are **persisted** concepts.

---

## 1. Identity & person

### User `MVP`

- **Purpose** — the account root; the single identity every other concept hangs
  from. The "person" in "person model."
- **Responsibilities** — hold the stable identity (`email`, optional
  `authProviderId`, `status`); be the ownership anchor for authorization ("a
  request may only touch rows it owns", [0010](./0010-security.md)).
- **Ownership** — **Users** module (table `users`). _Authentication_ of a User is
  **Auth**'s job; _the User record_ is **Users**' job. This split is deliberate.
- **Lifecycle** — created at sign-up (Auth verifies identity → Users creates the
  record); soft-deleted on erasure request (`deletedAt`), then hard-deleted by an
  auditable background job ([0004](./0004-database.md), [0014](./0014-event-architecture.md)).
- **Relationships** — 1:1 `Profile`; optional 1:1 `BodyProfile`, `StyleProfile`;
  1:N `WardrobeItem`, `Recommendation`, `PersonaMemory`, `Event`, `Notification`.
- **Allowed modules** — Users owns it. Auth reads identity via the Users service
  during sign-in. Everything else references a User only by `userId`.
- **Future evolution** — multiple auth providers, organization/household grouping
  (relates to `Connection`), account tiers.

### Profile `MVP`

- **Purpose** — the User's declared, editable presentation of self and
  preferences: how they want Persona to address and accommodate them.
- **Responsibilities** — `displayName`, `locale`, `timezone`, and a
  `preferences` JSON (fabrics avoided, colours never worn, comfort constraints).
  These are **stated** preferences (what the user tells us), distinct from
  **derived** taste (`StyleProfile`).
- **Ownership** — **Users** module (1:1 with User, `userId` unique).
- **Lifecycle** — created during onboarding; edited any time via REST `/users`
  (or a `/settings` view over the same data — see
  [Open modelling questions](#open-modelling-questions)); erased with the User.
- **Relationships** — 1:1 User. Read by Context (timezone/locale for weather &
  calendar) and by Persona Core (constraints feed ranking) — through the Users
  service.
- **Allowed modules** — Users (write); Context, Persona Core (read via service).
- **Future evolution** — richer preference taxonomy as lifestyle surfaces grow
  (fragrance, travel); the `preferences` JSON is intentionally schema-light now.

### Body Profile `MVP`

- **Purpose** — the User's physical fit dimensions, used so recommendations fit,
  not just match. Deliberately separated from `Profile` because it is **more
  sensitive** and subject to stricter erasure.
- **Responsibilities** — `heightCm`, `sizes` (JSON per category), `fitPreferences`
  (JSON). Explicit-consent data.
- **Ownership** — **Users** module (optional 1:1 with User).
- **Lifecycle** — created only after explicit consent during/after onboarding;
  editable; erased with the User and independently on consent revocation.
- **Relationships** — 1:1 User; consumed by Persona Core ranking and (future)
  fit-aware sizing.
- **Allowed modules** — Users (write); Persona Core (read via service).
- **Future evolution** — measurement history, avatar/body-scan inputs (backs the
  future **Avatar** / **Virtual Try-On** flags in [0016](./0016-feature-flags.md)).

### Style Profile `MVP`

- **Purpose** — the User's **derived** taste — the "Style DNA." Not stated by the
  user; _learned_ from their wardrobe and feedback. This is the heart of the
  person model.
- **Responsibilities** — `palette`, `silhouettes`, `formalityRange`, `aesthetics`
  (JSON), and a **`confidence`** score so the system knows how sure it is
  (Sprint 5). It is a **projection** of evidence, recomputed as feedback accrues.
- **Ownership** — **Memory** module (optional 1:1 with User). _Not_ Users:
  Style DNA is a learned artefact of the learning loop, which Memory owns.
- **Lifecycle** — first derived in Sprint 5 from the wardrobe; recomputed
  (recompute job, [0014](./0014-event-architecture.md)) whenever `Feedback` or new
  wardrobe signal arrives; erased with the User (derived data is in scope for
  erasure, [0010](./0010-security.md)).
- **Relationships** — 1:1 User; derived from `WardrobeItem` + `PersonaMemory` +
  `Feedback`; read by Persona Core to rank and explain.
- **Allowed modules** — Memory (write); Persona Core (read via service).
- **Future evolution** — per-surface style facets (work vs. weekend vs. travel);
  the `confidence` model becomes multi-dimensional.

---

## 2. Wardrobe

### Wardrobe Item `MVP`

- **Purpose** — one garment the User owns, as a structured record the system can
  reason over.
- **Responsibilities** — `type`, `color`, `material`, `formality` (enum),
  `season`, `condition`, plus usage signal `wearCount` / `lastWornAt`.
- **Ownership** — **Wardrobe** module (table `wardrobe_items`).
- **Lifecycle** — created when vision detection turns an uploaded photo into a
  structured item (Sprint 4), or manually; updated as it is worn; soft-deleted
  when the user removes it.
- **Relationships** — N:1 User; 1:N `WardrobeImage`; M:N `Outfit` via `OutfitItem`.
- **Allowed modules** — Wardrobe (write). **Wardrobe must not call AI directly**
  ([0006](./0006-backend.md)); detection is orchestrated by Persona Core, which
  writes results back through the Wardrobe service. Recommendations reads the
  wardrobe **through the Wardrobe service**, never its tables.
- **Future evolution** — provenance (purchased where/when), care instructions,
  cost-per-wear analytics.

### Wardrobe Image `MVP`

- **Purpose** — a reference to the stored photo bytes for a wardrobe item.
  **The database holds references, never bytes** ([0004](./0004-database.md),
  [0010](./0010-security.md)).
- **Responsibilities** — `storageKey` (R2 object key, namespaced
  `wardrobe/<userId>/…`), `contentType`, `width`, `height`, `processedAt`, and
  `detectionMeta` (JSON emitted by vision AI).
- **Ownership** — **Media** module owns the R2 object and the reference lifecycle;
  the FK lives against `WardrobeItem`. Media issues signed URLs; **Media must not
  interpret image content** — interpretation is vision, invoked by Persona Core.
- **Lifecycle** — reference created when a signed upload completes
  (`PhotoUploaded`); `processedAt`/`detectionMeta` filled after `WardrobeAnalyzed`;
  R2 object purged during hard-delete erasure.
- **Relationships** — N:1 WardrobeItem.
- **Allowed modules** — Media (write reference + object); Wardrobe/Persona Core
  read the reference via service; the client uses signed URLs to fetch bytes
  directly from R2.
- **Future evolution** — multiple angles per item, derived thumbnails, on-device
  pre-processing.

---

## 3. Recommendation & explanation

### Recommendation `MVP`

- **Purpose** — the system's answer to "What should I wear today?" for one User,
  for one day — the MVP's central artefact.
- **Responsibilities** — `date`, a **`contextSnapshot`** (JSON capturing the
  weather/calendar/habits used — so an answer is reproducible and explainable),
  `rationale`, `status` (`proposed` / `accepted` / `rejected`), and
  `providerMeta` (which AI provider/model served it — observability, never
  user-facing).
- **Ownership** — **Recommendations** module (table `recommendations`).
- **Lifecycle** — created when Persona Core completes a `prepare_my_day`
  orchestration (`RecommendationGenerated`); transitions `proposed → accepted |
rejected` on feedback; retained for learning; erased with the User.
- **Relationships** — N:1 User; 1:1 `Outfit`; 1:N `Feedback`; embeds a frozen
  `Context Snapshot`; carries a `Recommendation Reason`.
- **Allowed modules** — Recommendations (write). **Recommendations does not decide
  _how_ to build a recommendation** — that is Persona Core's orchestration. It
  stores the result and owns the feedback surface.
- **Future evolution** — multiple candidate outfits per recommendation; multi-day
  (travel) recommendations; non-outfit recommendations as new intents arrive.

### Outfit (and Outfit Item) `MVP`

- **Purpose** — a coherent set of wardrobe items proposed together; the concrete
  "what to wear."
- **Responsibilities** — join a `Recommendation` to the `WardrobeItem`s that
  compose it, each with a **`role`** (via the `OutfitItem` join table:
  `outfitId`, `wardrobeItemId`, `role`).
- **Ownership** — **Recommendations** module (`Outfit` 1:1 with Recommendation;
  `OutfitItem` is the M:N join to Wardrobe).
- **Lifecycle** — created with its Recommendation; immutable once proposed (a new
  answer is a new Outfit); erased with the Recommendation.
- **Relationships** — 1:1 Recommendation; M:N WardrobeItem via OutfitItem.
- **Allowed modules** — Recommendations (write); Persona Core assembles the
  candidate and hands it over via the Recommendations service.
- **Future evolution** — layering/weather variants, accessories, alternative
  swaps within one outfit.

### Recommendation Reason `MVP`

- **Purpose** — the **honest, short explanation** attached to a recommendation.
  "Explanations are not optional… Trust is the product" ([0002](./0002-product.md)).
  Represented as the `rationale` on `Recommendation` and rendered as the
  `rationale` block ([0009](./0009-api.md)).
- **Responsibilities** — a human-readable justification grounded in the actual
  context and style evidence used — never a generic marketing line.
- **Ownership** — **Recommendations** (persisted as `Recommendation.rationale`);
  **authored** by Persona Core's Response Composer (Sprint 7) from the AI text
  capability.
- **Lifecycle** — produced during orchestration; frozen with the recommendation.
- **Relationships** — 1:1 Recommendation; derived from `Context Snapshot` +
  `StyleProfile` + the chosen `Outfit`.
- **Allowed modules** — Recommendations (store); Persona Core (author).
- **Future evolution** — structured reasons (per-factor breakdown), localisation,
  confidence surfacing.

### Recommendation Feedback `MVP`

- **Purpose** — the User's response to a recommendation; the signal the whole
  "Everything learns" principle depends on.
- **Responsibilities** — `signal` (`accepted` / `rejected` / `rating`), optional
  `rating` (1–5), optional `note`.
- **Ownership** — **Recommendations** module (table `feedback`).
- **Lifecycle** — created when the user acts on the `feedback_control` block;
  triggers `FeedbackReceived` → learning recompute; erased with the User.
- **Relationships** — N:1 Recommendation; N:1 User; feeds `PersonaMemory` and
  (via recompute) `StyleProfile`.
- **Allowed modules** — Recommendations (write); Memory **consumes** feedback via
  the Recommendations service / an event to update the person model — Memory does
  not read the feedback table directly.
- **Future evolution** — richer signals (partial accept, swap-one-item), implicit
  feedback (did they actually wear it?).

---

## 4. Memory & learning

### Persona Memory `MVP`

- **Purpose** — durable, weighted memories about the person that make tomorrow's
  answer better than today's. The substrate of learning.
- **Responsibilities** — `kind` (`event` / `preference` / `observation`),
  `content` (JSON), **`salience`** (weight), optional `sourceRecommendationId`,
  `occurredAt`.
- **Ownership** — **Memory** module (table `persona_memory`).
- **Lifecycle** — appended as feedback and observations accrue (`MemoryUpdated`);
  salience decays/reinforces over time; erased with the User (derived-data
  erasure).
- **Relationships** — N:1 User; optionally sourced from a `Recommendation`;
  feeds `StyleProfile` recomputation.
- **Allowed modules** — Memory (write). **Memory must not call AI directly**
  ([0006](./0006-backend.md)); if a memory needs summarisation, Persona Core
  orchestrates it and writes back through the Memory service.
- **Future evolution** — memory types for the broader surfaces (travel habits,
  relationship context for Circles), retention/salience policies, embeddings for
  semantic recall.

---

## 5. Context (runtime, mostly derived)

### Context (Situational Snapshot) `MVP`

- **Purpose** — the assembled picture of the User's situation _right now_ that a
  recommendation reasons over: weather + calendar + inferred habits.
- **Responsibilities** — combine `Weather Snapshot`, relevant `Event`s, and habit
  inference into one situational object. Persona Core's **Context Builder** step
  produces it; the resulting object is **frozen into
  `Recommendation.contextSnapshot`** so the answer is reproducible.
- **Ownership** — **Context** module assembles it (owns the `Event` table and the
  weather/habit assembly). It is largely **not persisted on its own** — it lives
  as the embedded snapshot on a Recommendation. **Context must not own
  identity/wardrobe or make recommendations** ([0006](./0006-backend.md)).
- **Lifecycle** — built on demand per `prepare_my_day`; the snapshot copy is
  immutable once embedded.
- **Relationships** — composed of `Weather Snapshot` + `Event`s + habit signals;
  embedded into `Recommendation`.
- **Allowed modules** — Context (assemble); Persona Core (request via service).
- **Future evolution** — location history, richer habit models, more signals
  (traffic, dress-code inference) as lifestyle surfaces expand.

### Weather Snapshot `MVP`

- **Purpose** — the point-in-time weather relevant to a recommendation.
- **Responsibilities** — resolved conditions/temperature range for the User's
  location and day. A **value object**, not a first-class table — it exists inside
  the Context snapshot / `contextSnapshot` JSON.
- **Ownership** — **Context** module (fetches from an external weather provider;
  see [0018](./0018-caching-strategy.md) for the weather cache).
- **Lifecycle** — fetched per assembly, cached briefly, embedded into the snapshot.
- **Relationships** — part of `Context`.
- **Allowed modules** — Context (produce); Persona Core (consume via Context).
- **Future evolution** — hourly granularity, severe-weather signals, air quality.

### Calendar Context (Event) `MVP`

- **Purpose** — what the User's day contains, so the outfit fits the occasion.
- **Responsibilities** — `title`, `startAt`, `endAt`, optional `dressCode`,
  `source` (`calendar` / `inferred`), optional `location`.
- **Ownership** — **Context** module (table `events`).
- **Lifecycle** — imported from a connected calendar (explicit consent) or
  inferred; refreshed; erased with the User.
- **Relationships** — N:1 User; contributes to `Context`.
- **Allowed modules** — Context (write); Persona Core (read via service).
- **Future evolution** — multi-calendar merge, travel itineraries (backs the
  future **Travel** flag), automatic dress-code inference.

---

## 6. Orchestration & AI (runtime)

### Intent `MVP`

- **Purpose** — a request for **reasoning**, expressed as a named envelope. The
  MVP has exactly one: **`prepare_my_day`**. Reasoning flows are intents; plumbing
  is REST ([0002](./0002-product.md), [0009](./0009-api.md), ADR
  [0003](./adr/0003-hybrid-intent-api.md)).
- **Responsibilities** — carry `{ intent, payload }` to `POST /agent`; the
  response is an ordered list of **render-ready blocks**. The envelope is defined
  once as a zod contract in `@persona/shared`
  (`intents/agent.contract.ts`); the name vocabulary lives in `@persona/types`
  (`INTENT_NAMES`).
- **Ownership** — the **contract** is owned by `@persona/shared`/`@persona/types`;
  the **handling** is owned by **Persona Core** (the Intent Router step). No
  persistence — an Intent is a runtime message.
- **Lifecycle** — created by the thin client, validated at the boundary
  (unknown intents rejected), routed, orchestrated, answered.
- **Relationships** — a `prepare_my_day` intent drives creation of a
  `Recommendation`; its payload references location/date; its response embeds
  `blocks`.
- **Allowed modules** — Persona Core routes and handles; the client produces it.
  No other module invents intents without the shared contract.
- **Future evolution** — new reasoning flows are **new intent names on the same
  endpoint** (never a new bespoke endpoint) — e.g. `plan_my_trip`, `what_to_pack`.

### AI Response `MVP`

- **Purpose** — the provider-agnostic result of an AI capability call. Callers
  reason over this shape, never a vendor SDK type.
- **Responsibilities** — for text: `{ text, provider }` (`AiTextResponse`); the
  `provider` field records who actually served the request for observability.
  Capability inputs are `text` today; `vision` / `structured` shapes are added to
  the same `IAiGateway` interface as they are implemented
  ([0007](./0007-ai.md)).
- **Ownership** — the **AI Gateway** (interface in `@persona/shared`, adapters
  from Sprint 3). It is the single choke point for all AI traffic.
- **Lifecycle** — produced per capability request; not persisted as an entity,
  though its _provenance_ is recorded on the artefact it produced
  (`Recommendation.providerMeta`, `WardrobeImage.detectionMeta`).
- **Relationships** — feeds `Recommendation Reason`, `WardrobeItem` detection,
  `StyleProfile` derivation.
- **Allowed modules** — any domain service may request a capability **through
  `IAiGateway`**; only gateway adapters import a vendor SDK.
- **Future evolution** — streaming responses, structured/tool outputs, local
  models — all behind the same interface (see [0007](./0007-ai.md)).

---

## 7. Delivery

### Notification `MVP`

- **Purpose** — an outbound message to the User (the MVP's morning nudge; more
  later).
- **Responsibilities** — `type`, `payload` (JSON), `sentAt`, `readAt`, `status`.
- **Ownership** — **Notifications** module (table `notifications`); delivered via
  FCM. **Notifications must not decide message-content policy for other domains**
  — it delivers what an owning domain asks it to.
- **Lifecycle** — enqueued (`NotificationScheduled`) → dispatched → read; erased
  with the User.
- **Relationships** — N:1 User.
- **Allowed modules** — Notifications (write/deliver); other modules **request**
  a notification via the Notifications service.
- **Future evolution** — channels beyond push (email/SMS), quiet hours,
  preference-driven throttling.

---

## 8. Future concepts (documented, not implemented)

These exist in the ER design and vocabulary so the architecture accommodates
them; none are scheduled ([0011](./0011-roadmap.md) backlog). Promoting one is a
product decision recorded via RFC ([0013](./0013-rfcs.md)).

### Shopping Item `future`

- **Purpose** — a gap-fill / wishlist suggestion (the future **Shopping** surface).
- **Ownership** — a future **Shopping** module (table `shopping_items`:
  `userId`, `category`, `reason`, `externalRef?`, `status`).
- **Relationships** — N:1 User; reasoned from wardrobe gaps + style.
- **Allowed modules** — Shopping (future); Persona Core orchestrates suggestions.

### Connection `future`

- **Purpose** — a relationship in the future **Circles** social surface.
- **Ownership** — a future **Circles** module (table `connections`: `userId`,
  `relatedUserId?`, `label`, `context` JSON).
- **Relationships** — N:1 User; optional N:1 User (the related person).
- **Allowed modules** — Circles (future).

---

## Open modelling questions

The design digest surfaced concepts the current architecture **promises but does
not yet model**. They are recorded here as canonical _open questions_ so they are
not forgotten and not silently added. Each will be resolved by an RFC before the
sprint that needs it ([0013](./0013-rfcs.md)); the [M1 review](./reviews/0001-m1-architecture-review.md)
tracks them as risks.

| Concept                                  | Status     | Why it's needed                                                                                                                                                                                                                                                                                                                                     | Promised by | Likely owner                                                                                  |
| ---------------------------------------- | ---------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------- | --------------------------------------------------------------------------------------------- |
| **Vision Detection** (garment detection) | `proposed` | [0003](./0003-architecture.md) lists a "Vision" domain _service_ and [0006](./0006-backend.md) says Media must not interpret content ("that is Vision"), but Vision is **not** one of the 10 modules. Where detection lives — a Vision service inside Persona Core, or a capability-only concern of the AI Gateway invoked by Core — is unresolved. | 0003, 0006  | Persona Core (via `IAiGateway` `vision` capability) — **recommended**, avoids an 11th module. |
| **Consent Grant**                        | `proposed` | [0010](./0010-security.md) promises a "consent ledger" that is "recorded and honored" (camera, photos, location, calendar, analytics), but no entity backs it.                                                                                                                                                                                      | 0010        | Users (or a small `Consent` concern).                                                         |
| **Session / Refresh Token**              | `proposed` | [0010](./0010-security.md) promises short-lived tokens with refresh **and revocation**; revocation needs server-side state. No `Session` entity exists.                                                                                                                                                                                             | 0010        | Auth. Resolved in the Sprint 2 auth design.                                                   |
| **Audit / Erasure Record**               | `proposed` | [0004](./0004-database.md)/[0010](./0010-security.md) require the hard-delete job to record "tamper-evident proof that erasure occurred, without retaining the erased content." No audit entity/store is defined.                                                                                                                                   | 0004, 0010  | A cross-cutting audit store (entity or append-only external log).                             |
| **Settings** vs **Profile.preferences**  | `proposed` | [0009](./0009-api.md) exposes `/settings` but there is no `Settings` entity — preferences live in `Profile.preferences` (JSON). The mapping (is `/settings` a view over `Profile`?) is unstated.                                                                                                                                                    | 0009        | Users — **recommended**: `/settings` is a view over `Profile`, no new table.                  |
| **Location source of truth**             | `proposed` | `prepare_my_day` payload can carry `location`, while Weather resolves "to the person's location"; there is no persistent location on `User`/`Profile` (only `timezone`/`locale`). Client-supplied vs. stored is unspecified.                                                                                                                        | 0001, 0009  | Users/Context to decide.                                                                      |

---

## Terminology rules (so the language stays one language)

1. **Singular model noun, plural module noun.** The entity is a `Recommendation`;
   the module that owns it is **Recommendations**. (This normalises the
   0003-diagram "Recommendation" vs 0006-module "Recommendations" drift.)
2. **Stated vs. derived.** `Profile`/`BodyProfile` are _stated_ (user tells us);
   `StyleProfile`/`PersonaMemory` are _derived_ (we learn). Never conflate them —
   they have different owners (Users vs. Memory) and different erasure semantics.
3. **Reference, never bytes.** Any image concept (`WardrobeImage`) is a reference
   to R2; the word "image" in the DB means a key, not a blob.
4. **Capability, never provider.** In domain language we say a recommendation used
   the `text` capability, not "used Claude." Provider is an observability detail
   on `providerMeta`, never part of the domain narrative or a user-facing choice.
5. **Snapshot means frozen.** `contextSnapshot` and the embedded `Context` are
   immutable copies taken at answer time — they do not change when the live
   weather/calendar changes.
6. **One owner.** Every persisted concept names exactly one owning module above.
   If two modules seem to need to own something, that is a boundary smell — raise
   an RFC, do not share a table.
7. **Attributes, never gender.** Garments and taste are modeled through
   **attributes** — type, color, material, `formality`, `season`, fit, occasion —
   and learned from behaviour and preferences. Persona is gender-inclusive; no
   entity, field, prompt, or recommendation infers or branches on gender
   (see [0002](./0002-product.md), "Who Persona is for").

---

## Related documents

- [0001 — Foundation](./0001-foundation.md) · the person-model thesis and principles
- [0002 — Product](./0002-product.md) · the one MVP question and the 9 capabilities
- [0004 — Database](./0004-database.md) · the physical ER design these concepts map to
- [0006 — Backend](./0006-backend.md) · module boundaries and the ownership rule
- [0007 — AI](./0007-ai.md) · the capability model behind `AI Response`
- [0009 — API](./0009-api.md) · how `Intent` and blocks are transported
- [0014 — Event Architecture](./0014-event-architecture.md) · the domain events these concepts emit
- [0021 review](./reviews/0001-m1-architecture-review.md) · where the open questions are tracked as risks
