> Especificação base do produto, não inventário de implementação. Para o estado atual e limites, consultar [a revisão](docs/PROJECT_AUDIT.md) e [a arquitetura](docs/ARCHITECTURE.md).

# BeachFlag Product Specification

## Product summary

BeachFlag is a collaborative platform for displaying the current beach flag color at beaches.

The platform combines:
- user reports;
- trusted reports;
- verified entities;
- manual admin overrides;
- beach camera observations;
- future ML/computer vision observations.

The product must calculate a current flag state using a trust engine, not simple majority voting.

## MVP

The MVP must include:

1. Beach list
2. Beach detail page
3. Current flag state
4. Confidence level
5. Last update time
6. User report form
7. Report history
8. Admin/moderation page
9. Trust/scoring engine
10. Seed data for Portuguese beaches
11. Prepared architecture for cameras and ML

## Beaches for seed data

Use example beaches:
- Carcavelos
- Costa da Caparica
- Guincho
- Nazaré
- Matosinhos

Coordinates can be approximate for development seed data.

## User-facing flag colors

- Verde
- Amarela
- Vermelha
- Xadrez
- Azul
- Sem bandeira visível
- Desconhecida

## Confidence labels

- Alta
- Média
- Baixa
- A confirmar
- Conflito
- Sem dados recentes
- Sem dados

## Core principle

A report is an observation of reality at a specific time.

Reports should decay over time. Old reports must not dominate the current state.

## Anti-spam rules

Initial rules:

1. Prevent repeated identical reports from the same user for the same beach within a cooldown period.
2. Allow a different color report before cooldown, but treat it as a possible state change.
3. Limit reports per user per hour.
4. Store enough metadata for moderation.
5. Prepare for device_id or fingerprint, but keep MVP simple.

## Admin features

Admins should be able to:

- view recent reports;
- view conflicting beaches;
- edit beach data;
- mark users as trusted;
- manually override a beach flag state;
- see why the current state was calculated.

## ML and cameras

Cameras and ML are future-facing modules.

The MVP should include:

- Camera model;
- MLObservation model;
- FlagVisionProvider interface;
- mock vision provider;
- endpoint to receive ML observations.

Real ML training is out of scope until we have real labelled data.

## Disclaimer

The app must clearly say that the information is collaborative and may be inaccurate. Users must follow official signage, lifeguards, local authorities, and safety instructions at the beach.
