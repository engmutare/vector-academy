# VECTOR field design system

Why this exists, in scale terms: VECTOR aims to reach thousands of learners
in Zimbabwe, offline, on low-end phones, often in bright light, with varied
literacy and confidence, doing real electrical work. At that scale, UI
quality is not decoration. An unreadable button, a wall of text or an
ambiguous diagram is multiplied by thousands into non-completion, support
burden and — where safety instructions are missed — incidents. A design
system means every future job pack and view inherits the quality instead of
each author reinventing layout.

Judge every choice against one learner: first time, one-handed, in
sunlight, on a cheap Android phone, offline. Can they always tell **where
they are, what to do next, and when to stop**?

Implementation: `src/styles/field.css`, loaded last in `src/main.ts`. It
remaps the legacy tokens so existing course/lab views inherit the system
without being rewritten. New work uses the classes below; do not add
one-off inline styles for layout, colour or type.

## Tokens

| Token | Value | Use |
|---|---|---|
| `--field-bg` | `#f6f4ee` | Page background |
| `--field-surface` | `#ffffff` | Cards, nav, inputs |
| `--field-ink` | `#14202e` | Primary text (>12:1) |
| `--field-ink-2` | `#3d4f63` | Secondary text (>7:1 on white) |
| `--field-primary` | `#0b4fd6` | Primary actions, current step (white text >6:1) |
| `--field-success` | `#146c43` | Completed states only |
| `--field-safety-bg/ink/line` | `#fff3d6 / #5f3d00 / #b97d00` | Safety gate, prototype warning |
| `--field-stop*` | `#b3261e` family | Stop rules and step warnings only |

Rules:

- **Amber and red are reserved for safety and stop states.** Never use them
  for decoration, marketing or ordinary errors of navigation; if everything
  is amber, nothing is.
- Text and controls meet WCAG AA. No pale text on pale backgrounds, ever —
  the near-white-on-pale call-to-action buttons this system replaced are
  the cautionary tale.
- **System font stack only.** No webfont downloads: data cost, offline
  reliability and low-end rendering all argue against them. Body text is
  16px/1.55 (also stops iOS focus zoom), small text 14px, headings
  28–38 / 21 / 17px.
- Touch targets are 52px for primary actions, 48px minimum elsewhere;
  checkboxes are 28px inside a 48px hit area. Inputs are 52px, 16px text.
- Focus is a 3px outline, always visible. Re-rendering a view must restore
  focus to the control the learner just used.
- `prefers-reduced-motion` disables animation. Motion never carries
  meaning on its own.
- Bottom navigation is **opaque** with safe-area padding. Translucent bars
  let page text bleed through labels in sunlight.
- Layout must hold at 360–430px widths with no clipped or overlapping
  cards: `min-width: 0` on grid/flex children, wrapping chip rows, fluid
  type.
- **Chrome budget (phone)**: app header 56px + sticky progress 98px +
  next-action bar 52px + bottom nav 61px = 267px, about 33.5% of a 797px
  viewport, leaving ~65%+ for content. Anchor landings use
  `--field-anchor-offset` (170px = 56 header + 4 gap + 98 sticky + 12
  breathing room) so headings never hide under sticky chrome; the
  next-action label is short with ellipsis as backstop and the full
  wording in `aria-label`, so it can never overflow the bar.

## Components

- **Buttons**: `.btn` solid primary; `.btn-secondary` white with strong
  border and dark text; `.btn-ghost` for tertiary; `.btn-block` for the
  one primary action on a phone screen. One primary action per screen.
  Locked jobs use `.btn-locked` (muted, dashed, lock glyph): previewable,
  never full-strength, so primary blue always means "do this now".
- **Prototype banner**: `.prototype-banner`, amber, before any pack is
  offered. Designed, short, impossible to mistake for content.
- **Chips**: `.chip` for time, kit, target evidence level and state.
  Targets are always labelled "target, not yet achieved".
- **Pathway timeline**: `.pathway` / `.pathway-item.is-done|is-current|is-locked`
  with numbered nodes. Sequence and lock state are visible at a glance;
  outcome is 3–5 short bullets (`outcomeSummary`), never the full
  finished-result paragraph on a list surface.
- **Job workflow**: four phases — *Before you start* (outcome, kit check,
  safety gate), *Do the job* (steps), *Prove it* (checkpoints and reading
  inputs), *Hand over* (evidence, assessor, sign-off) — with a sticky
  progress header (phase, step count, phase tabs) and a sticky next-action
  bar that always names the single next thing to do.
- **Steps**: action first, expected result where a checkpoint applies,
  stop/warning box where relevant, explanation behind a *Why / detail*
  expandable. Current step is outlined in primary; completed steps
  collapse; locked steps say why they are locked.
- **Checkpoints**: bordered in primary, expected range in a tinted box,
  fault branches behind an expandable, reading input gated until its step
  is reached.
- **Diagrams**: large inline SVG, labelled, high contrast. Red is always
  positive, black always negative, leads never share a path, and the
  drawing must show everything the alt text promises (fuse, polarity,
  terminal names). Alt text and drawing are reviewed together. viewBox
  width 640 with no label below 26 units, so labels render at ≥13px on a
  340px-wide phone; terminal dots at every connection; no wire crosses
  any text; the figcaption is the only caption.
- **Print**: the printed job card expands every guide and appendix section
  before printing and hides navigation chrome. What a learner takes to the
  rig must include the sizing/matching method the steps refer to.

## Material rules that accompany the UI

- Shorten by restructuring, never by deleting safety content: outcome
  bullets up front, explanation behind expandables, reference appendix
  collapsed.
- A pack that chooses cables or protection must carry a sizing guide; a
  pack that matches components must carry a matching guide. Declared via
  `guideRequirements` in the schema, enforced at load.
- Numbers are taught, not asserted: worked examples with stated
  assumptions, defined design targets (for example voltage drop and fuse
  headroom) labelled as targets rather than regulations, and margins
  stated in volts.
- Honesty states are part of the design: ticks are a checklist, readings
  are evidence, sign-off shows as recorded only on an assessor pass, and
  a prerequisite override must name the supervisor.

## Performance and offline

No external assets, no webfonts, no new heavy dependencies. Job packs are
bundled JSON so the whole pathway works offline after install; keep packs
lean and prefer restructuring text over adding media. If bundle size
becomes a problem as the pathway grows, lazy-load pack JSON per route
rather than weakening offline behaviour.
