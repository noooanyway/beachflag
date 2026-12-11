# AGENTS.md

## Project name

BeachFlag

## Product goal

Build a Portuguese web application for reporting, validating, and displaying the current beach flag color for beaches.

Current scope: coastal/maritime and estuary beaches only, as specified by the owner on 2026-12-11. Do not associate inland/fluvial cameras with beaches for this phase. Existing historical entries must not be deleted indiscriminately.

This is not a normal social network. Treat reports as time-sensitive observations, not opinions or likes.

The core product is a trust and scoring engine that aggregates observations from:
- normal users;
- trusted users;
- verified entities;
- admins;
- beach cameras;
- future ML/computer vision services.

## Language and UX

The user-facing app must be in Portuguese from Portugal.

Use clear labels:
- Bandeira atual
- Confiança
- Atualizada há X minutos
- Confirmar bandeira
- Reportar mudança
- Histórico
- A confirmar
- Conflito
- Sem dados recentes

Include a visible disclaimer that the platform is collaborative and does not replace official beach signage, lifeguards, authorities, or local safety instructions.

## Preferred stack

If the repository is empty, use:

- Next.js
- TypeScript
- Tailwind CSS
- PostgreSQL
- Prisma
- pnpm
- Vitest or Jest for unit tests

If the repository already has a stack, inspect it first and follow existing conventions.

## Engineering rules

Before implementing a large change:
1. Inspect the repository.
2. Summarize the current state.
3. Propose a short implementation plan.
4. Then implement only the requested scope.

Keep changes small and reviewable.

Do not implement real machine learning training unless explicitly asked. For now, ML must be represented as a separate mockable provider.

Prefer domain logic in pure TypeScript functions with unit tests.

The scoring engine must be isolated from UI code.

Do not hardcode business logic inside React components.

Use clear types for:
- FlagColor
- SourceType
- ReportSource
- FlagReport
- FlagState
- ConfidenceStatus

## Validation expectations

After code changes, run relevant checks where possible:
- typecheck
- lint
- tests

If a command cannot run, explain why and what is needed.

## Domain model

Flag colors:
- green
- yellow
- red
- checkered
- blue
- no_flag_visible
- unknown

Flag state statuses:
- confirmed
- candidate
- conflict
- low_confidence
- stale
- no_data
- manually_overridden

Source types:
- normal_user
- trusted_user
- lifeguard
- concessionaire
- municipality
- admin
- camera_ml
- camera_manual
- system

## Scoring engine

The app must not use simple majority voting.

Each observation should produce a weighted score:

score = sourceWeight * timeWeight * distanceWeight * evidenceWeight * reportConfidence

Initial source weights:
- normal_user_new: 0.4
- normal_user: 0.7
- trusted_user: 1.5
- lifeguard: 3.0
- concessionaire: 3.0
- municipality: 3.0
- admin: 10.0
- camera_ml_low: 0.4
- camera_ml_medium: 0.8
- camera_ml_high: 1.2

Initial time weights:
- 0 to 10 minutes: 1.0
- 10 to 30 minutes: 0.7
- 30 to 60 minutes: 0.3
- 60 to 120 minutes: 0.1
- over 120 minutes: 0.02

Initial distance weights:
- within 500m: 1.0
- 500m to 2km: 0.6
- over 2km: 0.2
- unknown location: 0.4

Initial evidence weights:
- no photo: 1.0
- photo attached: 1.4
- photo validated by moderator/admin: 2.0

## Hysteresis

Avoid changing the public flag state because of one weak report.

If a beach already has a confirmed color, a new candidate color should only replace it if:
- the new color score is at least 1.3x the current color score;
- or it is confirmed by a verified source;
- or it has multiple independent recent reports;
- or an admin manually overrides it.

## ML integration

ML is not part of the MVP decision core.

Implement ML as an optional provider:

- create a FlagVisionProvider interface;
- create a mock implementation;
- allow ML observations to be submitted as reports;
- store camera/ML observations;
- do not train a real model yet;
- do not make app functionality depend on real ML.

ML should behave as another source, not as the absolute truth.

## Done means

For each task:
- implementation is complete for the requested scope;
- relevant tests are added or updated;
- type errors are addressed;
- user-facing text is in Portuguese;
- the final response explains what changed, how to run it, and what remains.
