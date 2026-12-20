# PROJECT_STATUS

## Job-first redesign (prototype, branch `redesign/job-first-v1`)

- **Direction:** one flagship *Solar Installer and Fault-Finder* pathway of job packs for
  learners in Zimbabwe, assessed by observed jobs and evidence; existing courses frozen as
  reference. Blueprint: `docs/REDESIGN_JOB_FIRST.md`.
- **First slice:** three job packs in `content/job-packs/` (multimeter and battery checks;
  DC lighting; panel, controller and battery on a practice rig), validated by
  `schemas/jobPack.ts`, loaded by `src/data/jobPacks.ts`, rendered at `#/jobs` and
  `#/job?id=...` as a job card with safety-gate lock, checkpoint readings and
  assessor fields persisted on device; Home/navigation carry the prototype warning.
- **Status:** prototype, pack version 0.2.0 after a review fix round (corrected Pack 2
  short test, taught sizing, PWM/MPPT matching, evidence-model UI). Packs remain
  `needs-practitioner-review`; no pack is approved training yet, and the published
  courses are unchanged.

## Environment
- Windows, Node v24.18.0, npm 11.16.0, Python 3.14 with PyMuPDF.

## Programme
- **Nine courses, ninety structured lesson documents, ninety-six learning activities, twenty-five competencies, twelve pathway stages.**
- **Global identifier scheme.** Every module and lesson id is unique across the programme (`ef-m1`, `dc2-l1`, `na-l1`, `cmp-l1`, `mcu-l1`, `tel-l1`, …). The Phase 2 pilot course previously collided with `electrical-fundamentals` on `m1`–`m3` and `l1`–`l8`; that is closed. Legacy identifiers are translated at runtime by `src/data/legacyIds.ts` and by the IndexedDB v4→v5 migration, so no learner evidence is lost.
- **VECTOR curriculum metadata on every course.** Level, strand, blueprint modules, delivery tier, licensing category, jurisdiction note, canonical competency ids, and the source documents with their SHA-256. See `schemas/course.ts` and the "VECTOR curriculum metadata" panel on the course page.
- **Canonical competency identifiers.** The platform now uses the Phase 1 competency framework identifiers (C1.1 … C8.6) rather than a local c1…c6 scheme, so a competency recorded in the platform traces directly to `research/VECTOR_COMPETENCY_FRAMEWORK.md`.
- **Authoring pipeline.** `content/authoring/*.spec.json` → `build/build-courses.mjs` → `content/courses/` and `content/lessons/`. The builder is the only writer of course and lesson files, so the review record, provenance record, integrity record, assessed objectives and verified references are structural rather than conventional.
- **Quality gate in the build.** `build/build-courses.mjs` refuses to publish a document that is below the professional standard: objectives assessed, questions with progressive hints and misconception feedback, prerequisites recorded, principles and educational models declared, references auditable.
- **Content gate.** `npm run content:validate` checks schema, referential integrity, quality and hygiene (including mojibake) across every course and document.
- **VECTOR subject register.** `content/subjects/vector-subjects.json`, generated from the source library inventory: 11 subjects, 195 documents, 6,429 pages, 107 documents with extracted text, and the authoring status of each subject.
- **New courses authored from the source library:** `electronic-components` (Electronic Components and Sensors lectures plus the diode laboratory handout), `microcontrollers-embedded` (Introduction to Microcontrollers, Microcontrollers and Embedded systems), `telecommunications-fundamentals` (Lectures 1–5 and six laboratory handbooks, including the measured optical fibre and fusion splice data).

## Implemented
- **Vector Engine (reusable):** MNA DC solver, multimeter (voltage/load, resistance, continuity), safety state machine, fault injection, assessment, attempt records.
- **VP-001:** 12 V DC lamp open-fuse scenario, lab UI, tests, PWA build.
- **VP-002 foundation:** Application shell with persistent navigation and routing; course schema/content; data-driven course library and learning paths; lesson player with knowledge checks; lab library/launcher integrating existing engine; assessments, competencies, attempt detail/review; instructor workspace; progress persistence and attempts in IndexedDB; course package install/remove with SHA-256 integrity verification; lab session save/resume for the sample scenario, gated by scenario version.
- **VECTOR programme page** (`#/programme`): the whole programme as one structure — coverage, source library, delivery tiers, courses grouped by level, and the subject register including the subjects that are mapped but not yet authored.
- **Phase 2 pilot course activated.** `network-analysis-dc-phase2` was quarantined: it failed the content schema, was never registered with the application, and carried placeholder assessment items. It now validates, is registered, and its eight documents carry real questions with hints and misconception feedback, references to the VECTOR sources with SHA-256, and competency evidence.
- **Engineering metadata on every lesson:** prerequisites, integrity record (established principles / educational models / illustrative data / manufacturer data / engineering requirements), review record, provenance record, and a competency evidence block.
- **Guided calculations recompute.** A `recompute` expression on the block lets the platform recompute the expected answer from the learner's own inputs, instead of checking against a value fixed at authoring time. Fourteen documents carry one.
- **Source text extraction.** `VECTOR/scripts/extract_text.py` extracts verbatim page text from 107 source documents into `VECTOR/extraction/text/`, with an index recording each document's SHA-256 and page count.

## Tests
- `npm test` → exit 0 (23 files, 250 tests)
- `npm run lint` → exit 0
- `npm run content:validate` → exit 0 (9 courses, 90 lesson documents, 96 lessons)
- `npm run build` → exit 0 (PWA, 14 precache entries)

