# 0002 — Product

Status: Living document · Milestone: M0 (Engineering Foundation)

This document defines the MVP. It exists to keep the team honest about scope:
what we are building first, why, and — just as importantly — what we are
deliberately not building yet.

## The one question

The Persona MVP answers exactly one question:

> **"What should I wear today?"**

Everything in the MVP exists to answer that question well, for one person, once
per day, with an explanation they trust. If a proposed feature does not make the
answer better, faster, or more trustworthy, it is backlog.

This narrowness is a strategy, not a limitation. A single, genuinely good daily
answer is a habit. A broad, mediocre feature set is a demo. We ship the habit.

## Who Persona is for

Persona is an AI-powered personal style companion **for everyone**. It is **not**
a men's app and not a women's app. It reasons over **garments, occasions, fit,
materials, colors, seasons, and a person's own behaviour and preferences —
never gender**. Every product, database, AI, and recommendation decision stays
gender-inclusive: the system learns from how a person actually dresses and
reacts, not from assumptions about who they are.

## MVP scope

The MVP is the following nine capabilities, in dependency order. Each is a
deliverable with its own sprint (see [0011](./0011-roadmap.md)).

| #   | Capability                     | What it does                                                                                                               | Primary modules                        |
| --- | ------------------------------ | -------------------------------------------------------------------------------------------------------------------------- | -------------------------------------- |
| 1   | **Authentication**             | A person creates an account and signs in securely.                                                                         | Auth, Users                            |
| 2   | **Onboarding**                 | First-run flow that captures the minimum identity and preferences needed to reason.                                        | Users, Context                         |
| 3   | **Photo Upload**               | The person photographs their garments; images are stored safely via signed URLs.                                           | Media                                  |
| 4   | **AI Wardrobe Detection**      | Vision AI turns photos into structured wardrobe items (type, color, material, formality).                                  | Wardrobe, Persona Core, AI Gateway     |
| 5   | **Style Detection**            | The system derives the person's "Style DNA" from their wardrobe and choices.                                               | Wardrobe, Memory                       |
| 6   | **Daily Recommendation**       | Given context (weather, calendar, habits) Persona proposes an outfit for today.                                            | Persona Core, Context, Recommendations |
| 7   | **Recommendation Explanation** | Every recommendation comes with a short, honest rationale ("bronze knit because it's 12°C and you have a client meeting"). | Persona Core, Recommendations          |
| 8   | **Feedback**                   | The person accepts, rejects, or rates a recommendation.                                                                    | Recommendations, Memory                |
| 9   | **Learning**                   | Feedback updates the person model so tomorrow's answer is better.                                                          | Memory, Recommendations                |

The MVP is complete when a person can onboard, photograph their wardrobe, and
receive a daily, explained recommendation that measurably improves as they give
feedback.

### How the MVP maps to the architecture

The daily recommendation (capabilities 6–9) is a single orchestration flow: the
`prepare_my_day` intent sent to `POST /agent` (see [0009](./0009-api.md)).
Everything else (auth, upload, item CRUD) is REST. This is the hybrid API model
in action — reasoning flows are intents, plumbing is REST.

## User journey

```mermaid
journey
    title A person's first week with Persona
    section Day 0 — Setup
      Sign up / sign in: 4: Person
      Onboarding (identity, preferences): 3: Person
      Photograph wardrobe: 3: Person
      AI detects items & Style DNA: 5: Persona
    section Day 1 — First answer
      Open app in the morning: 5: Person
      Receive daily recommendation: 5: Persona
      Read the explanation: 5: Persona
      Accept / rate the outfit: 4: Person
    section Days 2-7 — It gets personal
      Daily recommendation improves: 5: Persona
      Feedback shapes Style DNA: 5: Persona
      Person trusts the morning answer: 5: Person
```

Narratively: a person signs up, spends a few minutes on onboarding and
photographing their clothes, and Persona builds an initial model of them. The
next morning they open the app and get one recommendation with a one-line
reason. They accept it or rate it. Over the week, the recommendations get
noticeably more "them" because feedback feeds learning.

## Non-goals

The following are explicitly **out of scope for the MVP**. They are documented
in the architecture and roadmap so that we do not build ourselves into a corner,
but no MVP sprint delivers them.

- **Social / sharing features.** No feed, no following, no sharing outfits.
  (The Circles surface is backlog — see [0011](./0011-roadmap.md).)
- **Shopping / commerce.** Persona is not a store and does not recommend
  purchases in the MVP. No affiliate links, no product catalog.
- **Multi-day / trip planning.** One day at a time. Packing and travel are
  backlog surfaces.
- **Outfit history browsing / lookbooks.** We store what is needed for
  learning; we do not ship a gallery product.
- **Manual outfit building / drag-and-drop styling.** Persona proposes; the
  person reacts. We are not building a styling tool.
- **Web app / desktop client.** Mobile only for the MVP.
- **Multiple providers exposed to the user.** The AI provider is an internal
  configuration detail (see [0007](./0007-ai.md)), never a user-facing choice.
- **Fragrance, brief, daily-digest surfaces.** Backlog.

## Principles that shape the product

- **Built for everyone.** Persona is gender-inclusive by design — garments and
  taste are modeled as attributes and learned from behaviour, never inferred from
  gender (see "Who Persona is for" above).
- **One answer, well.** We optimize for the quality and trust of a single daily
  recommendation, not the breadth of the feature list.
- **Explanations are not optional.** A recommendation without a reason is a
  guess. Trust is the product.
- **The client is thin.** Product logic — how a recommendation is formed — lives
  in the backend orchestration layer, never in the app (see
  [0005](./0005-mobile.md), [0009](./0009-api.md)).
- **Everything learns.** Feedback is not a rating feature; it is the mechanism
  by which the person model improves.
