# VECTOR — Technical Learning Platform

An offline-first learning platform for practical electrical engineering, built on the
**VECTOR source library**: 195 authentic teaching documents across 11 disciplines, held in
`VECTOR/source_library/`, and traceable from every lesson back to the exact file it came from.

The platform is a progressive web application. It runs entirely in the browser, stores learner
records locally in IndexedDB, and needs no server.

> **Job-first redesign (prototype).** VECTOR is being redesigned around practical skill for
> learners in Zimbabwe: one flagship *Solar Installer and Fault-Finder* pathway made of job
> packs — real jobs with safety gates, measurement checkpoints and evidence — instead of
> lessons to read. Nine job packs (multimeter and battery checks through sizing, bigger
> rig, inverter, fault-finding, service visit and an observed capstone) are in
> `content/job-packs/` and reachable in the app at `#/jobs`. They are unreviewed
> prototypes, not yet a replacement for the
> published courses below. See [`docs/REDESIGN_JOB_FIRST.md`](docs/REDESIGN_JOB_FIRST.md).

---

## What is in the programme

Nine courses, ninety structured lesson documents, ninety-six learning activities, twenty-five
competencies and twelve pathway stages.

| Course | Level | Strand | Lessons |
|---|---|---|---|
| Electrical Fundamentals | 1 | Electrical science & mathematics | 23 |
| Network Analysis Fundamentals (DC) | 1 | Electrical science & mathematics | 8 |
| DC Power Systems and Batteries | 1 | Fault diagnosis & repair | 12 |
| Measurement and Instrumentation | 1 | Measurement & instrumentation | 9 |
| Electronic Components and Semiconductor Devices | 2 | Components & equipment | 14 |
| Fundamentals of Telecommunications | 2 | Extension — Telecommunications | 11 |
| Solar PV Engineering Fundamentals | 2 | Components & equipment | 8 |
| Switching, Protection and Safe Isolation | 3 | Safety, risk & compliance | 10 |
| Microcontrollers and Embedded Systems | 6 | Control, automation & digital | 14 |

Every course declares where it sits in the VECTOR curriculum architecture: its level, its
strand, the blueprint modules it delivers, the delivery tier that determines what it can
evidence, the licensing category of its source material, the jurisdictional note that must
accompany it, the canonical competencies it addresses, and the source documents it was built
from — each identified by SHA-256.

---

## How the content is organised

```
content/
  authoring/            Authored specifications and the source register
    sources.json        Every source document: id, filename, subject, SHA-256
    *.spec.json         One authored specification per course
  courses/              Generated: one file per course
  lessons/              Generated: one structured document per lesson
  subjects/             Generated: the VECTOR subject register
  scenarios/            Engine scenarios
  enrichment/           Legacy enrichment banks for migrated content

build/
  build-courses.mjs         Compiles the specifications into courses and lessons
  build-subject-register.mjs Builds the subject register from the source inventory
  validate-content.mjs      The content gate: schema, references, quality, hygiene
  migrations/               One-off content migrations, each idempotent and auditable
```

Authoring happens in `content/authoring/*.spec.json`. `build/build-courses.mjs` is the only
thing that writes `content/courses/` and `content/lessons/`, so the invariants — globally
unique identifiers, a review record, a provenance record, an integrity record, assessed
objectives, verified sources — hold by construction rather than by convention.

---

## Commands

```bash
npm install

npm run dev                # development server
npm run build              # type-check and production build
npm test                   # unit and integration tests
npm run lint               # type-check only

npm run content:build      # compile the authored specifications
npm run content:build:check   # report drift without writing
npm run content:subjects   # rebuild the VECTOR subject register
npm run content:validate   # the content gate
npm run vector:extract     # extract source text from the VECTOR library
npm run brand:assets       # regenerate the logo, app icons and favicon
```

---

## The content gate

`npm run content:validate` is the strict gate. It checks four things and fails on any of them:

1. **Schema** — every course and lesson document satisfies the project schemas.
2. **References** — every `contentRef` resolves, every document is reachable from a course,
   and every document declares the course and module that references it.
3. **Quality** — every published document assesses all of its objectives, every question
   carries progressive hints and misconception feedback, references are auditable, and every
   document records its prerequisites, its principles and its educational models.
4. **Hygiene** — no mojibake, no duplicate identifiers, no orphaned documents.

The application itself quarantines a document that does not meet the schema, so one bad file
cannot take the platform down. The gate is what stops that from happening quietly.

---

## The Vector Engine

A reusable DC circuit engine: modified nodal analysis solver, multimeter emulation
(voltage with load, resistance, continuity), a safety state machine, fault injection,
scored attempts and assessment records. It is the engine behind the practical laboratories
and is deliberately labelled **SIMULATED** everywhere it appears: simulation evidences
simulated competence only, never supervised practical competence.

---

## Provenance and honesty

The platform distinguishes what has been established from what has been asserted.

- Every lesson records where it came from, in a `provenance` block, and whether it still
  needs a subject-matter review.
- Every lesson separates **established principles**, **educational models**, **illustrative
  data**, **manufacturer data** and **engineering requirements**, so a learner can see what
  is a law, what is a teaching simplification and what is a quoted requirement.
- Every reference carries an access route and a verification state. Nothing is presented as
  verified unless its source has been read.
- Safety content states explicitly that it describes a principle and not a legal duty, and
  that the applicable requirements are those of the reader's own jurisdiction.
- Laboratory lessons state plainly whether the evidence is simulated, a reference data set or
  a physical measurement, and what the work does and does not establish.

---

## Research and design baseline

`research/` holds the Phase 1 and Phase 2 design baseline that the programme is built on:
the curriculum blueprint (six levels, 42 modules), the competency framework (50
competencies, proficiency scale P0–P5, evidence levels E1–E5), the assessment framework, the
module map, the jurisdictional safety matrix and the learning pathways. These are design
baselines and have not been through expert or legal review.

`VECTOR/documentation/academic_knowledge_architecture.md` defines the knowledge model the
programme follows: separate original source material from interpreted academic knowledge and
from newly authored learning content, and never let the three be confused.