## Brand and electronics laboratory
- **Brand assets are generated, not hand-edited.** `build/build-brand-assets.py` crops the original artwork to its content, optimises it, and produces `public/logo-v.png`, the square app icons and a favicon built from the measured ribbon geometry. The application had been shipping a degraded copy of the logo whose dark arm was clipped; the intact artwork is now the source.
- **The electronics laboratory is a complete, coherent view.** It had been rewritten against a class vocabulary the stylesheet did not define - 34 of its classes had no rules - so it rendered as unstyled markup. The laboratory now has a full stylesheet of its own, the circuit canvas draws a properly wired schematic derived from the node topology, and the view box is fitted to the content so it fills the canvas at any width.
- **The laboratory's physics was wrong.** The ground symbol was dropped when the circuit was built for the solver, which left the bonded node floating; every run reported 0 mA through the resistor, so every Ohm's law result the learner recorded was wrong. The ground is now emitted as the ideal wire it represents and the default circuit solves to 36.363 mA. The construction is a pure exported function with a regression test.


## Fixed in this cycle
- Mojibake in eight content files (257 corrupted lines, worst in `pv-array-faults.json`, which had been through a UTF-8/Windows-1252 round trip three times). The content gate now detects it.
- The Phase 2 pilot course failing the content schema and being invisible to the application.
- The `moduleById` collision that could resolve a Phase 2 module to the wrong course.
- A numbering gap in the solar PV course (`pv-pilot-l5` never existed) and a broken project link that referenced it.
- Every laboratory link in a lesson block pointing at the photovoltaic laboratory regardless of the laboratory named.
- The module view rendering an empty paragraph for every structured lesson.
- Guided calculations checking against a fixed answer instead of the learner's inputs.
- The four Solar PV documents having no provenance record at all.
- The 32 migrated documents having no prerequisites, no document-level references and no competency evidence.
- The reference count in the lesson rail double-counting the same source.
- The in-progress `src/views/labElectronics.ts` not compiling: the missing `renderStages`, `render` and `addNotebook` helpers, the `timestamp`/`time` mismatch, and `buildCircuitDef` and the ground component being outside the scope they needed.

## Known limitations
- Download is local package install of bundled content (no remote fetch); full per-asset integrity/signing not implemented.
- In-progress lab session resume is implemented for the sample lab (scenario-version gated); other scenarios do not yet have lab views. A version change starts a fresh session rather than guessing compatibility.
- Full offline/airplane-mode learner journey and screenshots not formally captured in this environment.
- No backend/accounts; instructor workspace is local-only.
- The Vector Engine is a DC resistive linear circuit solver. It cannot represent diodes, alternating signals, transients, non-linear devices or optical links. Content that depends on those is delivered as analysis of measured reference data, and says so.
- No lesson has yet been through a subject-matter review. Every document is flagged `requiresReview` and carries the status "Unreviewed".
- The industrial blueprint covers electrical installation, protection and fault-finding. The telecommunications course is delivered as a declared extension and is not mapped to a blueprint module.
- The source library is not yet extracted in full: 107 of 195 documents have machine-extracted text. The remainder are largely non-PDF originals (`.docx`, `.pptx`, `.xlsx`, `.apkg`, `.m4a`) and scanned images.


## Research and design (Phase 1–2)
- **Phase 1 (completed):** 100 unique verified/partially verified sources in `research/VECTOR_SOURCE_REGISTER.xlsx` (+ CSV), licensing register (`A` 49 / `B` 16 / `C` 35), research report, source gaps, competitor analysis (partial), progress register. Registers regenerated via `python research/build_registers.py`.
- **Phase 2 (design baseline completed):** `research/VECTOR_CURRICULUM_BLUEPRINT.md` (six levels, 42 modules, 338 proposed hours), `VECTOR_LEARNING_PATHWAYS.md` (5 pathways + custom), `VECTOR_COMPETENCY_FRAMEWORK.md` (50 competencies, P0–P5, E1–E5), `VECTOR_ASSESSMENT_FRAMEWORK.md` (methods, blueprints, rubrics, safety gate), `VECTOR_MODULE_MAP.xlsx` (+ CSV, built by `python research/build_module_map.py`), and `VECTOR_JURISDICTIONAL_SAFETY_MATRIX.md` (EU/UK verified at overview level; ZA partial; ZW unverified/blocked).
- **Not yet done:** expert/legal review of the Phase 2 design set, authored module content, assessment evidence data model, and closure of the VP-002 offline evidence gaps above.

## Research and design (Phase 3 — specifications)
- `research/VECTOR_LEARNING_EXPERIENCE_SPEC.md` — journey, screens, interaction/feedback, evidence UX, accessibility, performance budgets.
- `research/VECTOR_SCENARIO_ENGINE_SPEC.md` — current DC engine baseline, target scenario model v2, measurement/safety/assessment contracts, authoring/validation, AC/equipment/control gaps.
- `research/VECTOR_OFFLINE_ARCHITECTURE_SPEC.md` — storage layers, package v2, sync/conflict, backup/restore, device targets, airplane-mode acceptance test.
- `research/VECTOR_INTEGRATION_SPEC.md` — standalone, Moodle, Kolibri and standards (SCORM/xAPI/cmi5/LTI/QTI) boundaries, mapping and acceptance tests.
- `research/VECTOR_PLATFORM_SPEC.md` — current vs target architecture, modules, data model, roles, security, performance, testing, technical-debt sequencing.
- All Phase 3 documents are design baselines; none are implemented or reviewed.
