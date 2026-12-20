# VECTOR redesign blueprint: job-first

**Status:** Blueprint for decision and build. Prototype only.
**Repository:** `engmutare/vector-academy`
**First slice:** branch `redesign/job-first-v1` — see §12.
**Review status:** No lesson in the current
project has had subject-matter review. Nothing in this blueprint, and nothing in the first three job
packs, is yet a replacement for the published courses. Zimbabwean jurisdictional and safety requirements
are unverified in the repository and must be verified before any claim is made about them. This document
invents no regulations, prices, or brands.

---

## 1. Why change

VECTOR today is an offline-first TypeScript/Vite PWA built documents-first: nine courses, 90 lesson
documents, with provenance and competency metadata and a content gate. The simulation engine is DC-only.

That structure has real strengths — offline delivery, traceable content, a gate that stops malformed
material shipping — but it optimises for the wrong finish line:

| What the current structure proves | What an employer or customer needs |
|---|---|
| Learner opened and completed documents | Learner can complete a real job safely |
| Learner passed knowledge checks | Learner can measure, decide, and fix |
| Topics covered in course order | Faults found in the order they occur |
| Content exists for many subjects | Depth in one employable pathway |
| Progress recorded in the app | Evidence another person can inspect |

The owner's judgement is that the project and its course material are not good enough against the actual
aim: practical, employable skill for learners in Zimbabwe. A learner should finish able to install a
solar PV system within a defined scope and to diagnose and fix faults — not merely able to pass checks
about those tasks.

Three structural problems follow from documents-first design:

1. **Sequence follows the textbook, not the job.** Theory arrives detached from any job the learner
   is about to do, and practical decisions are split across lessons. The fix is not to drop theory —
   see the core principle in §2.1 — it is to teach the theory of each job immediately before that job.
2. **Assessment cannot see competence.** A correct answer about a meter reading is not evidence that the
   learner took the reading safely, interpreted it, and acted on it.
3. **Breadth dilutes depth.** Nine courses spread authoring, review, and testing effort so thinly that no
   single pathway reaches job readiness.

The redesign therefore changes the unit of learning, the unit of assessment, and the home screen — not
just the wording of lessons.

## 2. The promise

> **Finish able to do the job, and able to show it.**

One flagship pathway: **Solar Installer and Fault-Finder**.

A learner who completes the pathway, within its stated scope (§11), can:

- plan and carry out a small off-grid solar PV installation for DC loads and, at the later supervised
  stage, inverter-supplied loads;
- test a battery, panel, controller, wiring, and load with a multimeter and explain what each measurement
  rules in or out;
- find common faults by measurement rather than by swapping parts at random;
- work to explicit safety gates and stop rules, and refuse or escalate work outside scope;
- hand over a finished job with a simple record of what was installed, measured, and left for the
  customer to do;
- present evidence — observed jobs, measurements, photographs where available, and sign-offs — that an
  employer, mentor, or customer can check.

The promise is deliberately narrow. It is not "learn electrical engineering" and it is not a
certification claim (§11). Narrowness is what makes the promise testable: either the learner can do the
observed jobs at the end of each stage, or the pathway has not yet worked.

The other eight courses are frozen as a reference library (§9). They stop competing for the learner's
attention and for authoring effort.

### 2.1 Core principle: theory before touch

> **You can't just install the solar before understanding the theory. It's risky.**

Many people in Zimbabwe learn installation by watching someone, copying what they saw, and installing
for customers the next day — without understanding why the fuse sits where it sits, what the meter is
really telling them, or when a battery reading is lying. That watch-copy-install pattern produces
unsafe work, systems that fail early, and installers who cannot fault-find because they never learned
how the system works. **VECTOR exists to break that pattern.**

The material model is therefore neither the old course-first physics programme nor job-first
copy-the-steps. It is **theory before touch, for every job**:

