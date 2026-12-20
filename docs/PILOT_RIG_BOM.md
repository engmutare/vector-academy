# VECTOR pilot rig R-01 — bill of materials

One shared rig serves Jobs 1–9 for a pilot cohort of 10–20 learners
working in supervised groups. Specs are the practice labels the packs
teach from; manuals for the actual kit bought prevail over every
practice value here. **Prices are TBD — none are stated in the packs
and none are invented here.** Get written Harare quotes (suggested:
Electrosales, Halsteds, Taqon Electrico, Solartech Systems, or the
centre's usual electrical supplier), record date + supplier + quote
reference in the last column, and total the rig before committing.

## Core rig (Jobs 3, 5–9)

| Item | Qty | Specification (practice label) | Price (USD) |
|---|---:|---|---|
| Panel P-01, P-02 | 2 | 140 W class each; Voc 24.0 V, Vmp 20 V, Imp 7.0 A, Isc 7.5 A; readable label | TBD — quote |
| Controller C-01 | 1 | PWM or MPPT for Job 3 matching exercise, with manual | TBD — quote |
| Controller C-02 | 1 | 30 A MPPT, max PV voltage 75 V, with manual | TBD — quote |
| Battery B-01, B-02 | 2 | 12 V 60 Ah sealed lead-acid, matched pair (same chemistry/type/age), no watering | TBD — quote |
| Inverter I-01 | 1 | 800 W continuous, 1600 W surge, pure sine, with manual | TBD — quote |
| Ground frame R-01 | 1 | Stable ground frame, panel clamps, rain run-off tilt; no roof work | TBD — quote/fabricate |
| Fridge FR-01 (practice load) | 1 | ~80 W running, ~400 W start surge label, or labelled equivalent load | TBD — quote/borrow |
| TV + fan (practice loads) | 1 ea | TV ~40 W, fan ~30 W labels suiting I-01 output | TBD — quote/borrow |
| DC lamps L1, L2 + switch S1 | 2 + 1 | 12 V labelled lamps; DC-rated switch | TBD — quote |

## Protection and wiring (values from the packs' worked table)

| Item | Qty | Specification | Price (USD) |
|---|---:|---|---|
| Fuse F1 + holder | 2 (1 spare) | 40 A practice (30 A × 1.25), DC rating ≥32 V, stated interrupt rating | TBD — quote |
| Fuses F2, F3 + holders | 2 + 2 spare | 50 A each practice (78 A ÷ 2 × 1.25), DC ≥32 V, stated interrupt rating | TBD — quote |
| Fuse F4 + holder | 2 (1 spare) | 100 A practice (78 A × 1.25), DC ≥32 V, stated interrupt rating | TBD — quote |
| Lamp-branch fuse FL + holder | 2 | 3 A practice on 1.5 mm² | TBD — quote |
| Job 2 / Job 3 stage fuses | 2 ea | 3 A (Job 2 lamps), 25 A (Job 3, 20 A × 1.25) — rig relabelled as it grows | TBD — quote |
| Main + battery-lead cable | as measured | 16 mm², rated ≥50 A on battery leads, equal-length pair | TBD — quote |
| Inverter cable | 1 run | 25 mm² copper, ~1 m one way, lugs rated ≥100 A | TBD — quote |
| Lamp cable | as measured | 1.5 mm² twin, known rating | TBD — quote |
| PV/string cable + MC4 | as measured | Matching MC4 type/make, correct pins and seals | TBD — quote |
| Busbars + covers | 1 pair | Rated above bank current, insulated mounts, live-metal covers | TBD — quote |
| Lugs, terminals, heat-shrink, ties, clips, labels, terminal covers | 1 set | Matched to cable sizes; polarity labels both ends | TBD — quote |

## Tools (shared set)

| Item | Qty | Specification | Price (USD) |
|---|---:|---|---|
| Digital multimeter + leads | 2–4 | DC volts, continuity, resistance; manual/dial photo kept with kit | TBD — quote |
| DC clamp meter | 1 | Required Jobs 7, 9; "if kit has one" Jobs 6, 8 | TBD — quote |
| Insulated screwdrivers, spanners/sockets, pliers | 1 set | Sized to rig terminals | TBD — quote |
| Wire cutter/stripper, crimp tools | 1 set | Matched to cable, lugs and MC4 pins | TBD — quote |
| Panel covers (opaque) | 2 | Cover P-01/P-02 during connection work | TBD — quote/fabricate |
| Torch/headlamp, tape measure, marker, labels | 1 set | — | TBD — quote |
| Calculator, notebooks, printed record sheets | per learner | Record sheets from pack fields; print before cohort starts | TBD — print cost |

## Centre checklist before cohort 1

- [ ] Every label above read and recorded; any kit whose label differs
      from the practice label gets its sums reworked by the supervisor
      before learners touch it.
- [ ] Fuse DC + interrupt ratings confirmed in writing from datasheets;
      unknown interrupt rating = no-go (packs state this gate).
- [ ] Manuals for C-01, C-02, I-01, batteries printed or saved offline.
- [ ] Rig total cost recorded here with quote dates. Supervisor hours
      per learner estimated from `docs/PILOT_GUIDE.md` session plan.
- [ ] Spare fuses of every fitted rating on site; a bigger spare is
      never a repair.