- Every job pack opens with an **Understand first** phase: the concepts that make this job safe and
  diagnosable, taught in the context of the job, with its actual numbers and kit — concept, concrete
  example, common misconception, scenario check questions, and a ready gate ("you are ready to touch
  kit when you can explain…").
- **Steps do not unlock** until the theory check is attempted and self-marked honestly (labelled as
  self-marked, never dressed up as an assessor pass) or a named supervisor overrides it, and the
  safety gate is confirmed. Theory first, safety gate second, hands on kit third.
- No installation skill is taught without the theory that makes it safe and diagnosable. Theory is
  never taught as detached lectures: every idea earns its place by protecting a decision or a
  measurement in the job that follows.
- **Only the theory that makes you do the job well.** The theory phase is lean and job-essential,
  not an ordinary course in miniature: no general electrical-science survey, no derivations for
  their own sake, no history, no semiconductor physics, no formula the job does not use. Editorial
  test for every theory paragraph: if removing it would not make the learner less safe, less able
  to decide, or less able to diagnose a fault in *this* job, cut it or move it to reference. Every
  theory section names where it pays off — a step, checkpoint or fault scenario in the same pack —
  and check questions test job decisions, not recall. Theory time stays proportionate and finishable
  in one sitting before touching kit. The reference courses remain the place for deep theory; packs
  point to them as optional depth instead of duplicating them.
- Fault-finding is taught as applied theory: symptom, safe test order, ranked causes, fix, prove
  fixed. A learner who understands the system can find faults they have never seen; a learner who
  only copied steps cannot.

## 3. Flagship pathway: stages and observed jobs

Each stage ends with an **observed job**: a complete task, done on real kit, watched or verified by
another person, against a checklist. A stage is not complete because its packs were read. It is complete
when the observed job is signed off at the required evidence level (§6).

| Stage | Working title | Learner can then… | End-of-stage observed job |
|---|---|---|---|
| 0 | Start safely | Use hand tools, identify conductors and components, apply stop rules | Make a practice board safe, identify every part, and state when to stop |
| 1 | Measure and judge a battery | Use a multimeter correctly; judge battery state from measurements | Job Pack 1 observed: battery checks on an unfamiliar battery, with a written verdict |
| 2 | Build and fault-find DC lighting | Wire, fuse, switch, and test a DC lighting circuit | Job Pack 2 observed: install DC lighting on a rig, then find a planted fault by measurement |
| 3 | Panel, controller, and battery | Mount/connect panel, controller, and battery in the correct order and verify charging | Job Pack 3 observed: assemble the system on a practice rig and prove it charges and supplies a load |
| 4 | Size it before you sell it | Load audit and system sizing on paper; honest scope, no invented prices or solar data | Job Pack 4 observed: audit Mrs Ncube's loads and defend the sizing sums and go/no-go call |
| 5 | Bigger DC system on the practice rig | Two panels in series, two batteries in parallel; matching, string limits, per-string fusing | Job Pack 5 observed: build and prove the bigger rig, then find a planted fault by measurement |
| 6 | Inverter stage (supervised, practice rig) | Add an inverter for isolated practice AC loads; surge, waveform, DC cable/fuse sizing, hard scope limits | Job Pack 6 observed: supervised inverter job including fault-finding; no grid, board or house wiring |
| 7 | Fault-find a dead system | Half-split diagnosis from evidence; symptom versus cause; prove the repair under load | Job Pack 7 observed: find supervisor-seeded faults on the rig by written measurement plan, no parts-swapping |
| 8 | Service visit: keep it alive | Inspect against handover baselines; trend over single readings; honest repair/replace/do-nothing advice | Job Pack 8 observed: full service route with green/amber/red report and next-visit plan |
| 9 | Capstone: the full job | Interview, size, build, prove, fault-find and hand over as one observed job; state scope limits and the honest completion claim | Job Pack 9 observed: complete practice-rig job with seeded fault and mid-job customer change; critical-fail items end the attempt |

Rules that apply across stages:

- **No stage-skipping on safety gates.** A learner may read ahead, but sign-off requires the earlier
  observed jobs.
- **Fault-finding is not a final topic.** Every stage from Stage 1 includes at least one fault branch: a
  measurement that is not as expected, and what to do next.
- **Customer language throughout.** Each pack states the customer's problem and the finished result
  before any theory (§4).
- **Scope is repeated, not assumed.** Every pack states what is out of scope for that job and what to do
  instead: stop, make safe, escalate.

Stage titles and boundaries are provisional until practitioner review (§8) confirms they match how work
is actually found, priced, and supervised locally. Do not publish stage titles as qualifications.

## 4. Job packs replace lessons

The unit of learning is a **job pack**: everything needed to do one real job, in the order the job
demands it. One pack, one finished result.

### 4.1 Template

Every job pack must contain the following sections, in this order. A pack missing a section fails the
quality gate (§8.2).

1. **Customer situation.** Who has what problem, in plain language. Example shape: "The lights worked
   last month. Now they are dim by evening." No theory yet.
2. **Finished result.** What "done" looks like, stated so the learner and an observer can agree it has
   happened: lights working, charging proven by measurement, handover given.
3. **Scope and limits.** What this pack covers, what it does not, and the point at which the learner must
   stop and escalate.
4. **Tools and materials, with local alternatives.** Each item named by function, not brand. Where a
   common local alternative exists, list it and state any difference that matters. Where there is no safe
   alternative, say so plainly. No invented prices.
5. **Safety gate and stop rules.** Checks that must pass *before* starting, and conditions that mean stop
   immediately, make safe, and escalate. The learner confirms the gate in the app or on the printed
   checklist; it is never skippable in the flow.
6. **Steps.** Numbered, one action per step, in job order. Each step says what to do and what the learner
   should see if it went right.
7. **Measurement checkpoints, with fault branches.** At defined points the learner measures and records a
   value. Each checkpoint gives: where to measure, meter setting, expected range or pattern, and — for
   each plausible wrong result — the next check to make. This is the fault-finding spine of the pack.
8. **Common mistakes.** The errors practitioners actually see, what each one looks like, and how the
   checkpoints catch it. Written from practice, not invented for completeness.
9. **Just-in-time theory.** The minimum explanation needed for *this* job, placed after the learner has
   met the problem it explains. Linked to reference-library material for depth, never required before
   starting.
10. **Practice variation.** A second version of the job with one thing changed — different load,
    different fault, different layout — so the learner practises judgement, not memorised sequence.
11. **Evidence to capture.** Exactly what to record: measurements, verdict, photographs if a camera is
    available, customer/observer notes. The pack defines the evidence; the app stores it (§6, §7).
12. **Sign-off.** Who can sign this job off, at which evidence level, and against which checklist.
    Self-completion is recorded as "practised", never as "supervised" or "independent-verified".

### 4.2 Writing rules for packs

- Plain language first; technical term introduced when the job needs it, then used consistently.
- Every measurement states meter setting and where the leads go.
- Expected values are given as ranges or patterns with the reason, never as a single magic number, unless
  the source is cited and reviewed.
- No regulation, price, or brand is stated unless verified and sourced (§8.2). "Check local requirements"
  is honest; an invented rule is not.
- Each pack must be usable printed on paper, in sunlight, with dirty hands (§7). If it only works on a
  screen indoors, it is not finished.

## 5. Practice progression and kit tiers

Competence is built by graded exposure to real kit, not by reading about bigger systems.

### 5.1 Progression

| Step | Setting | Supervision | What changes |
|---|---|---|---|
| A | Practice board / rig | Self-paced, checklist | Mistakes are cheap; faults can be planted safely |
| B | Supervised DC work | Mentor or experienced practitioner present | Real batteries, real loads, real customer constraints |
| C | Supervised inverter work | Mentor present, narrower scope | Higher-energy stage; stricter gates; no lone working |
| D | Independent within scope | Verified after the fact | Learner plans, does, tests, hands over; evidence reviewed |

Movement from one step to the next requires the observed job for that step (§3), not time served and not
packs read. A learner who fails an observed job repeats practice variations (§4.1.10), not the whole
stage.

### 5.2 Kit tiers

Packs must declare the minimum kit tier they need, so a learner, school, or mentor can see what is
possible with what they have. Tiers describe function, not brands or prices.

| Tier | Contents in principle | Unlocks |
|---|---|---|
| 0 — No kit | Phone or printed packs only | Theory, planning, measurement reasoning, simulations |
| 1 — Hand tools + meter | Basic hand tools, multimeter, practice board materials | Stages 0–2 practice; battery checks |
| 2 — Practice rig | Panel, controller, battery, DC loads, fusing, cable, connectors on a rig | Stage 3; planted-fault practice |
| 3 — Supervised real system | Customer or training-centre system, mentor present | Stages 4–5 observed jobs |
| 4 — Learner's own job kit | Tools and test equipment the learner carries to work | Stage 6 and independent work within scope |

Open questions about real kit access are listed in §11.2; the tiers must be validated against what
learners and training sites in Zimbabwe actually have, can borrow, or can share. A pack that silently
assumes Tier 3 kit while claiming Tier 1 is a quality-gate failure.

## 6. Evidence levels and capstone

### 6.1 Evidence levels

Every job record carries one evidence level. Levels describe *how the work was witnessed*, not how
confident the learner feels.

| Level | Meaning | Who attests | Counts towards |
|---|---|---|---|
| Watched | Learner saw the job done (in person, or audio/video/text walkthrough) | Learner records it | Readiness to practise only |
| Practised | Learner did the job on a board/rig, self-checked against checkpoints | Learner, with measurements recorded | Readiness for supervised work |
| Supervised | Learner did the job with a mentor/practitioner present who could intervene | Named supervisor signs the checklist | Stage completion (Stages 1–5) |
| Independent-verified | Learner did the job alone within scope; evidence reviewed afterwards by a verifier | Named verifier reviews measurements, record, and result | Stage 6 and the pathway claim |

Rules:

- The app must never upgrade a level automatically. Reading, watching, or passing a check cannot create
  "supervised" evidence.
- Supervisor and verifier are named people, recorded with the job. Anonymous sign-off is not sign-off.
- Evidence includes the measurements, not just a tick. A verdict without the readings behind it cannot be
  verified later.
- Photographs are supporting evidence, never required evidence: a learner without a camera must still be
  able to complete the pathway on paper records and measurements.

### 6.2 Capstone

The capstone is the pathway's public test of its own promise (§2). It has two parts, both at
independent-verified level:

1. **Unfamiliar fault-finding.** A system the learner has not seen, with one or more faults. The learner
   must make it safe, measure, state a diagnosis with evidence, repair within scope or escalate
   correctly, and prove the result.
2. **Complete job.** A full install or substantial repair from customer brief to handover, planned and
   executed by the learner, with load list, measurements, and handover record.

Passing the capstone supports one claim only: this learner has demonstrated these jobs, at this evidence
level, within this scope, on these dates. It does not by itself create a certificate, licence, or
regulatory status (§11). What VECTOR may call the result, and who may verify it, are open questions for
the owner (§11.2).

## 7. App and offline principles

Offline is not a feature; for this audience it is the condition of use. The app is centred on jobs, not
courses.

### 7.1 Home screen

Four entry points, in this order:

1. **Continue my job** — resume the pack in progress, at the step left.
2. **Fix something** — start from a symptom ("lights dim", "battery not charging") and reach the relevant
   checkpoints and fault branches.
3. **My evidence** — jobs done, evidence levels, measurements, sign-offs, and what is still missing for
   the next stage.
4. **Get job packs** — obtain, share, and manage packs offline (below).

Courses and the reference library are reachable, but they are not the home screen and not the path.

### 7.2 Offline and sharing principles

- **Small packs.** Each job pack is a small, self-contained download. A learner takes one job, not a
  whole course, when data or storage is scarce. Pack size is shown before download.
- **Phone-to-phone and memory-card sharing.** Packs must be shareable without a network: exportable as
  files that can move by Bluetooth, memory card, or cable, and importable by another VECTOR install.
  Sharing a pack must not require an account on either side.
- **No account.** Learning, evidence, and progress work without sign-up, login, or connectivity. Any
  future account feature must be optional and must never gate a job pack or an evidence record.
- **Local progress.** Progress and evidence live on the device first. Losing connectivity loses nothing;
  changing phones is handled by export, not by a server.
- **Printable checklists.** Every pack's safety gate, steps, checkpoints, and sign-off can be printed or
  copied by hand and used on paper. Paper evidence can be recorded back into the app later.
- **Sunlight-readable.** High contrast, large touch targets, no meaning carried by colour alone. Designed
  for outdoor use on a low-end phone.
- **Text and audio before video.** Text is the canonical form. Audio supports learners who prefer
  listening or have limited reading time. Video is an enhancement, never the only way to get a step, a
  value, or a safety rule — and never required for sign-off.
- **Simulation in its place.** The current DC-only simulation engine is a practice aid for measurement
  reasoning (Tier 0), clearly labelled as simulation. It never substitutes for a measurement on real kit.

## 8. Content rebuild process and quality gate

### 8.1 Rebuild process

1. **Existing lessons as quarry.** The 90 lesson documents are source material, not a syllabus. Pack
   authors mine them for explanations, values, and diagrams, then rewrite to the job-pack template (§4).
   Provenance metadata is carried over so every claim keeps its source.
2. **Practitioner review in Zimbabwe.** Each pack is reviewed by people who do this work locally: Are the
   tools and alternatives realistic? Are the common mistakes the real ones? Is the scope the scope of
   actual paid work? Reviewer names/roles are recorded per pack.
3. **Test on real kit.** Each pack is followed, step by step, on the kit tier it declares, by someone
   other than its author. Checkpoints and expected ranges must match what the meter actually shows.
4. **Learner piloting.** Learners at the intended starting point use the pack with minimal help. Where
   they stall, misread, or improvise unsafely, the pack — not the learner — is treated as wrong first.
5. **Revise and version.** Packs carry a version and review status. A pack that has not passed steps 2–4
   is labelled prototype in the app.

Until a pack completes this process, it must not be presented as reviewed, and the published courses
remain the published material.

### 8.2 New quality gate

The existing content gate (structure, metadata, provenance) is kept and extended. A job pack may not ship
as "reviewed" unless:

- [ ] All twelve template sections (§4.1) are present and in order.
- [ ] Safety gate and stop rules are explicit and precede the steps.
- [ ] Every checkpoint has meter setting, lead placement, expected range or pattern, and at least one
  fault branch.
- [ ] Tools/materials name functions and local alternatives; no unverified brand, price, or regulation
  appears anywhere in the pack.
- [ ] Declared kit tier matches what the steps actually require.
- [ ] Evidence and sign-off sections state level, attester, and checklist.
- [ ] Provenance is recorded for technical claims; unreviewed claims are labelled as such.
- [ ] Practitioner review, real-kit test, and learner pilot are recorded with names/roles and dates — or
  the pack ships labelled prototype.

## 9. Kept, frozen, removed

| Disposition | What | Why |
|---|---|---|
| **Kept** | Offline-first PWA; provenance/competency metadata; content gate; DC simulation as labelled practice aid; existing lesson content as quarry and reference | These are strengths the redesign builds on |
| **Frozen** | The eight non-flagship courses, as a reference library: readable, searchable, linked from packs; no new lessons, no pathway promises | Stops breadth competing with depth; preserves prior work honestly |
| **Removed from learner view** | Course-first home screen; lesson completion as the headline progress measure; knowledge-check pass as a completion claim | These measure the wrong finish line (§1) |

"Removed from learner view" does not mean deleted. Material stays available as reference; it stops being
presented as the route to employability. Nothing is deleted until the flagship pathway has pilot evidence
(§10) that it serves learners better.

## 10. Roadmap and pilot metrics

| Phase | Work | Exit condition |
|---|---|---|
| 0 — Prototype slice | First three job packs; schema, loader, tests; `#/jobs` and `#/job?id=...`; home entry point (§12) | Owner can walk the three packs end to end and judge the shape |
| 1 — Practitioner review | Zimbabwean practitioners review Packs 1–3; scope and kit tiers validated; jurisdictional/safety requirements verified or explicitly left open | Review recorded per pack; no invented requirements remain |
| 2 — Real-kit and learner pilot | Packs tested on declared kit tiers; small learner pilot at intended starting point | Pilot metrics below reported honestly, including failures |
| 3 — Complete Stages 0–3 | Fill gaps so the first half of the pathway is coherent and sign-off-able | Observed jobs for Stages 1–3 run with named supervisors |
| 4 — Supervised stages | Stages 4–5 packs, mentor/assessor model in operation | Supervised installs completed and evidenced |
| 5 — Capstone and claim | Capstone design, verifier model, decision on what completion may be called | First independent-verified capstones; claim wording approved by owner |

**Pilot metrics** (Phase 2, then every phase): measure jobs, not clicks.

- Completion: proportion of pilot learners reaching each observed job.
- Safety: safety-gate failures, stop-rule triggers, and any unsafe act — reported as counts with context,
  never hidden in an average.
- Diagnosis: proportion of planted faults found by measurement, and median checks taken to find them.
- Independence: help requests per pack, and where in the pack they occur.
- Evidence quality: proportion of records a verifier can judge from the measurements alone.
- Access: pack sizes, sharing method used, device and kit tier actually available to pilot learners.
- Language: where wording, language support, or audio was needed (§11.2).

A phase does not pass because its content exists. It passes when its exit condition is evidenced.

## 11. Scope boundaries, assumptions, open questions

### 11.1 Scope boundaries

- **In scope for the first pathway:** small off-grid solar PV for DC loads; supervised inverter stage;
  fault-finding across panel, controller, battery, wiring, and load; handover and evidence.
- **Out of scope until Zimbabwean requirements are verified:** grid-tied systems and distribution-board
  work. These stay out of the first pathway entirely — not as advanced packs, not as "awareness" material
  that implies permission. The boundary is revisited only with verified jurisdictional and safety
  requirements and practitioner review.
- **No invented regulations, prices, or brands** — in packs, in the app, or in marketing. Where a
  requirement is unverified, the material says so and tells the learner to check, stop, or escalate.
- **No certification claim** is made by this blueprint. Completion wording depends on the mentor/assessor
  model and on verified requirements.

### 11.2 Assumptions and open questions for the owner

Assumptions made above, each needing confirmation:

1. Learners have, or can regularly access, an Android phone capable of running the PWA offline, and can
   obtain packs at least occasionally.
2. Practice rigs (Tier 2) can be provided by training sites, mentors, or shared learner groups;
   individual ownership is not assumed.
3. Practitioners in Zimbabwe are willing to review packs and supervise or verify observed jobs, in some
   model yet to be designed.

Open questions, in the order they block work:

1. **Learner starting point.** What literacy, numeracy, language, and prior electrical experience should
   Stage 0 assume? This sets pack wording and pilot recruitment.
2. **Kit access.** What kit do target learners and sites actually have, borrow, or share? This validates
   or revises the tiers in §5.2.
3. **Language support.** Is English sufficient, or are Shona and/or Ndebele glossaries and audio needed
   for safety-critical terms first? To be validated with learners, not assumed either way.
4. **Mentor/assessor model.** Who supervises, who verifies, how are they recognised, and what stops
   sign-off becoming a formality?
5. **Certification claims.** What may VECTOR truthfully call pathway completion, given verified
   requirements and the assessor model?
6. **Customer access.** Where do supervised real jobs (Stages 4–6) come from, and who carries
   responsibility for work done in customers' homes?
7. **Reference library.** How long do the frozen courses stay published, and what evidence would justify
   retiring them?

## 12. First slice: what is being built now

On branch `redesign/job-first-v1`, as a prototype for owner judgement:

- Job Packs 1–3: (1) multimeter and battery checks; (2) DC lighting; (3) panel, controller, and battery
  on a practice rig.
- Job-pack schema, loader, and tests, enforcing the §4.1 template.
- Routes `#/jobs` (jobs list) and `#/job?id=...` (job view).
- A home entry point centred on jobs (§7.1), alongside — not yet replacing — the published courses.

The slice proves shape, not competence: the packs are unreviewed, have not been tested on real kit or
piloted with learners, and make no claim on learners until §8's process has run. Its job is to let the
owner decide, on something concrete, whether job-first is the right direction — before the far larger
work of review, piloting, and Stages 4–6 begins.
### Fix round after review (pack version 0.2.0)

Muse's review of the first slice returned "do not merge yet". The fix round
on the same branch addresses the blockers without claiming review:

- Prototype/supervision warning on Home, navigation ("Jobs (prototype)") and
  before the pack cards on `#/jobs`.
- Pack 2 unpowered short test corrected: with the fuse removed the positive
  path is open at the holder, so the test measures from the load side of the
  fuse holder to negative, segment by segment; polarity is proved at the
  battery-side holder terminal before fuse insertion. Regression tests pin
  the method.
- Cable/fuse/switch sizing taught with method, worked examples (standard
  copper resistance, assumptions stated) and smallest-conductor/DC-rating
  rules in Packs 2 and 3; prototype work uses a supervisor-approved kit with
  known ratings.
- Pack 3 matching covers PWM versus MPPT, temperature-corrected Voc,
  named current limits, battery charge-current limits and load rating, with
  recorded values required.
- App: safety-gate confirmation locks steps, prerequisite/step order are
  enforced (supervisor override recorded), checkpoint readings persist,
  assessor name/date/result gate any "supervised" claim, ticks are labelled
  "my checklist", and sign-off levels are labelled targets.
- Rendered pack is a short job card (scope, diagram, safety gate, steps)
  with tools/theory/mistakes/glossary in a collapsed reference appendix and
  a print affordance. Schema requires scope, kit tier, glossary and
  diagrams; reviewed/approved status requires reviewer and date; loader
  validates duplicate sequence, unknown prerequisites and cycles.

Still not done, and still blocking a merge claim of approved training:
practitioner review on real kit, full repo test/lint/build in a real
checkout or CI, learner pilot, and the mentor/assessor model.


### UI and material redesign round (pack version 0.3.0)

Phone screenshots of the 0.2.0 preview showed unreadable near-white
call-to-action buttons, a translucent bottom navigation with text
bleed-through, clipped/overlapping jobs-list cards and merged diagram
leads. At thousands of learners those are completion and safety failures,
not cosmetic ones, so this round rebuilt the surface rather than patching
it. See `docs/DESIGN_SYSTEM.md` for the system and its scale rationale.

- Field design system (`src/styles/field.css`, loaded last): AA-contrast
  tokens, system font stack, 52px primary touch targets, visible focus,
  opaque bottom navigation with safe-area padding, amber/red reserved for
  safety and stop states. Legacy course/lab views inherit tokens, buttons,
  cards and navigation.
- Home is pathway-first: next-job hero with one primary action, pathway
  progress and timeline, designed prototype banner, courses demoted to a
  reference section. Jobs owns a bottom tab; Courses moved to More.
- Jobs list is a vertical pathway timeline with sequence nodes,
  done/current/locked states, time/kit/evidence chips and short outcome
  bullets (`outcomeSummary`, schema-required).
- A job pack is a guided workflow — Before you start, Do the job, Prove
  it, Hand over — with sticky progress header, phase tabs and a sticky
  next-action bar. Current step emphasised, completed steps collapsed,
  locked steps preview-only, explanation behind expandables. Initially
  visible text falls from roughly 6,100-6,800 words to about 2,500 per
  pack without deleting safety content.
- Diagrams redrawn large and labelled: Pack 1 red/black leads on separate
  paths to +/COM/V; Pack 3 draws the battery fuse and +/- polarity its
  alt text promises. Print expands sizing/matching guides and appendix.
- Material fixes from re-review: Pack 2 checkpoint c2 rewritten to the
  sizing-guide rule (smallest conductor including lamp leads, holder and
  connectors; DC and interrupt ratings; recorded figures) with regression
  test; defined design targets (voltage drop, fuse headroom) labelled as
  targets, not regulations; Pack 3 worked Voc temperature-correction
  example with margin in volts and an explicit fuse-out/breaker-open
  polarity check before tightening; evidence, assessor and reading inputs
  gated like steps; supervisor override must name the supervisor; sign-off
  shown as recorded only on a pass; focus restored after re-render; step
  untick cascades; reviewer date shape and review evidence enforced for
  approved packs; quarantine cascades to dependents; sizing/matching
  guides required by schema where a pack teaches those choices
  (`guideRequirements`).

Still prototypes: `needs-practitioner-review`, warnings intact, not merged
to `main`. Practitioner review on real kit, a learner pilot and the full
repo test suite in a real checkout remain the gates.


### Material overhaul v0.4.0 (2026-12-15)

The first three packs were overhauled to the template standard every future pack must copy:
one story across the pathway (Mrs Ncube; battery B-01, lamps L1/L2, switch S1, fuse F1, panel P-01,
controller C-01, rig R-01); an Understand first theory phase gating the steps (§2.1); structured
fault-finding scenarios; decision guides with worked examples and a your-turn calculation; customer
scripts including honest limits and refusal; record sheets; shared-kit check-out/check-in; observable
checkpoint pass criteria with remediation loops; and content quality gates enforced as tests.
Packs remain `needs-practitioner-review` prototypes.

### Jobs 4-6 to the v0.4.0 standard (2026-12-15)

Jobs 4-6 extend the pathway to six packs, same story and labelled kit growing
with the system (P-02, B-02, C-02, I-01, FR-01): Job 4 sizes on paper from a
load audit (600 Wh/day practice load, 800 Wh with losses, 280 W of panel,
120 Ah bank, 720 Wh usable — practice figures labelled as assumptions, no
invented Zimbabwe solar data, prices or brands); Job 5 builds two panels in
series (51.6 V corrected string Voc against a 75 V practice limit) and two
matched batteries in parallel (12 V, 120 Ah) on the ground/practice frame;
Job 6 adds an 800 W practice inverter for isolated AC loads only (470 W worst
start, 78 A DC at full load, 0.11 V cable drop), with no grid, distribution
board, house AC wiring or backfeed ever. Theory before touch and only the
theory that makes you do the job well apply unchanged; material quality gates
now cover all six packs. Packs remain `needs-practitioner-review` prototypes;
practitioner review, learner pilot and full repo tests remain the merge gates.
Bundle note: packs are still eager-loaded JSON for offline use; six packs
roughly double pack payload, so lazy pack loading should be assessed before
the pathway grows further.

### Jobs 7-9 to the v0.4.0 standard (2026-12-15)

Jobs 7-9 complete the nine-pack pathway, same story and labelled kit:
Job 7 fault-finds a dead system on the practice rig (symptom versus cause,
half-split test points T1-T4, volts under load, open/short/high-resistance
signatures, supervisor-seeded faults, prove the repair; worked example: a
2.6 V drop at 20 A is 0.13 ohm making 52 W of heat at a bad terminal);
Job 8 is the service visit (inspection route panel to loads, readings
trended against Jobs 5-6 handover baselines, settings and load-growth
audit, green/amber/red report, honest no-sale; practice trend: charge
current down 30%, a new load taking 600 Wh to 900 Wh against 720 Wh
usable); Job 9 is the observed capstone (interview, load audit, sizing,
parts list, build DC plus inverter, prove charging and loads, one seeded
fault, one mid-job customer change, handover with teach-back; critical-fail
items — safety gate skipped, protection bypassed, polarity unchecked,
invented readings — end the attempt with a remediation and retry path).
Completion claims supervised practice-rig competence only: not a licence,
not roof, grid or house-wiring work. Theory before touch and only the
theory that makes you do the job well apply unchanged; material quality
gates and diagram geometry tests now cover all nine packs. Packs remain
`needs-practitioner-review` prototypes; practitioner review on real kit, a
learner pilot and full repo tests in a real checkout remain the merge
gates. Bundle note: nine packs are still eager-loaded JSON for offline
use; payload roughly triples the original three packs, so lazy pack
loading (per-pack chunks cached by the service worker) should be assessed
before any further pathway growth, weighed against offline reliability on
low-end phones.
