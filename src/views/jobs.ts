// Jobs views for the job-first redesign: pathway timeline (#/jobs) and one
// job pack (#/job?id=...) as a guided workflow — Understand first, Before
// you start, Do the job, Prove it, Hand over — rather than a document.
//
// THEORY BEFORE TOUCH: VECTOR exists to break the watch-copy-install
// pattern. No installation skill is taught without the theory that makes
// it safe and diagnosable, taught in the context of the job it protects.
// Steps stay locked until the theory check is self-marked complete (or a
// named supervisor overrides) AND the safety gate is confirmed.
//
// Honesty rules enforced here (see docs/REDESIGN_JOB_FIRST.md and
// docs/DESIGN_SYSTEM.md):
// - prototype/supervision warning appears before any pack is offered;
// - the safety gate must be confirmed before steps, readings or evidence
//   unlock, and each reading unlocks only when its step is reached;
// - a prerequisite override must name the supervisor who agreed it;
// - ticks are "my checklist", never evidence; readings are the evidence;
// - sign-off is only shown as recorded on a pass, with assessor name/date;
// - sign-off levels are labelled as targets, not achievements;
// - re-rendering restores focus to the control the learner just used, so
//   keyboard and screen-reader users are never dumped at the top.
// Progress is kept in localStorage, keyed by pack version, so a learner
// can put the phone down mid-job offline and pick up where they left off.

import { invalidJobPacks, jobPack, jobPacks, nextJobPack } from "../data/jobPacks";
import type { JobPack, JobPackCheckpoint, JobPackDiagram } from "../../schemas/jobPack";

const PROGRESS_KEY = "vector-job-progress-v2";

/**
 * Anchor landing offset at phone size: 56px app header + 4px gap + 90px
 * compact sticky progress header + 12px breathing room. field.css exposes
 * the same value as --field-anchor-offset; a test keeps the two in step so
 * step titles never land hidden under the sticky chrome.
 */
export const JOB_ANCHOR_SCROLL_MARGIN_PX = 162;

/**
 * Next-action pill reveal rule. At the no-scroll page top the fixed pill
 * sits over the sticky progress/phase card (which is low in the first
 * viewport), covering the phase tabs. So the pill stays hidden until the
 * learner has scrolled past that card: a sentinel placed immediately
 * after the card reports its viewport top, and the pill shows once the
 * sentinel reaches the anchor offset (the card has scrolled up under the
 * sticky chrome and can no longer be overlapped). Scrolling back to the
 * top hides it again. Pure so the threshold is unit-testable.
 */
export function nextBarShouldShow(
  sentinelTopPx: number,
  thresholdPx: number = JOB_ANCHOR_SCROLL_MARGIN_PX,
): boolean {
  return sentinelTopPx <= thresholdPx;
}

/** Reveal wiring per container, so re-renders never stack observers. */
const nextBarCleanups = new WeakMap<HTMLElement, () => void>();

function clearNextBarReveal(container: HTMLElement): void {
  nextBarCleanups.get(container)?.();
  nextBarCleanups.delete(container);
}

/**
 * Wire the pill's show/hide to the sentinel. The pill is fixed, so
 * showing/hiding it never shifts layout. While hidden it is
 * visibility:hidden + inert (field.css + below), so keyboard focus can
 * never land on it; if it hides while focused, focus moves to the
 * current phase tab instead of being dropped. Falls back to a passive
 * scroll listener where IntersectionObserver is unavailable.
 */
function wireNextBarReveal(container: HTMLElement): void {
  clearNextBarReveal(container);
  const sentinel = container.querySelector<HTMLElement>(".job-nextbar-sentinel");
  const bar = container.querySelector<HTMLElement>(".job-nextbar");
  if (!sentinel || !bar) return;

  const update = () => {
    if (!sentinel.isConnected) {
      clearNextBarReveal(container);
      return;
    }
    const show = nextBarShouldShow(sentinel.getBoundingClientRect().top);
    if (!show && bar.contains(document.activeElement)) {
      container
        .querySelector<HTMLElement>(".phase-tab.is-current")
        ?.focus({ preventScroll: true });
    }
    bar.classList.toggle("is-visible", show);
    bar.toggleAttribute("inert", !show);
    bar.setAttribute("aria-hidden", String(!show));
  };

  let cleanup: () => void;
  if (typeof IntersectionObserver !== "undefined") {
    const observer = new IntersectionObserver(update, {
      // Shrink the root from the top by the anchor offset: the callback
      // fires exactly when the sentinel crosses the reveal threshold,
      // in either scroll direction, and on resize/orientation change.
      rootMargin: `-${JOB_ANCHOR_SCROLL_MARGIN_PX}px 0px 0px 0px`,
      threshold: 0,
    });
    observer.observe(sentinel);
    cleanup = () => observer.disconnect();
  } else {
    const onScroll = () => update();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    cleanup = () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }
  nextBarCleanups.set(container, cleanup);
  // Set the correct state synchronously (page restored mid-scroll shows
  // the pill at once; page top keeps it hidden) before first paint.
  update();
}

interface PackProgress {
  /** Pack version this progress belongs to; a version change resets it. */
  version: string;
  safetyConfirmed: boolean;
  /** Theory check self-marked complete; labelled as self-marked in the UI. */
  theoryConfirmed: boolean;
  /** Named-supervisor override for the theory gate. */
  theoryOverride: boolean;
  prerequisiteOverride: boolean;
  /** Name of the supervisor who agreed the override; required to unlock. */
  supervisorName: string;
  steps: string[];
  evidence: string[];
  readings: Record<string, string>;
  assessor: { name: string; date: string; result: string };
}

interface JobProgress {
  packs: Record<string, PackProgress>;
  /** Pilot identity: shared centre devices must say whose record this is. */
  learnerName: string;
  centreName: string;
}

function emptyPackProgress(version: string): PackProgress {
  return {
    version,
    safetyConfirmed: false,
    theoryConfirmed: false,
    theoryOverride: false,
    prerequisiteOverride: false,
    supervisorName: "",
    steps: [],
    evidence: [],
    readings: {},
    assessor: { name: "", date: "", result: "" },
  };
}

function stringArray(value: unknown): string[] {
  return Array.isArray(value)
    ? value.filter((item): item is string => typeof item === "string")
    : [];
}

function stringRecord(value: unknown): Record<string, string> {
  if (!value || typeof value !== "object" || Array.isArray(value)) return {};
  const out: Record<string, string> = {};
  for (const [key, entry] of Object.entries(value as Record<string, unknown>)) {
    if (typeof entry === "string") out[key] = entry;
  }
  return out;
}

/** Parse stored progress defensively: corrupted data must never throw. */
export function parseJobProgress(raw: string | null): JobProgress {
  if (!raw) return { packs: {}, learnerName: "", centreName: "" };
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return { packs: {}, learnerName: "", centreName: "" };
    }
    const packsRaw = (parsed as Record<string, unknown>).packs;
    if (!packsRaw || typeof packsRaw !== "object" || Array.isArray(packsRaw)) {
      return { packs: {}, learnerName: "", centreName: "" };
    }
    const packs: Record<string, PackProgress> = {};
    for (const [packId, entry] of Object.entries(packsRaw as Record<string, unknown>)) {
      if (!entry || typeof entry !== "object" || Array.isArray(entry)) continue;
      const e = entry as Record<string, unknown>;
      const assessorRaw =
        e.assessor && typeof e.assessor === "object" && !Array.isArray(e.assessor)
          ? (e.assessor as Record<string, unknown>)
          : {};
      packs[packId] = {
        version: typeof e.version === "string" ? e.version : "",
        safetyConfirmed: e.safetyConfirmed === true,
        theoryConfirmed: e.theoryConfirmed === true,
        theoryOverride: e.theoryOverride === true,
        prerequisiteOverride: e.prerequisiteOverride === true,
        supervisorName: typeof e.supervisorName === "string" ? e.supervisorName : "",
        steps: stringArray(e.steps),
        evidence: stringArray(e.evidence),
        readings: stringRecord(e.readings),
        assessor: {
          name: typeof assessorRaw.name === "string" ? assessorRaw.name : "",
          date: typeof assessorRaw.date === "string" ? assessorRaw.date : "",
          result: typeof assessorRaw.result === "string" ? assessorRaw.result : "",
        },
      };
    }
    const root = parsed as Record<string, unknown>;
    return {
      packs,
      learnerName: typeof root.learnerName === "string" ? root.learnerName : "",
      centreName: typeof root.centreName === "string" ? root.centreName : "",
    };
  } catch {
    return { packs: {}, learnerName: "", centreName: "" };
  }
}

function loadProgress(): JobProgress {
  try {
    return parseJobProgress(window.localStorage.getItem(PROGRESS_KEY));
  } catch {
    storageFailed = true;
    return { packs: {}, learnerName: "", centreName: "" };
  }
}

/**
 * Storage failure must be loud, never silent: on a full or private-mode
 * phone the learner would otherwise lose every reading without knowing.
 */
let storageFailed = false;

function saveProgress(progress: JobProgress): boolean {
  try {
    window.localStorage.setItem(PROGRESS_KEY, JSON.stringify(progress));
    storageFailed = false;
    return true;
  } catch {
    storageFailed = true;
    return false;
  }
}

function storageWarning(): string {
  return storageFailed
    ? `<article class="card" role="alert" data-storage-warning><h2>Progress is not saving on this device</h2><p class="small">Storage is full or blocked. Readings and sign-off entered now may be lost when the app closes. Free space, leave private browsing, and tell your supervisor before you start.</p></article>`
    : "";
}

/** Progress for one pack; a pack-version change starts the checklist again. */
function packProgress(progress: JobProgress, pack: JobPack): PackProgress {
  const stored = progress.packs[pack.id];
  if (!stored) return emptyPackProgress(pack.version);
  if (stored.version !== pack.version) {
    // Pack updated mid-pilot: keep the learner's readings, evidence and
    // assessor record (pilot evidence must not vanish on an app update),
    // but reset both gates so changed safety/theory content is re-confirmed.
    return {
      ...stored,
      version: pack.version,
      safetyConfirmed: false,
      theoryConfirmed: false,
      theoryOverride: false,
      prerequisiteOverride: false,
    };
  }
  return stored;
}

/**
 * A sign-off pass only counts when the evidence behind it exists: every
 * step ticked, every reading recorded, every evidence item captured, and
 * a named assessor with a real, non-future date. A pass typed into an
 * empty record is not a pass.
 */
export function assessorPassValid(pack: JobPack, entry: PackProgress): boolean {
  if (entry.assessor.result !== "pass") return false;
  if (!entry.assessor.name.trim() || !entry.assessor.date.trim()) return false;
  const date = new Date(`${entry.assessor.date}T00:00:00`);
  if (Number.isNaN(date.getTime()) || date.getTime() > Date.now()) return false;
  if (normalizeSteps(pack, entry.steps).length < pack.steps.length) return false;
  if (pack.checkpoints.some((c) => !(entry.readings[c.id] ?? "").trim())) return false;
  const evidence = new Set(entry.evidence);
  return pack.evidence.every((item) => evidence.has(item.id));
}

/**
 * Steps are a sequence, not a set: only the longest ticked prefix counts.
 * Stored ticks beyond a gap (older app version, tampering) are ignored for
 * progress and gating rather than claiming later steps done out of order.
 */
export function normalizeSteps(pack: JobPack, ticked: string[]): string[] {
  const set = new Set(ticked);
  const prefix: string[] = [];
  for (const step of pack.steps) {
    if (!set.has(step.id)) break;
    prefix.push(step.id);
  }
  return prefix;
}

function esc(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

/** Small inline lock glyph for locked jobs (not an emoji, scales with text). */
export const LOCK_ICON = `<svg class="lock-icon" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>`;

function list(items: string[]): string {
  return `<ul>${items.map((item) => `<li>${esc(item)}</li>`).join("")}</ul>`;
}

export const SIGN_OFF_LABELS: Record<JobPack["signOff"]["level"], string> = {
  watched: "I watched it",
  practised: "I practised it",
  supervised: "I did it supervised",
  "independent-verified": "I did it myself and it was verified",
};

/** Short target label for chips; the full honesty wording stays nearby. */
export const SIGN_OFF_SHORT_LABELS: Record<JobPack["signOff"]["level"], string> = {
  watched: "watched",
  practised: "practised",
  supervised: "supervised",
  "independent-verified": "independent, verified",
};

export const KIT_LABELS: Record<JobPack["kitTier"], string> = {
  "personal-tools": "Personal tools",
  "shared-training-kit": "Shared training kit",
  "customer-job-kit": "Customer job kit",
};

export type PathwayState = "done" | "current" | "locked" | "available";

export interface PathwayEntry {
  pack: JobPack;
  doneSteps: number;
  totalSteps: number;
  readingsDone: number;
  signedOff: boolean;
  state: PathwayState;
  /** First unfinished prerequisite, when this job is locked. */
  lockedBy?: PathwayEntry;
}

/** Pathway state for Home and the jobs timeline, from stored progress. */
export function jobPathwaySummary(): {
  entries: PathwayEntry[];
  next: PathwayEntry | null;
  completedJobs: number;
} {
  const progress = loadProgress();
  const entries: PathwayEntry[] = jobPacks.map((pack) => {
    const entry = packProgress(progress, pack);
    const doneSteps = normalizeSteps(pack, entry.steps).length;
    const readingsDone = pack.checkpoints.filter(
      (c) => (entry.readings[c.id] ?? "").trim().length > 0,
    ).length;
    return {
      pack, doneSteps, totalSteps: pack.steps.length, readingsDone,
      signedOff: assessorPassValid(pack, entry),
      state: "available" as PathwayState,
    };
  });
  let currentAssigned = false;
  for (const entry of entries) {
    const prereqsDone = entry.pack.prerequisites.every((id) => {
      const pre = entries.find((e) => e.pack.id === id);
      return pre !== undefined && pre.signedOff;
    });
    if (entry.signedOff) entry.state = "done";
    else if (!prereqsDone) {
      entry.state = "locked";
      entry.lockedBy = entry.pack.prerequisites
        .map((id) => entries.find((e) => e.pack.id === id))
        .find((pre) => pre !== undefined && !pre.signedOff);
    }
    else if (!currentAssigned) {
      entry.state = "current";
      currentAssigned = true;
    }
  }
  return {
    entries,
    next: entries.find((e) => e.state === "current") ?? null,
    completedJobs: entries.filter((e) => e.state === "done").length,
  };
}

export function prototypeWarning(compact = false): string {
  if (compact) {
    return `
    <article class="prototype-banner is-compact" role="note" data-prototype-warning>
      <span class="banner-mark" aria-hidden="true">!</span>
      <div>
        <h2>Prototype — needs practitioner review</h2>
        <p><strong>Unreviewed prototypes, not approved training.</strong>
        Work supervised; stop rules are final.</p>
        <details class="banner-detail">
          <summary>What this means</summary>
          <p>Follow the equipment manuals. Do not use these packs for
          unsupervised work in a home until a practitioner has reviewed them
          on real kit.</p>
        </details>
      </div>
    </article>`;
  }
  return `
    <article class="prototype-banner" role="note" data-prototype-warning>
      <span class="banner-mark" aria-hidden="true">!</span>
      <div>
        <h2>Prototype — needs practitioner review</h2>
        <p><strong>These job packs are unreviewed prototypes, not approved training.</strong>
        Work supervised, follow the equipment manuals, and treat the stop rules as final.
        Do not use them for unsupervised work in a home.</p>
      </div>
    </article>`;
}

function chipsHtml(pack: JobPack, entry?: PathwayEntry): string {
  const stateChip =
    entry?.state === "done"
      ? `<span class="chip chip-done">✓ Signed off</span>`
      : entry?.state === "current"
        ? `<span class="chip chip-current">${entry.doneSteps >= entry.totalSteps ? "Checklist complete · sign-off pending" : entry.doneSteps > 0 ? `In progress · step ${entry.doneSteps + 1} of ${entry.totalSteps}` : "Start here"}</span>`
        : entry?.state === "locked"
          ? `<span class="chip chip-locked">${LOCK_ICON} Locked${entry.lockedBy ? ` — Job ${entry.lockedBy.pack.sequence} first` : ""}</span>`
          : "";
  return `<div class="chip-row">
    ${stateChip}
    <span class="chip">About ${pack.estimatedMinutes} min</span>
    <span class="chip">${esc(KIT_LABELS[pack.kitTier])}</span>
    <span class="chip" title="Target evidence level: ${esc(SIGN_OFF_LABELS[pack.signOff.level])} (target, not yet achieved)">Target: ${esc(SIGN_OFF_SHORT_LABELS[pack.signOff.level])}<span class="sr-only"> evidence level (target, not yet achieved)</span></span>
  </div>`;
}

/**
 * Inline diagrams. Large, labelled, high contrast, static safe SVG.
 * Red is always positive, black always negative, and the two leads never
 * share a path. Terminal dots mark every connection; no wire crosses text.
 */
function diagramSvg(diagram: JobPackDiagram): string {
  // viewBox width 640 rendered at ~340px => scale 0.53, so the smallest
  // label (26 units) renders at ~13.8px. No wire crosses any text, every
  // connection has a terminal dot, and the figcaption is the only caption.
  const ink = "#14202e";
  const red = "#c1271b";
  const muted = "#5b6b7a";
  const amber = "#b96a00";
  const common = `role="img" aria-label="${esc(diagram.altText)}" font-family="system-ui, sans-serif" fill="${ink}"`;
  if (diagram.kind === "battery-probes") {
    return `<svg ${common} viewBox="0 0 640 560">
      <rect x="36" y="170" width="240" height="190" rx="16" fill="#fff" stroke="${ink}" stroke-width="3"/>
      <rect x="76" y="138" width="40" height="32" fill="${ink}"/>
      <rect x="196" y="138" width="40" height="32" fill="${red}"/>
      <text x="96" y="163" text-anchor="middle" font-size="32" font-weight="700" fill="#fff">−</text>
      <text x="216" y="163" text-anchor="middle" font-size="32" font-weight="700" fill="#fff">+</text>
      <line x1="86" y1="220" x2="226" y2="220" stroke="${muted}" stroke-width="5" stroke-linecap="round"/>
      <text x="156" y="282" text-anchor="middle" font-size="30" font-weight="700">12 V battery</text>
      <line x1="96" y1="138" x2="84" y2="114" stroke="${muted}" stroke-width="6" stroke-linecap="round"/>
      <line x1="84" y1="114" x2="58" y2="88" stroke="${ink}" stroke-width="18" stroke-linecap="round"/>
      <line x1="216" y1="138" x2="228" y2="114" stroke="${muted}" stroke-width="6" stroke-linecap="round"/>
      <line x1="228" y1="114" x2="254" y2="88" stroke="${red}" stroke-width="18" stroke-linecap="round"/>
      <circle cx="96" cy="138" r="7" fill="#fff" stroke="${ink}" stroke-width="4"/>
      <circle cx="216" cy="138" r="7" fill="#fff" stroke="${red}" stroke-width="4"/>
      <text x="497" y="118" text-anchor="middle" font-size="28" font-weight="700">Multimeter</text>
      <rect x="390" y="140" width="214" height="330" rx="18" fill="#eef3f6" stroke="${ink}" stroke-width="3"/>
      <rect x="420" y="170" width="154" height="62" rx="8" fill="#e7f4e9" stroke="${ink}" stroke-width="3"/>
      <text x="497" y="212" text-anchor="middle" font-size="34" font-weight="700">DC V</text>
      <circle cx="497" cy="342" r="52" fill="#fff" stroke="${ink}" stroke-width="3"/>
      <path d="M497 290 V302 M460 305 L469 314 M534 305 L525 314 M445 342 H457 M549 342 H537" stroke="${ink}" stroke-width="4" stroke-linecap="round"/>
      <line x1="497" y1="342" x2="528" y2="311" stroke="${red}" stroke-width="6" stroke-linecap="round"/>
      <circle cx="497" cy="342" r="7" fill="${ink}"/>
      <text x="450" y="432" text-anchor="middle" font-size="26" font-weight="700">COM</text>
      <text x="545" y="432" text-anchor="middle" font-size="26" font-weight="700" fill="${red}">VΩ</text>
      <path d="M58 88 C150 16 330 30 368 140 C386 240 372 390 392 452 C402 470 424 474 450 470" fill="none" stroke="${ink}" stroke-width="7" stroke-linecap="round"/>
      <path d="M254 88 C360 20 560 24 612 120 C640 200 620 380 575 445 C565 460 556 466 545 470" fill="none" stroke="${red}" stroke-width="7" stroke-linecap="round"/>
      <circle cx="450" cy="470" r="11" fill="${ink}"/><circle cx="450" cy="470" r="4" fill="#fff"/>
      <circle cx="545" cy="470" r="11" fill="${red}"/><circle cx="545" cy="470" r="4" fill="#fff"/>
    </svg>`;
  }
  if (diagram.kind === "dc-lighting-parallel") {
    return `<svg ${common} viewBox="0 0 640 540">
      <path d="M216 390 H260 V350" fill="none" stroke="${red}" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/>
      <path d="M260 270 V110 H350" fill="none" stroke="${red}" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/>
      <line x1="422" y1="110" x2="570" y2="110" stroke="${red}" stroke-width="7" stroke-linecap="round"/>
      <line x1="480" y1="110" x2="480" y2="248" stroke="${red}" stroke-width="7"/>
      <line x1="570" y1="110" x2="570" y2="248" stroke="${red}" stroke-width="7"/>
      <line x1="480" y1="332" x2="480" y2="470" stroke="${ink}" stroke-width="7"/>
      <line x1="570" y1="332" x2="570" y2="470" stroke="${ink}" stroke-width="7"/>
      <line x1="216" y1="470" x2="570" y2="470" stroke="${ink}" stroke-width="7" stroke-linecap="round"/>
      <rect x="36" y="340" width="180" height="170" rx="16" fill="#fff" stroke="${ink}" stroke-width="3"/>
      <text x="118" y="425" text-anchor="middle" font-size="28" font-weight="700">Battery</text>
      <text x="118" y="468" text-anchor="middle" font-size="28">12 V</text>
      <text x="190" y="398" text-anchor="middle" font-size="32" font-weight="700" fill="${red}">+</text>
      <text x="190" y="478" text-anchor="middle" font-size="32" font-weight="700">−</text>
      <rect x="238" y="270" width="44" height="80" fill="#fff" stroke="${ink}" stroke-width="3"/>
      <path d="M260 342 C244 326 276 314 260 298 C248 286 254 278 260 278" fill="none" stroke="${red}" stroke-width="5" stroke-linecap="round"/>
      <text x="294" y="318" font-size="28" font-weight="700">Fuse</text>
      <line x1="350" y1="110" x2="408" y2="62" stroke="${ink}" stroke-width="7" stroke-linecap="round"/>
      <text x="386" y="42" text-anchor="middle" font-size="28" font-weight="700">Switch</text>
      <circle cx="480" cy="290" r="42" fill="#fff" stroke="${ink}" stroke-width="3"/>
      <circle cx="570" cy="290" r="42" fill="#fff" stroke="${ink}" stroke-width="3"/>
      <polyline points="480,248 464,268 496,286 464,304 480,332" fill="none" stroke="${amber}" stroke-width="5" stroke-linejoin="round"/>
      <polyline points="570,248 554,268 586,286 554,304 570,332" fill="none" stroke="${amber}" stroke-width="5" stroke-linejoin="round"/>
      <text x="458" y="518" text-anchor="middle" font-size="26" font-weight="700">Lamp 1</text>
      <text x="588" y="518" text-anchor="middle" font-size="26" font-weight="700">Lamp 2</text>
      <circle cx="216" cy="390" r="8" fill="${red}"/><circle cx="216" cy="470" r="8" fill="${ink}"/>
      <circle cx="260" cy="390" r="8" fill="${red}"/><circle cx="260" cy="350" r="8" fill="${red}"/>
      <circle cx="260" cy="270" r="8" fill="${red}"/><circle cx="260" cy="110" r="8" fill="${red}"/>
      <circle cx="350" cy="110" r="8" fill="${ink}"/><circle cx="422" cy="110" r="8" fill="${ink}"/>
      <circle cx="480" cy="110" r="8" fill="${red}"/><circle cx="570" cy="110" r="8" fill="${red}"/>
      <circle cx="480" cy="248" r="7" fill="${red}"/><circle cx="570" cy="248" r="7" fill="${red}"/>
      <circle cx="480" cy="332" r="7" fill="${ink}"/><circle cx="570" cy="332" r="7" fill="${ink}"/>
      <circle cx="480" cy="470" r="8" fill="${ink}"/><circle cx="570" cy="470" r="8" fill="${ink}"/>
    </svg>`;
  }

  if (diagram.kind === "load-energy-balance") {
    // Titles split over two lines so no label can touch a box border:
    // "Batteries B-01 + B-02" on one line overflowed its box both sides.
    return `<svg ${common} viewBox="0 0 640 600">
      <rect x="14" y="36" width="292" height="160" rx="16" fill="#fff" stroke="${ink}" stroke-width="3"/>
      <text x="160" y="88" text-anchor="middle" font-size="28" font-weight="700">Mrs Ncube loads</text>
      <text x="160" y="140" text-anchor="middle" font-size="30" font-weight="700">600 Wh / day</text>
      <rect x="334" y="36" width="292" height="160" rx="16" fill="#fff7e8" stroke="${amber}" stroke-width="3"/>
      <text x="480" y="88" text-anchor="middle" font-size="28" font-weight="700">With losses</text>
      <text x="480" y="140" text-anchor="middle" font-size="30" font-weight="700">800 Wh / day</text>
      <path d="M306 116 H334" stroke="${ink}" stroke-width="7" stroke-linecap="round"/>
      <circle cx="306" cy="116" r="8" fill="${ink}"/><circle cx="334" cy="116" r="8" fill="${ink}"/>
      <rect x="14" y="296" width="292" height="180" rx="16" fill="#eef3f6" stroke="${ink}" stroke-width="3"/>
      <text x="160" y="344" text-anchor="middle" font-size="28" font-weight="700">Panels</text>
      <text x="160" y="388" text-anchor="middle" font-size="26">P-01 + P-02</text>
      <text x="160" y="434" text-anchor="middle" font-size="30" font-weight="700">280 W</text>
      <rect x="334" y="296" width="292" height="180" rx="16" fill="#eef3f6" stroke="${ink}" stroke-width="3"/>
      <text x="480" y="344" text-anchor="middle" font-size="28" font-weight="700">Batteries</text>
      <text x="480" y="388" text-anchor="middle" font-size="26">B-01 + B-02</text>
      <text x="480" y="434" text-anchor="middle" font-size="30" font-weight="700">120 Ah at 12 V</text>
      <path d="M480 196 V246 H160 V296 M480 246 V296" fill="none" stroke="${red}" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/>
      <circle cx="480" cy="196" r="8" fill="${red}"/><circle cx="160" cy="246" r="8" fill="${red}"/><circle cx="160" cy="296" r="8" fill="${red}"/><circle cx="480" cy="296" r="8" fill="${red}"/>
      <text x="320" y="545" text-anchor="middle" font-size="26" font-weight="700">Practice figures only.</text>
      <text x="320" y="583" text-anchor="middle" font-size="26" font-weight="700">State every assumption.</text>
    </svg>`;
  }
  if (diagram.kind === "series-parallel-rig") {
    // Series string on top, C-02 right, parallel bank on busbars below.
    // PV + enters C-02 at its top terminal (red lead routed over the
    // panels), PV - at its left terminal: the two leads never share a
    // path or a terminal dot. F2/F3 guard each battery positive lead to
    // the positive busbar; F1 guards the main lead from that busbar to
    // C-02 Batt +. Every fuse is a drawn symbol, not text on a wire.
    return `<svg ${common} viewBox="0 0 640 970">
      <path d="M64 80 V30 H540 V270" fill="none" stroke="${red}" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/>
      <path d="M164 200 V240 H276 V200" fill="none" stroke="${ink}" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/>
      <path d="M376 200 V350 H460" fill="none" stroke="${ink}" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/>
      <rect x="24" y="80" width="180" height="120" rx="12" fill="#fff" stroke="${ink}" stroke-width="3"/>
      <path d="M84 80 V200 M144 80 V200 M24 140 H204" stroke="${muted}" stroke-width="3"/>
      <text x="114" y="66" text-anchor="middle" font-size="28" font-weight="700">P-01</text>
      <text x="64" y="118" text-anchor="middle" font-size="32" font-weight="700" fill="${red}">+</text>
      <text x="164" y="188" text-anchor="middle" font-size="32" font-weight="700">−</text>
      <rect x="236" y="80" width="180" height="120" rx="12" fill="#fff" stroke="${ink}" stroke-width="3"/>
      <path d="M296 80 V200 M356 80 V200 M236 140 H416" stroke="${muted}" stroke-width="3"/>
      <text x="326" y="66" text-anchor="middle" font-size="28" font-weight="700">P-02</text>
      <text x="276" y="188" text-anchor="middle" font-size="32" font-weight="700" fill="${red}">+</text>
      <text x="376" y="188" text-anchor="middle" font-size="32" font-weight="700">−</text>
      <text x="220" y="278" text-anchor="middle" font-size="26" font-weight="700">series link</text>
      <rect x="460" y="270" width="164" height="270" rx="18" fill="#eef3f6" stroke="${ink}" stroke-width="3"/>
      <text x="542" y="318" text-anchor="middle" font-size="26" font-weight="700" fill="${red}">PV +</text>
      <text x="542" y="358" text-anchor="middle" font-size="26" font-weight="700">PV −</text>
      <text x="542" y="410" text-anchor="middle" font-size="28" font-weight="700">C-02</text>
      <text x="542" y="448" text-anchor="middle" font-size="26">MPPT 30 A</text>
      <text x="542" y="490" text-anchor="middle" font-size="26" font-weight="700" fill="${red}">Batt +</text>
      <text x="565" y="522" text-anchor="middle" font-size="26" font-weight="700">Batt −</text>
      <path d="M90 720 V610 M340 720 V610" fill="none" stroke="${red}" stroke-width="7" stroke-linecap="round"/>
      <path d="M60 610 H430" stroke="${red}" stroke-width="10" stroke-linecap="round"/>
      <path d="M430 610 V480 H460" fill="none" stroke="${red}" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/>
      <path d="M565 540 V900 M90 850 V900 M340 850 V900" fill="none" stroke="${ink}" stroke-width="7" stroke-linecap="round"/>
      <path d="M60 900 H565" stroke="${ink}" stroke-width="10" stroke-linecap="round"/>
      <rect data-diagram-fuse="F2" x="72" y="635" width="36" height="70" fill="#fff" stroke="${ink}" stroke-width="3"/>
      <polyline points="90,640 80,655 100,670 80,685 90,700" fill="none" stroke="${red}" stroke-width="5" stroke-linejoin="round"/>
      <text x="132" y="678" text-anchor="middle" font-size="26" font-weight="700">F2</text>
      <rect data-diagram-fuse="F3" x="322" y="635" width="36" height="70" fill="#fff" stroke="${ink}" stroke-width="3"/>
      <polyline points="340,640 330,655 350,670 330,685 340,700" fill="none" stroke="${red}" stroke-width="5" stroke-linejoin="round"/>
      <text x="382" y="678" text-anchor="middle" font-size="26" font-weight="700">F3</text>
      <rect data-diagram-fuse="F1" x="412" y="505" width="36" height="70" fill="#fff" stroke="${ink}" stroke-width="3"/>
      <polyline points="430,510 420,525 440,540 420,555 430,570" fill="none" stroke="${red}" stroke-width="5" stroke-linejoin="round"/>
      <text x="386" y="548" text-anchor="middle" font-size="26" font-weight="700">F1</text>
      <text x="215" y="592" text-anchor="middle" font-size="26" font-weight="700" fill="${red}">positive busbar</text>
      <rect x="24" y="720" width="190" height="130" rx="16" fill="#fff" stroke="${ink}" stroke-width="3"/>
      <text x="119" y="788" text-anchor="middle" font-size="28" font-weight="700">B-01 60 Ah</text>
      <text x="118" y="754" text-anchor="middle" font-size="32" font-weight="700" fill="${red}">+</text>
      <text x="118" y="838" text-anchor="middle" font-size="32" font-weight="700">−</text>
      <rect x="246" y="720" width="190" height="130" rx="16" fill="#fff" stroke="${ink}" stroke-width="3"/>
      <text x="341" y="788" text-anchor="middle" font-size="28" font-weight="700">B-02 60 Ah</text>
      <text x="368" y="754" text-anchor="middle" font-size="32" font-weight="700" fill="${red}">+</text>
      <text x="368" y="838" text-anchor="middle" font-size="32" font-weight="700">−</text>
      <text x="215" y="884" text-anchor="middle" font-size="26" font-weight="700">negative busbar</text>
      <text x="320" y="947" text-anchor="middle" font-size="26" font-weight="700">parallel: 12 V, 120 Ah</text>
      <circle cx="64" cy="80" r="8" fill="${red}"/><circle cx="540" cy="270" r="9" fill="${red}"/>
      <circle cx="164" cy="200" r="8" fill="${ink}"/><circle cx="276" cy="200" r="8" fill="${red}"/>
      <circle cx="376" cy="200" r="8" fill="${ink}"/><circle cx="460" cy="350" r="9" fill="${ink}"/>
      <circle cx="460" cy="480" r="9" fill="${red}"/><circle cx="565" cy="540" r="9" fill="${ink}"/>
      <circle cx="90" cy="610" r="8" fill="${red}"/><circle cx="340" cy="610" r="8" fill="${red}"/><circle cx="430" cy="610" r="8" fill="${red}"/>
      <circle cx="90" cy="720" r="8" fill="${red}"/><circle cx="340" cy="720" r="8" fill="${red}"/>
      <circle cx="90" cy="850" r="8" fill="${ink}"/><circle cx="340" cy="850" r="8" fill="${ink}"/>
      <circle cx="90" cy="900" r="8" fill="${ink}"/><circle cx="340" cy="900" r="8" fill="${ink}"/><circle cx="565" cy="900" r="8" fill="${ink}"/>
    </svg>`;
  }
  if (diagram.kind === "inverter-rig") {
    // DC input on I-01's left edge (DC + / DC - at their own terminals),
    // AC output at the bottom sockets below a divider, so the two sides
    // can never be confused. Titles split so nothing overflows its box.
    return `<svg ${common} viewBox="0 0 640 720">
      <rect x="14" y="90" width="200" height="160" rx="16" fill="#fff" stroke="${ink}" stroke-width="3"/>
      <text x="114" y="160" text-anchor="middle" font-size="28" font-weight="700">B-01 + B-02</text>
      <text x="114" y="205" text-anchor="middle" font-size="26">120 Ah, 12 V</text>
      <text x="186" y="130" text-anchor="middle" font-size="32" font-weight="700" fill="${red}">+</text>
      <text x="186" y="242" text-anchor="middle" font-size="32" font-weight="700">−</text>
      <path d="M214 130 H250 M340 130 H380" fill="none" stroke="${red}" stroke-width="8" stroke-linecap="round"/>
      <rect data-diagram-fuse="F4" x="250" y="112" width="90" height="36" fill="#fff" stroke="${ink}" stroke-width="3"/>
      <polyline points="258,130 274,116 290,144 306,116 322,144 334,130" fill="none" stroke="${red}" stroke-width="5" stroke-linejoin="round"/>
      <text x="295" y="92" text-anchor="middle" font-size="26" font-weight="700">F4 fuse</text>
      <path d="M214 230 H330 V275 H380" fill="none" stroke="${ink}" stroke-width="8" stroke-linecap="round" stroke-linejoin="round"/>
      <rect x="380" y="90" width="244" height="285" rx="18" fill="#eef3f6" stroke="${ink}" stroke-width="3"/>
      <text x="428" y="138" text-anchor="middle" font-size="26" font-weight="700" fill="${red}">DC +</text>
      <text x="428" y="283" text-anchor="middle" font-size="26" font-weight="700">DC −</text>
      <text x="545" y="155" text-anchor="middle" font-size="30" font-weight="700">I-01</text>
      <text x="545" y="193" text-anchor="middle" font-size="26" font-weight="700">inverter</text>
      <text x="525" y="222" text-anchor="middle" font-size="26">800 W cont.</text>
      <text x="525" y="254" text-anchor="middle" font-size="26">1600 W surge</text>
      <path d="M380 305 H624" stroke="${muted}" stroke-width="3" stroke-dasharray="10 8"/>
      <text x="502" y="345" text-anchor="middle" font-size="26" font-weight="700" fill="${amber}">AC out only</text>
      <path d="M455 375 V425 H104 V460 M284 425 V460 M504 425 V460 M555 375 V425 H504" fill="none" stroke="${amber}" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/>
      <rect x="24" y="460" width="160" height="135" rx="16" fill="#fff" stroke="${ink}" stroke-width="3"/>
      <text x="104" y="535" text-anchor="middle" font-size="28" font-weight="700">TV 40 W</text>
      <rect x="204" y="460" width="160" height="135" rx="16" fill="#fff" stroke="${ink}" stroke-width="3"/>
      <text x="284" y="535" text-anchor="middle" font-size="28" font-weight="700">Fan 30 W</text>
      <rect x="384" y="460" width="240" height="135" rx="16" fill="#fff" stroke="${ink}" stroke-width="3"/>
      <text x="504" y="510" text-anchor="middle" font-size="28" font-weight="700">FR-01 fridge</text>
      <text x="504" y="550" text-anchor="middle" font-size="26">80 W</text>
      <text x="504" y="582" text-anchor="middle" font-size="26">surge 400 W</text>
      <text x="320" y="650" text-anchor="middle" font-size="28" font-weight="700" fill="${red}">NO GRID. NO HOUSE WIRING.</text>
      <text x="320" y="692" text-anchor="middle" font-size="26" font-weight="700">Isolated practice loads only.</text>
      <circle cx="214" cy="130" r="9" fill="${red}"/><circle cx="250" cy="130" r="9" fill="${red}"/>
      <circle cx="340" cy="130" r="9" fill="${red}"/><circle cx="380" cy="130" r="9" fill="${red}"/>
      <circle cx="214" cy="230" r="9" fill="${ink}"/><circle cx="380" cy="275" r="9" fill="${ink}"/>
      <circle cx="455" cy="375" r="9" fill="${amber}"/><circle cx="555" cy="375" r="9" fill="${amber}"/>
      <circle cx="455" cy="425" r="8" fill="${amber}"/><circle cx="504" cy="425" r="8" fill="${amber}"/><circle cx="104" cy="460" r="8" fill="${amber}"/><circle cx="284" cy="460" r="8" fill="${amber}"/><circle cx="504" cy="460" r="8" fill="${amber}"/>
    </svg>`;
  }
  if (diagram.kind === "fault-half-split") {
    // The chain, top to bottom, with a test point in every gap. Half-split
    // means testing the middle of the chain first, then the half that
    // failed. F1 guards controller-to-bank, F4 guards bank-to-inverter;
    // both are drawn symbols on the connector, labels clear of wires.
    return `<svg ${common} viewBox="0 0 640 800">
      <path d="M174 140 V180 M174 290 V330 M174 440 V480 M174 590 V630" fill="none" stroke="${ink}" stroke-width="7" stroke-linecap="round"/>
      <path d="M324 160 H444 M324 310 H444 M324 460 H444 M324 610 H444" fill="none" stroke="${muted}" stroke-width="4" stroke-dasharray="10 8"/>
      <rect x="24" y="30" width="300" height="110" rx="16" fill="#fff" stroke="${ink}" stroke-width="3"/>
      <text x="174" y="78" text-anchor="middle" font-size="28" font-weight="700">P-01 + P-02</text>
      <text x="174" y="116" text-anchor="middle" font-size="26">panels in series</text>
      <rect x="24" y="180" width="300" height="110" rx="16" fill="#eef3f6" stroke="${ink}" stroke-width="3"/>
      <text x="174" y="228" text-anchor="middle" font-size="28" font-weight="700">C-02 controller</text>
      <text x="104" y="266" text-anchor="middle" font-size="26" font-weight="700" fill="${red}">PV +</text>
      <text x="244" y="266" text-anchor="middle" font-size="26" font-weight="700">PV −</text>
      <rect x="24" y="330" width="300" height="110" rx="16" fill="#fff" stroke="${ink}" stroke-width="3"/>
      <text x="174" y="378" text-anchor="middle" font-size="28" font-weight="700">Bank B-01 + B-02</text>
      <text x="104" y="416" text-anchor="middle" font-size="26" font-weight="700" fill="${red}">Batt +</text>
      <text x="244" y="416" text-anchor="middle" font-size="26" font-weight="700">Batt −</text>
      <rect x="24" y="480" width="300" height="110" rx="16" fill="#eef3f6" stroke="${ink}" stroke-width="3"/>
      <text x="174" y="528" text-anchor="middle" font-size="28" font-weight="700">I-01 inverter</text>
      <text x="104" y="566" text-anchor="middle" font-size="26" font-weight="700" fill="${red}">DC +</text>
      <text x="244" y="566" text-anchor="middle" font-size="26" font-weight="700">DC −</text>
      <rect x="24" y="630" width="300" height="110" rx="16" fill="#fff" stroke="${ink}" stroke-width="3"/>
      <text x="174" y="668" text-anchor="middle" font-size="28" font-weight="700">Isolated loads</text>
      <text x="174" y="700" text-anchor="middle" font-size="26">TV · Fan · FR-01</text>
      <text x="174" y="730" text-anchor="middle" font-size="26">+ L1 · L2 DC lamps</text>
      <rect data-diagram-fuse="F1" x="156" y="292" width="36" height="36" fill="#fff" stroke="${ink}" stroke-width="3"/>
      <polyline points="174,294 164,303 184,312 164,321 174,326" fill="none" stroke="${red}" stroke-width="5" stroke-linejoin="round"/>
      <text x="222" y="320" text-anchor="middle" font-size="26" font-weight="700">F1</text>
      <rect data-diagram-fuse="F4" x="156" y="442" width="36" height="36" fill="#fff" stroke="${ink}" stroke-width="3"/>
      <polyline points="174,444 164,453 184,462 164,471 174,476" fill="none" stroke="${red}" stroke-width="5" stroke-linejoin="round"/>
      <text x="222" y="470" text-anchor="middle" font-size="26" font-weight="700">F4</text>
      <circle cx="478" cy="160" r="30" fill="${ink}"/><text x="478" y="170" text-anchor="middle" font-size="26" font-weight="700" fill="#fff">T1</text>
      <circle cx="478" cy="310" r="30" fill="${ink}"/><text x="478" y="320" text-anchor="middle" font-size="26" font-weight="700" fill="#fff">T2</text>
      <circle cx="478" cy="460" r="30" fill="${ink}"/><text x="478" y="470" text-anchor="middle" font-size="26" font-weight="700" fill="#fff">T3</text>
      <circle cx="478" cy="610" r="30" fill="${ink}"/><text x="478" y="620" text-anchor="middle" font-size="26" font-weight="700" fill="#fff">T4</text>
      <text x="560" y="170" text-anchor="middle" font-size="26" font-weight="700">test</text>
      <text x="560" y="320" text-anchor="middle" font-size="26" font-weight="700">test</text>
      <text x="560" y="470" text-anchor="middle" font-size="26" font-weight="700">test</text>
      <text x="560" y="620" text-anchor="middle" font-size="26" font-weight="700">test</text>
      <text x="320" y="782" text-anchor="middle" font-size="26" font-weight="700">Half-split: test the middle first.</text>
      <circle cx="174" cy="140" r="8" fill="${ink}"/><circle cx="174" cy="180" r="8" fill="${ink}"/>
      <circle cx="174" cy="290" r="8" fill="${red}"/><circle cx="174" cy="330" r="8" fill="${red}"/>
      <circle cx="174" cy="440" r="8" fill="${red}"/><circle cx="174" cy="480" r="8" fill="${red}"/>
      <circle cx="174" cy="590" r="8" fill="${amber}"/><circle cx="174" cy="630" r="8" fill="${amber}"/>
    </svg>`;
  }
  if (diagram.kind === "service-route") {
    // One inspection route, same order every visit, so readings compare
    // with the handover baselines. F1/F4 drawn on their connectors;
    // green/amber/red legend closes the report.
    return `<svg ${common} viewBox="0 0 640 840">
      <path d="M270 122 V156 M270 248 V282 M270 374 V408 M270 500 V534 M270 626 V660" fill="none" stroke="${ink}" stroke-width="7" stroke-linecap="round"/>
      <rect x="90" y="30" width="360" height="92" rx="16" fill="#fff" stroke="${ink}" stroke-width="3"/>
      <text x="270" y="72" text-anchor="middle" font-size="28" font-weight="700">Panels P-01 + P-02</text>
      <text x="270" y="106" text-anchor="middle" font-size="26">clean, shade, damage</text>
      <rect x="90" y="156" width="360" height="92" rx="16" fill="#fff" stroke="${ink}" stroke-width="3"/>
      <text x="270" y="198" text-anchor="middle" font-size="28" font-weight="700">Cables and joints</text>
      <text x="270" y="232" text-anchor="middle" font-size="26">heat and corrosion</text>
      <rect x="90" y="282" width="360" height="92" rx="16" fill="#eef3f6" stroke="${ink}" stroke-width="3"/>
      <text x="270" y="324" text-anchor="middle" font-size="28" font-weight="700">C-02 controller</text>
      <text x="270" y="358" text-anchor="middle" font-size="26">settings audit</text>
      <rect x="90" y="408" width="360" height="92" rx="16" fill="#fff" stroke="${ink}" stroke-width="3"/>
      <text x="270" y="450" text-anchor="middle" font-size="28" font-weight="700">Bank B-01 + B-02</text>
      <text x="195" y="484" text-anchor="middle" font-size="26" font-weight="700" fill="${red}">Batt +</text>
      <text x="345" y="484" text-anchor="middle" font-size="26" font-weight="700">Batt −</text>
      <rect x="90" y="534" width="360" height="92" rx="16" fill="#eef3f6" stroke="${ink}" stroke-width="3"/>
      <text x="270" y="576" text-anchor="middle" font-size="28" font-weight="700">I-01 inverter</text>
      <text x="195" y="610" text-anchor="middle" font-size="26" font-weight="700" fill="${red}">DC +</text>
      <text x="345" y="610" text-anchor="middle" font-size="26" font-weight="700">DC −</text>
      <rect x="90" y="660" width="360" height="92" rx="16" fill="#fff" stroke="${ink}" stroke-width="3"/>
      <text x="270" y="702" text-anchor="middle" font-size="28" font-weight="700">Loads</text>
      <text x="270" y="736" text-anchor="middle" font-size="26">any new load added?</text>
      <rect data-diagram-fuse="F1" x="252" y="376" width="36" height="30" fill="#fff" stroke="${ink}" stroke-width="3"/>
      <polyline points="270,378 261,385 279,392 261,399 270,404" fill="none" stroke="${red}" stroke-width="5" stroke-linejoin="round"/>
      <text x="318" y="400" text-anchor="middle" font-size="26" font-weight="700">F1</text>
      <rect data-diagram-fuse="F4" x="252" y="502" width="36" height="30" fill="#fff" stroke="${ink}" stroke-width="3"/>
      <polyline points="270,504 261,511 279,518 261,525 270,530" fill="none" stroke="${red}" stroke-width="5" stroke-linejoin="round"/>
      <text x="318" y="526" text-anchor="middle" font-size="26" font-weight="700">F4</text>
      <circle cx="52" cy="76" r="26" fill="${ink}"/><text x="52" y="86" text-anchor="middle" font-size="28" font-weight="700" fill="#fff">1</text>
      <circle cx="52" cy="202" r="26" fill="${ink}"/><text x="52" y="212" text-anchor="middle" font-size="28" font-weight="700" fill="#fff">2</text>
      <circle cx="52" cy="328" r="26" fill="${ink}"/><text x="52" y="338" text-anchor="middle" font-size="28" font-weight="700" fill="#fff">3</text>
      <circle cx="52" cy="454" r="26" fill="${ink}"/><text x="52" y="464" text-anchor="middle" font-size="28" font-weight="700" fill="#fff">4</text>
      <circle cx="52" cy="580" r="26" fill="${ink}"/><text x="52" y="590" text-anchor="middle" font-size="28" font-weight="700" fill="#fff">5</text>
      <circle cx="52" cy="706" r="26" fill="${ink}"/><text x="52" y="716" text-anchor="middle" font-size="28" font-weight="700" fill="#fff">6</text>
      <circle data-legend-dot="green" cx="60" cy="800" r="16" fill="#2e7d32"/><text data-legend-label="green" x="88" y="810" font-size="26" font-weight="700">Green ok</text>
      <circle data-legend-dot="amber" cx="240" cy="800" r="16" fill="${amber}"/><text data-legend-label="amber" x="268" y="810" font-size="26" font-weight="700">Amber watch</text>
      <circle data-legend-dot="red" cx="468" cy="800" r="16" fill="${red}"/><text data-legend-label="red" x="496" y="810" font-size="26" font-weight="700">Red act</text>
      <circle cx="270" cy="122" r="8" fill="${ink}"/><circle cx="270" cy="156" r="8" fill="${ink}"/>
      <circle cx="270" cy="248" r="8" fill="${ink}"/><circle cx="270" cy="282" r="8" fill="${ink}"/>
      <circle cx="270" cy="374" r="8" fill="${red}"/><circle cx="270" cy="408" r="8" fill="${red}"/>
      <circle cx="270" cy="500" r="8" fill="${red}"/><circle cx="270" cy="534" r="8" fill="${red}"/>
      <circle cx="270" cy="626" r="8" fill="${amber}"/><circle cx="270" cy="660" r="8" fill="${amber}"/>
    </svg>`;
  }
  if (diagram.kind === "capstone-system") {
    // The whole rig on one chain: series panels, controller, parallel
    // bank with F2/F3 in each battery lead and F1 on the main lead,
    // inverter behind F4, isolated loads only. Observed, start to
    // hand over; the scope limit is drawn, not implied.
    return `<svg ${common} viewBox="0 0 640 880">
      <text x="320" y="42" text-anchor="middle" font-size="28" font-weight="700">Capstone rig R-01, observed</text>
      <path d="M250 180 V220 M250 330 V370 M250 480 V520 M250 630 V670" fill="none" stroke="${ink}" stroke-width="7" stroke-linecap="round"/>
      <rect x="70" y="70" width="360" height="110" rx="16" fill="#fff" stroke="${ink}" stroke-width="3"/>
      <text x="250" y="118" text-anchor="middle" font-size="28" font-weight="700">P-01 + P-02</text>
      <text x="250" y="156" text-anchor="middle" font-size="26">panels in series</text>
      <rect x="70" y="220" width="360" height="110" rx="16" fill="#eef3f6" stroke="${ink}" stroke-width="3"/>
      <text x="250" y="268" text-anchor="middle" font-size="28" font-weight="700">C-02 controller</text>
      <text x="165" y="306" text-anchor="middle" font-size="26" font-weight="700" fill="${red}">PV +</text>
      <text x="335" y="306" text-anchor="middle" font-size="26" font-weight="700">PV −</text>
      <rect x="70" y="370" width="360" height="110" rx="16" fill="#fff" stroke="${ink}" stroke-width="3"/>
      <text x="185" y="418" text-anchor="middle" font-size="28" font-weight="700">B-01 + B-02</text>
      <text x="185" y="444" text-anchor="middle" font-size="26">parallel bank</text>
      <text x="125" y="472" text-anchor="middle" font-size="26" font-weight="700" fill="${red}">Batt +</text>
      <text x="245" y="472" text-anchor="middle" font-size="26" font-weight="700">Batt −</text>
      <rect data-diagram-fuse="F2" x="318" y="392" width="30" height="48" fill="#fff" stroke="${ink}" stroke-width="3"/>
      <polyline points="333,396 325,406 341,416 325,426 333,436" fill="none" stroke="${red}" stroke-width="5" stroke-linejoin="round"/>
      <text x="333" y="468" text-anchor="middle" font-size="26" font-weight="700">F2</text>
      <rect data-diagram-fuse="F3" x="372" y="392" width="30" height="48" fill="#fff" stroke="${ink}" stroke-width="3"/>
      <polyline points="387,396 379,406 395,416 379,426 387,436" fill="none" stroke="${red}" stroke-width="5" stroke-linejoin="round"/>
      <text x="387" y="468" text-anchor="middle" font-size="26" font-weight="700">F3</text>
      <rect x="70" y="520" width="360" height="110" rx="16" fill="#eef3f6" stroke="${ink}" stroke-width="3"/>
      <text x="250" y="568" text-anchor="middle" font-size="28" font-weight="700">I-01 inverter</text>
      <text x="165" y="606" text-anchor="middle" font-size="26" font-weight="700" fill="${red}">DC +</text>
      <text x="335" y="606" text-anchor="middle" font-size="26" font-weight="700">DC −</text>
      <rect x="70" y="670" width="360" height="110" rx="16" fill="#fff" stroke="${ink}" stroke-width="3"/>
      <text x="250" y="708" text-anchor="middle" font-size="28" font-weight="700">Isolated loads</text>
      <text x="250" y="738" text-anchor="middle" font-size="26">TV · Fan · FR-01</text>
      <text x="250" y="766" text-anchor="middle" font-size="26">+ L1 · L2 DC lamps</text>
      <rect data-diagram-fuse="F1" x="232" y="332" width="36" height="36" fill="#fff" stroke="${ink}" stroke-width="3"/>
      <polyline points="250,334 240,343 260,352 240,361 250,366" fill="none" stroke="${red}" stroke-width="5" stroke-linejoin="round"/>
      <text x="298" y="360" text-anchor="middle" font-size="26" font-weight="700">F1</text>
      <rect data-diagram-fuse="F4" x="232" y="482" width="36" height="36" fill="#fff" stroke="${ink}" stroke-width="3"/>
      <polyline points="250,484 240,493 260,502 240,511 250,516" fill="none" stroke="${red}" stroke-width="5" stroke-linejoin="round"/>
      <text x="298" y="510" text-anchor="middle" font-size="26" font-weight="700">F4</text>
      <text x="320" y="828" text-anchor="middle" font-size="28" font-weight="700" fill="${red}">NO GRID. NO HOUSE WIRING.</text>
      <text x="320" y="864" text-anchor="middle" font-size="26" font-weight="700">Practice rig only. Not a licence.</text>
      <circle cx="250" cy="180" r="8" fill="${ink}"/><circle cx="250" cy="220" r="8" fill="${ink}"/>
      <circle cx="250" cy="330" r="8" fill="${red}"/><circle cx="250" cy="370" r="8" fill="${red}"/>
      <circle cx="250" cy="480" r="8" fill="${red}"/><circle cx="250" cy="520" r="8" fill="${red}"/>
      <circle cx="250" cy="630" r="8" fill="${amber}"/><circle cx="250" cy="670" r="8" fill="${amber}"/>
    </svg>`;
  }
  return `<svg ${common} viewBox="0 0 640 770">
    <path d="M214 100 H230 M320 100 H360 V200 H400" fill="none" stroke="${red}" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/>
    <path d="M214 155 H270 V270 H400" fill="none" stroke="${ink}" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/>
    <path d="M214 345 H360 V360 H400" fill="none" stroke="${red}" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/>
    <path d="M214 405 H270 V430 H400" fill="none" stroke="${ink}" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/>
    <path d="M400 520 H330 V640 H260 M190 640 H162 V598 H120" fill="none" stroke="${red}" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/>
    <path d="M400 590 H365 V700 H120 V682" fill="none" stroke="${ink}" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/>
    <rect x="24" y="60" width="190" height="140" rx="16" fill="#fff" stroke="${ink}" stroke-width="3"/>
    <text x="119" y="118" text-anchor="middle" font-size="28" font-weight="700">Battery</text>
    <text x="119" y="158" text-anchor="middle" font-size="28">12 V</text>
    <text x="190" y="108" text-anchor="middle" font-size="32" font-weight="700" fill="${red}">+</text>
    <text x="190" y="163" text-anchor="middle" font-size="32" font-weight="700">−</text>
    <rect x="230" y="82" width="90" height="36" fill="#fff" stroke="${ink}" stroke-width="3"/>
    <polyline points="238,100 252,88 266,112 280,88 294,112 312,100" fill="none" stroke="${red}" stroke-width="5" stroke-linejoin="round"/>
    <text x="275" y="48" text-anchor="middle" font-size="28" font-weight="700">Fuse</text>
    <text x="119" y="282" text-anchor="middle" font-size="28" font-weight="700">Panel</text>
    <rect x="24" y="300" width="190" height="150" rx="10" fill="#fff" stroke="${ink}" stroke-width="3"/>
    <path d="M87 300 V450 M151 300 V450 M24 375 H214" stroke="${muted}" stroke-width="3"/>
    <text x="225" y="337" text-anchor="middle" font-size="32" font-weight="700" fill="${red}">+</text>
    <text x="225" y="438" text-anchor="middle" font-size="32" font-weight="700">−</text>
    <rect x="400" y="120" width="210" height="520" rx="18" fill="#eef3f6" stroke="${ink}" stroke-width="3"/>
    <text x="505" y="168" text-anchor="middle" font-size="30" font-weight="700">Controller</text>
    <text x="420" y="209" font-size="26" font-weight="700">Batt +</text>
    <text x="420" y="279" font-size="26" font-weight="700">Batt −</text>
    <text x="420" y="369" font-size="26" font-weight="700">PV +</text>
    <text x="420" y="439" font-size="26" font-weight="700">PV −</text>
    <text x="420" y="529" font-size="26" font-weight="700">Load +</text>
    <text x="420" y="599" font-size="26" font-weight="700">Load −</text>
    <line x1="260" y1="640" x2="215" y2="595" stroke="${ink}" stroke-width="7" stroke-linecap="round"/>
    <text x="235" y="688" text-anchor="middle" font-size="26" font-weight="700">Switch</text>
    <circle cx="120" cy="640" r="42" fill="#fff" stroke="${ink}" stroke-width="3"/>
    <polyline points="120,598 104,618 136,634 104,654 120,682" fill="none" stroke="${amber}" stroke-width="5" stroke-linejoin="round"/>
    <text x="94" y="592" text-anchor="middle" font-size="32" font-weight="700" fill="${red}">+</text>
    <text x="94" y="710" text-anchor="middle" font-size="32" font-weight="700">−</text>
    <text x="168" y="742" text-anchor="middle" font-size="28" font-weight="700">Lamp</text>
    <circle cx="305" cy="168" r="23" fill="${ink}"/><text x="305" y="178" text-anchor="middle" font-size="28" font-weight="700" fill="#fff">1</text>
    <circle cx="315" cy="375" r="23" fill="${ink}"/><text x="315" y="385" text-anchor="middle" font-size="28" font-weight="700" fill="#fff">2</text>
    <circle cx="285" cy="555" r="23" fill="${ink}"/><text x="285" y="565" text-anchor="middle" font-size="28" font-weight="700" fill="#fff">3</text>
    <circle cx="214" cy="100" r="8" fill="${red}"/><circle cx="214" cy="155" r="8" fill="${ink}"/>
    <circle cx="230" cy="100" r="8" fill="${red}"/><circle cx="320" cy="100" r="8" fill="${red}"/>
    <circle cx="360" cy="100" r="8" fill="${red}"/><circle cx="360" cy="200" r="8" fill="${red}"/>
    <circle cx="270" cy="155" r="8" fill="${ink}"/><circle cx="270" cy="270" r="8" fill="${ink}"/>
    <circle cx="214" cy="345" r="8" fill="${red}"/><circle cx="214" cy="405" r="8" fill="${ink}"/>
    <circle cx="360" cy="345" r="8" fill="${red}"/><circle cx="360" cy="360" r="8" fill="${red}"/>
    <circle cx="270" cy="405" r="8" fill="${ink}"/><circle cx="270" cy="430" r="8" fill="${ink}"/>
    <circle cx="400" cy="200" r="9" fill="${red}"/><circle cx="400" cy="270" r="9" fill="${ink}"/>
    <circle cx="400" cy="360" r="9" fill="${red}"/><circle cx="400" cy="430" r="9" fill="${ink}"/>
    <circle cx="400" cy="520" r="9" fill="${red}"/><circle cx="400" cy="590" r="9" fill="${ink}"/>
    <circle cx="330" cy="520" r="8" fill="${red}"/><circle cx="330" cy="640" r="8" fill="${red}"/>
    <circle cx="260" cy="640" r="8" fill="${ink}"/><circle cx="190" cy="640" r="8" fill="${ink}"/>
    <circle cx="162" cy="640" r="8" fill="${red}"/><circle cx="162" cy="598" r="8" fill="${red}"/>
    <circle cx="120" cy="598" r="7" fill="${red}"/><circle cx="120" cy="682" r="7" fill="${ink}"/>
    <circle cx="365" cy="590" r="8" fill="${ink}"/><circle cx="365" cy="700" r="8" fill="${ink}"/>
    <circle cx="120" cy="700" r="8" fill="${ink}"/>
  </svg>`;
}

function diagramsHtml(pack: JobPack): string {
  return pack.diagrams
    .map(
      (diagram) => `
      <figure class="diagram">
        ${diagramSvg(diagram)}
        <figcaption><strong>${esc(diagram.title)}.</strong> ${esc(diagram.caption)}</figcaption>
      </figure>`,
    )
    .join("");
}


/**
 * Pilot measurement record. One centre, shared devices, no backend:
 * the centre exports this file per learner and keeps it as evidence.
 * Completion means assessor-signed-off with readings and evidence
 * behind it (assessorPassValid), never ticks alone. The record states
 * the honest claim in the file itself so it cannot be quoted as a
 * licence or approved-training certificate downstream.
 */
export interface PilotJobRecord {
  sequence: number;
  jobId: string;
  title: string;
  packVersion: string;
  reviewStatus: string;
  theoryGate: "self-marked" | "supervisor-override" | "not-done";
  safetyGateConfirmed: boolean;
  stepsDone: number;
  stepsTotal: number;
  readingsDone: number;
  readingsTotal: number;
  evidenceDone: number;
  evidenceTotal: number;
  assessorName: string;
  assessorDate: string;
  assessorResult: string;
  signedOff: boolean;
  supervisorOverrideName: string;
}

export function buildPilotRecord(progress: JobProgress = loadProgress()): {
  exportedAt: string;
  learnerName: string;
  centreName: string;
  claim: string;
  jobsSignedOff: number;
  jobsTotal: number;
  capstoneSignedOff: boolean;
  jobs: PilotJobRecord[];
} {
  const jobs = jobPacks.map((pack) => {
    const entry = packProgress(progress, pack);
    const evidence = new Set(entry.evidence);
    return {
      sequence: pack.sequence,
      jobId: pack.id,
      title: pack.title,
      packVersion: pack.version,
      reviewStatus: pack.review.status,
      theoryGate: entry.theoryConfirmed
        ? ("self-marked" as const)
        : entry.theoryOverride && entry.supervisorName.trim()
          ? ("supervisor-override" as const)
          : ("not-done" as const),
      safetyGateConfirmed: entry.safetyConfirmed,
      stepsDone: normalizeSteps(pack, entry.steps).length,
      stepsTotal: pack.steps.length,
      readingsDone: pack.checkpoints.filter(
        (c) => (entry.readings[c.id] ?? "").trim().length > 0,
      ).length,
      readingsTotal: pack.checkpoints.length,
      evidenceDone: pack.evidence.filter((item) => evidence.has(item.id)).length,
      evidenceTotal: pack.evidence.length,
      assessorName: entry.assessor.name.trim(),
      assessorDate: entry.assessor.date,
      assessorResult: entry.assessor.result,
      signedOff: assessorPassValid(pack, entry),
      supervisorOverrideName:
        entry.theoryOverride || entry.prerequisiteOverride
          ? entry.supervisorName.trim()
          : "",
    };
  });
  return {
    exportedAt: new Date().toISOString(),
    learnerName: progress.learnerName.trim(),
    centreName: progress.centreName.trim(),
    claim:
      "Supervised practice-rig competence only. Not a licence, not approved training: packs are needs-practitioner-review prototypes.",
    jobsSignedOff: jobs.filter((j) => j.signedOff).length,
    jobsTotal: jobs.length,
    capstoneSignedOff: jobs[jobs.length - 1]?.signedOff ?? false,
    jobs,
  };
}

function csvCell(value: string | number | boolean): string {
  const text = String(value);
  return /[",\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
}

export function pilotRecordCsv(
  record: ReturnType<typeof buildPilotRecord>,
): string {
  const header = [
    "learner", "centre", "exported_at", "job", "title", "pack_version",
    "review_status", "theory_gate", "safety_gate", "steps_done",
    "steps_total", "readings_done", "readings_total", "evidence_done",
    "evidence_total", "assessor", "assessor_date", "assessor_result",
    "signed_off", "supervisor_override", "claim",
  ];
  const rows = record.jobs.map((j) =>
    [
      record.learnerName, record.centreName, record.exportedAt, j.sequence,
      j.title, j.packVersion, j.reviewStatus, j.theoryGate,
      j.safetyGateConfirmed, j.stepsDone, j.stepsTotal, j.readingsDone,
      j.readingsTotal, j.evidenceDone, j.evidenceTotal, j.assessorName,
      j.assessorDate, j.assessorResult, j.signedOff,
      j.supervisorOverrideName, record.claim,
    ].map(csvCell).join(","),
  );
  return [header.join(","), ...rows].join("\n") + "\n";
}

function downloadTextFile(filename: string, text: string, type: string): void {
  const blob = new Blob([text], { type });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.append(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function pilotRecordCard(progress: JobProgress): string {
  const record = buildPilotRecord(progress);
  return `<article class="card" data-pilot-record>
    <h2>Pilot record — whose progress is this?</h2>
    <p class="small">Shared centre phone? Name the learner before starting, so records never mix. Export at the end of each job and keep the file at the centre. Works offline, no account.</p>
    <div class="field-block">
      <label for="pilot-learner-name">Learner name or code</label>
      <input id="pilot-learner-name" type="text" data-pilot-learner value="${esc(progress.learnerName)}" placeholder="e.g. T. Moyo (L-07)" autocomplete="off" />
    </div>
    <div class="field-block">
      <label for="pilot-centre-name">Centre</label>
      <input id="pilot-centre-name" type="text" data-pilot-centre value="${esc(progress.centreName)}" placeholder="Training centre name" autocomplete="off" />
    </div>
    <p class="small"><strong>${record.jobsSignedOff} of ${record.jobsTotal} jobs signed off</strong> (assessor pass with readings and evidence recorded). Capstone: ${record.capstoneSignedOff ? "signed off" : "not signed off"}.</p>
    <p class="pathway-action">
      <button type="button" class="btn btn-secondary" data-pilot-export="csv">Export CSV</button>
      <button type="button" class="btn btn-secondary" data-pilot-export="json">Export JSON</button>
    </p>
    <p class="small muted">The export states the honest claim itself: supervised practice-rig competence only, not a licence.</p>
  </article>`;
}

/** The pathway timeline: warning first, then jobs in sequence. */
export function renderJobs(container: HTMLElement): void {
  clearNextBarReveal(container);
  const progress = loadProgress();
  const { entries } = jobPathwaySummary();
  const items = entries
    .map((entry) => {
      const pack = entry.pack;
      const node =
        entry.state === "done" ? "✓" : String(pack.sequence);
      const lockedLabel = entry.lockedBy
        ? `Locked — finish Job ${entry.lockedBy.pack.sequence} first`
        : "Locked — finish the earlier job first";
      const buttonText =
        entry.state === "done"
          ? "Review this job"
          : entry.state === "locked"
            ? "Locked · Preview"
            : entry.doneSteps > 0
              ? `Continue Job ${pack.sequence}`
              : `Start Job ${pack.sequence}`;
      return `
      <li class="pathway-item is-${entry.state}">
        <span class="pathway-node" aria-hidden="true">${node}</span>
        <article class="card pathway-card">
          <p class="eyebrow"><span class="eyebrow-part">Job ${pack.sequence}</span><span class="eyebrow-part">${esc(pack.stage)}</span></p>
          <h2>${esc(pack.title)}</h2>
          <p class="clamp-2">${esc(pack.subtitle)}</p>
          <ul class="outcome-list">${pack.outcomeSummary.slice(0, 2).map((o) => `<li>${esc(o)}</li>`).join("")}</ul>
          ${chipsHtml(pack, entry)}
          ${
            entry.state === "locked"
              ? `<p class="small locked-note">${LOCK_ICON} <strong>${esc(lockedLabel)}.</strong> You can preview this job, but its steps stay locked until the prerequisite checklist is finished or a named supervisor agrees an override.</p>`
              : ""
          }
          <p class="pathway-action"><a class="btn${entry.state === "locked" ? " btn-locked" : entry.state === "current" ? "" : " btn-secondary"} btn-block" href="#/job?id=${encodeURIComponent(pack.id)}" aria-label="${entry.state === "locked" ? `Preview Job ${pack.sequence} (${esc(lockedLabel)}): ${esc(pack.title)}` : `${esc(buttonText)} — ${esc(pack.title)}`}">${entry.state === "locked" ? `${LOCK_ICON}<span class="btn-label">${esc(buttonText)}</span>` : `${esc(buttonText)} →`}</a></p>
        </article>
      </li>`;
    })
    .join("");

  container.innerHTML = `
    <section class="page page-jobs">
      <div class="page-header">
        <span class="eyebrow"><span class="eyebrow-part">Solar installer</span><span class="eyebrow-part">Prototype pathway</span></span>
        <h1>Learn by doing the job</h1>
        <p class="page-sub">Nine real jobs, in order — something working, measurements recorded, evidence you can show. Works offline.</p>
      </div>
      ${storageWarning()}
      ${prototypeWarning(true)}
      ${pilotRecordCard(progress)}
      ${
        invalidJobPacks.length
          ? `<article class="card" role="alert"><h2>Some job packs could not be loaded</h2><p class="small">${invalidJobPacks.length} pack(s) failed validation and are hidden rather than shown broken. Staff: check the console for details.</p></article>`
          : ""
      }
      ${
        entries.length
          ? `<ol class="pathway">${items}</ol>`
          : `<article class="card"><h2>No job packs yet</h2><p class="small">The first job packs are being prepared.</p></article>`
      }
    </section>`;

  container.querySelectorAll<HTMLInputElement>("[data-pilot-learner], [data-pilot-centre]").forEach((input) => {
    input.addEventListener("change", () => {
      const current = loadProgress();
      if (input.hasAttribute("data-pilot-learner")) current.learnerName = input.value;
      else current.centreName = input.value;
      saveProgress(current);
      renderJobs(container);
      container.querySelector<HTMLElement>(
        input.hasAttribute("data-pilot-learner") ? "[data-pilot-learner]" : "[data-pilot-centre]",
      )?.focus({ preventScroll: true });
    });
  });
  container.querySelectorAll<HTMLButtonElement>("[data-pilot-export]").forEach((button) => {
    button.addEventListener("click", () => {
      const record = buildPilotRecord();
      const who = (record.learnerName || "learner").replace(/[^a-z0-9]+/gi, "-").replace(/^-|-$/g, "").toLowerCase() || "learner";
      if (button.getAttribute("data-pilot-export") === "json") {
        downloadTextFile(`vector-pilot-${who}.json`, JSON.stringify(record, null, 2), "application/json");
      } else {
        downloadTextFile(`vector-pilot-${who}.csv`, pilotRecordCsv(record), "text/csv");
      }
    });
  });
}

function checkpointHtml(
  pack: JobPack,
  checkpoint: JobPackCheckpoint,
  reading: string,
  locked: boolean,
  lockNote: string,
): string {
  const branches = checkpoint.branches
    .map(
      (branch) => `
        <li>
          <strong>If you read ${esc(branch.ifYouRead)}:</strong> ${esc(branch.likelyCause)}
          <br /><span class="muted">Check next:</span> ${esc(branch.checkNext)}${branch.stop ? ' <span class="branch-stop">Stop work and get help.</span>' : ""}
        </li>`,
    )
    .join("");
  const inputId = `reading-${pack.id}-${checkpoint.id}`;
  return `
    <div class="checkpoint" id="checkpoint-${esc(checkpoint.id)}">
      <h3>Measure: ${esc(checkpoint.title)}</h3>
      <p class="small"><strong>How:</strong> ${esc(checkpoint.howToMeasure)}</p>
      <p class="expected"><strong>A good result:</strong> ${esc(checkpoint.expected)}</p>
      <details class="why">
        <summary>If your reading is different</summary>
        <div class="details-body"><ul class="branch-list">${branches}</ul></div>
      </details>
      <details class="why">
        <summary>Assessor pass mark for this checkpoint</summary>
        <div class="details-body">
          <p><strong>Pass looks like:</strong></p>${list(checkpoint.passCriteria)}
          <p><strong>Common failures:</strong></p>${list(checkpoint.commonFailures)}
          <p><strong>If not yet:</strong> ${esc(checkpoint.remediation)}</p>
          <p><strong>Record exactly:</strong> ${esc(checkpoint.evidenceRecord)}</p>
        </div>
      </details>
      <div class="reading-field">
        <label for="${esc(inputId)}">Your reading / recorded values (saved on this device)</label>
        <input id="${esc(inputId)}" type="text" data-job-reading="${esc(checkpoint.id)}"
          value="${esc(reading)}" ${locked ? "disabled" : ""}
          placeholder="e.g. 12.64 V, rested, sealed lead-acid" autocomplete="off" />
        ${locked ? `<p class="small muted">${esc(lockNote)}</p>` : ""}
      </div>
    </div>`;
}

function decisionGuideHtml(pack: JobPack): string {
  const guide = pack.decisionGuide;
  return `<details class="guide" data-job-guide>
      <summary>${esc(guide.title)}</summary>
      <div class="details-body">
        <p>${esc(guide.intro)}</p>
        ${guide.rows
          .map(
            (row) => `<p><strong>${esc(row.condition)}</strong><br />
              Decide: ${esc(row.decision)}<br />
              <span class="muted">Evidence to record:</span> ${esc(row.evidence)}</p>`,
          )
          .join("")}
        <h3>Worked example</h3>${list(guide.workedExample)}
        <h3>Your turn</h3>
        <p>${esc(guide.yourTurn.question)}</p>
        <details class="why"><summary>Show the answer</summary>
          <div class="details-body"><p>${esc(guide.yourTurn.answer)}</p></div>
        </details>
      </div>
    </details>`;
}

function faultScenariosHtml(pack: JobPack): string {
  return pack.faultScenarios
    .map(
      (fault) => `<details class="guide" data-job-guide>
        <summary>Fault practice: ${esc(fault.title)}</summary>
        <div class="details-body">
          <p><strong>Symptom:</strong> ${esc(fault.symptom)}</p>
          <p><strong>Safety first:</strong> ${esc(fault.safetyFirst)}</p>
          <h3>Safe test order</h3>${list(fault.testOrder)}
          <h3>Likely causes, most likely first</h3>
          <ul>${fault.likelyCauses.map((c) => `<li><strong>${esc(c.cause)}</strong> — evidence: ${esc(c.evidence)}</li>`).join("")}</ul>
          <p><strong>Fix:</strong> ${esc(fault.fix)}</p>
          <p><strong>Prove it is fixed:</strong> ${esc(fault.proveFixed)}</p>
          <p><strong>Escalate if:</strong> ${esc(fault.escalateIf)}</p>
        </div>
      </details>`,
    )
    .join("");
}

function guidesHtml(pack: JobPack): string {
  const sizing = pack.sizingGuide
    ? `<details class="guide" data-job-guide>
        <summary>${esc(pack.sizingGuide.title)}</summary>
        <div class="details-body">
          <h3>Method</h3>${list(pack.sizingGuide.method)}
          <h3>Worked example</h3>${list(pack.sizingGuide.workedExample)}
          <h3>Selection rules</h3>${list(pack.sizingGuide.selectionRules)}
        </div>
      </details>`
    : "";
  const matching = pack.matchingGuide
    ? `<details class="guide" data-job-guide>
        <summary>${esc(pack.matchingGuide.title)}</summary>
        <div class="details-body">
          ${pack.matchingGuide.rows
            .map(
              (row) => `<p><strong>${esc(row.check)}</strong><br />
                PWM: ${esc(row.pwm)}<br />MPPT: ${esc(row.mppt)}<br />
                <span class="muted">Record:</span> ${esc(row.record)}</p>`,
            )
            .join("")}
        </div>
      </details>`
    : "";
  return decisionGuideHtml(pack) + sizing + matching;
}

type PhaseId = "understand" | "before" | "do" | "prove" | "handover";
const PHASES: { id: PhaseId; label: string; shortLabel: string }[] = [
  { id: "understand", label: "Understand first", shortLabel: "Learn" },
  { id: "before", label: "Before you start", shortLabel: "Ready" },
  { id: "do", label: "Do the job", shortLabel: "Do" },
  { id: "prove", label: "Prove it", shortLabel: "Prove" },
  { id: "handover", label: "Hand over", shortLabel: "Finish" },
];

/** One job pack as a guided workflow. */
export function renderJobPack(
  container: HTMLElement,
  id: string,
  focusSelector?: string,
): void {
  clearNextBarReveal(container);
  const pack = jobPack(id);
  if (!pack) {
    container.innerHTML = `
      <section class="page">
        <div class="page-header">
          <span class="eyebrow">Jobs</span>
          <h1>Job not found</h1>
          <p class="page-sub">That job pack is not on this device.</p>
        </div>
        <p><a class="btn" href="#/jobs">Back to jobs →</a></p>
      </section>`;
    return;
  }

  const progress = loadProgress();
  const mine = packProgress(progress, pack);
  const doneSteps = normalizeSteps(pack, mine.steps);
  const tickedSteps = new Set(doneSteps);
  const tickedEvidence = new Set(mine.evidence);
  const checkpointsById = new Map(pack.checkpoints.map((c) => [c.id, c]));
  const next = nextJobPack(pack.id);
  const prerequisites = pack.prerequisites
    .map((prereqId) => jobPack(prereqId))
    .filter((p): p is JobPack => p !== null);
  const incompletePrereqs = prerequisites.filter(
    (p) => !assessorPassValid(p, packProgress(progress, p)),
  );
  const overrideValid = mine.prerequisiteOverride && mine.supervisorName.trim().length > 0;
  const prereqLocked = incompletePrereqs.length > 0 && !overrideValid;
  const theoryOverrideValid =
    mine.theoryOverride && mine.supervisorName.trim().length > 0;
  const theoryDone = mine.theoryConfirmed || theoryOverrideValid;
  const stepsLocked = !theoryDone || !mine.safetyConfirmed || prereqLocked;
  const allStepsDone = doneSteps.length >= pack.steps.length;
  const currentStepIndex = allStepsDone ? -1 : doneSteps.length;
  const readingsDone = pack.checkpoints.filter(
    (c) => (mine.readings[c.id] ?? "").trim().length > 0,
  ).length;
  const assessorPass = assessorPassValid(pack, mine);
  const passClaimedButIncomplete =
    mine.assessor.result === "pass" && !assessorPass;
  const assessorNotYet =
    mine.assessor.result === "not yet" && mine.assessor.name.trim().length > 0;

  const currentPhase: PhaseId = !theoryDone
    ? "understand"
    : stepsLocked
      ? "before"
    : !allStepsDone
      ? "do"
      : readingsDone < pack.checkpoints.length
        ? "prove"
        : "handover";
  const phaseDone: Record<PhaseId, boolean> = {
    understand: theoryDone,
    before: !stepsLocked,
    do: allStepsDone,
    prove: readingsDone >= pack.checkpoints.length,
    handover: assessorPass,
  };

  // Earliest step that references each checkpoint gates its reading input.
  const checkpointStepIndex = new Map<string, number>();
  pack.steps.forEach((step, index) => {
    if (step.checkpointId && !checkpointStepIndex.has(step.checkpointId)) {
      checkpointStepIndex.set(step.checkpointId, index);
    }
  });

  const stepsHtml = pack.steps
    .map((step, index) => {
      const checkpoint = step.checkpointId ? checkpointsById.get(step.checkpointId) : undefined;
      const isDone = tickedSteps.has(step.id);
      const isCurrent = index === currentStepIndex && !stepsLocked;
      const reachable = !stepsLocked && index <= doneSteps.length;
      const inputId = `steps-${pack.id}-${step.id}`;
      const body = `
        <span class="step-action">${esc(step.action)}</span>
        <span class="step-expected"><strong>You should see:</strong> ${esc(step.expected)}</span>
        ${
          checkpoint
            ? `<span class="step-expected"><strong>Measure at this step:</strong> ${esc(checkpoint.title)}.
               <strong>A good result:</strong> ${esc(checkpoint.expected)}
               <button type="button" class="btn btn-ghost btn-sm" data-scroll-to="checkpoint-${esc(checkpoint.id)}">Record the reading ↓</button></span>`
            : ""
        }
        ${step.stopRule ? `<span class="stop-box" style="display:block"><strong>Stop rule:</strong> ${esc(step.stopRule)}</span>` : step.warning ? `<span class="stop-box" style="display:block"><strong>Careful:</strong> ${esc(step.warning)}</span>` : ""}
        <details class="why">
          <summary>Why / detail — and if it does not work</summary>
          <div class="details-body"><p>${esc(step.detail)}</p>
          <p><strong>If not:</strong> ${esc(step.ifNot)}</p></div>
        </details>`;
      return `
      <div class="step${isDone ? " is-done" : isCurrent ? " is-current" : " is-locked"}" id="step-${esc(step.id)}">
        <div class="step-head">
          <span class="step-check">
            <input type="checkbox" id="${esc(inputId)}" data-job-tick="steps" data-item="${esc(step.id)}"
              ${isDone ? "checked" : ""} ${reachable ? "" : "disabled"}
              aria-label="Step ${index + 1} done: ${esc(step.title)}" />
          </span>
          <label class="step-title" for="${esc(inputId)}">${index + 1}. ${esc(step.title)}${isDone ? " ✓" : isCurrent ? " — do this now" : ""}</label>
        </div>
        <div class="step-body">
          ${
            isDone
              ? `<details class="why"><summary>Step done — show detail</summary><div class="details-body">${body}</div></details>`
              : !reachable
                ? `<details class="why"><summary>Preview this step</summary><div class="details-body">${body}</div></details>`
                : body
          }
          ${
            !reachable && !isDone
              ? `<span class="step-lock-note">${stepsLocked ? (!theoryDone ? "Locked until the Understand first theory check is done." : "Locked until the safety gate above is confirmed.") : "Locked until the step before it is ticked — order matters in this job."}</span>`
              : ""
          }
        </div>
      </div>`;
    })
    .join("");

  const checkpointsHtml = pack.checkpoints
    .map((checkpoint) => {
      const stepIndex = checkpointStepIndex.get(checkpoint.id) ?? 0;
      const reached = !stepsLocked && doneSteps.length >= stepIndex;
      const lockNote = stepsLocked
        ? (!theoryDone ? "Locked until the theory check and safety gate are done." : "Locked until the safety gate is confirmed.")
        : `Locked until you reach step ${stepIndex + 1} (${pack.steps[stepIndex]?.title ?? ""}).`;
      return checkpointHtml(
        pack,
        checkpoint,
        mine.readings[checkpoint.id] ?? "",
        !reached,
        lockNote,
      );
    })
    .join("");

  const evidenceLocked = stepsLocked || !allStepsDone;
  const evidenceHtml = pack.evidence
    .map((item) => {
      const inputId = `evidence-${pack.id}-${item.id}`;
      return `
      <div class="check-row">
        <input type="checkbox" id="${esc(inputId)}" data-job-tick="evidence" data-item="${esc(item.id)}"
          ${tickedEvidence.has(item.id) ? "checked" : ""} ${evidenceLocked ? "disabled" : ""} />
        <div style="flex:1;min-width:0">
          <label class="check-label" for="${esc(inputId)}">${esc(item.capture)}</label>
          <span class="check-why">${esc(item.why)}<br />
          <strong>Artefact:</strong> ${esc(item.artefact)}<br />
          <span class="muted">No camera:</span> ${esc(item.withoutCamera)}</span>
        </div>
      </div>`;
    })
    .join("");

  // The sticky bar always names the actual next incomplete action, in a
  // short label that can never overflow the bar; the full wording stays
  // available to assistive tech (and as a tooltip) via aria-label/title.
  const pendingReading = pack.checkpoints.find((checkpoint) => {
    const stepIndex = checkpointStepIndex.get(checkpoint.id);
    return (
      stepIndex !== undefined &&
      stepIndex < doneSteps.length &&
      (mine.readings[checkpoint.id] ?? "").trim().length === 0
    );
  });
  const nextBar = (short: string, full: string, inner: string) =>
    inner.replace("__LABEL__", `<span class="nextbar-label">${esc(short)}</span>`)
      .replaceAll("__FULL__", esc(full));
  const nextAction = prereqLocked
    ? nextBar(
        `Locked — finish Job ${incompletePrereqs[0]!.sequence} first`,
        `Locked — finish the earlier job first: ${incompletePrereqs[0]!.title}`,
        `<a class="btn" href="#/job?id=${encodeURIComponent(incompletePrereqs[0]!.id)}" aria-label="__FULL__" title="__FULL__">${LOCK_ICON}__LABEL__ →</a>`,
      )
    : !theoryDone
      ? nextBar(
          "Understand first — theory check ↑",
          "Understand first: work through the theory, then mark the theory check",
          `<button type="button" class="btn" data-scroll-to="phase-understand" aria-label="__FULL__" title="__FULL__">__LABEL__</button>`,
        )
      : !mine.safetyConfirmed
        ? nextBar(
          "Read & confirm the safety gate ↑",
          "Read the safety gate, then confirm it",
          `<button type="button" class="btn" data-scroll-to="safety-gate" aria-label="__FULL__" title="__FULL__">__LABEL__</button>`,
        )
      : pendingReading
        ? nextBar(
            "Next: record your reading ↓",
            `Next: record your reading — ${pendingReading.title}`,
            `<button type="button" class="btn" data-scroll-to="checkpoint-${esc(pendingReading.id)}" aria-label="__FULL__" title="__FULL__">__LABEL__</button>`,
          )
        : !allStepsDone
          ? nextBar(
              `Next: step ${currentStepIndex + 1} of ${pack.steps.length} ↓`,
              `Next: step ${currentStepIndex + 1} of ${pack.steps.length} — ${pack.steps[currentStepIndex]!.title}`,
              `<button type="button" class="btn" data-scroll-to="step-${esc(pack.steps[currentStepIndex]!.id)}" aria-label="__FULL__" title="__FULL__">__LABEL__</button>`,
            )
          : readingsDone < pack.checkpoints.length
            ? nextBar(
                `Record readings (${readingsDone}/${pack.checkpoints.length}) ↓`,
                `Record your readings (${readingsDone} of ${pack.checkpoints.length} done)`,
                `<button type="button" class="btn" data-scroll-to="phase-prove" aria-label="__FULL__" title="__FULL__">__LABEL__</button>`,
              )
            : !assessorPass
              ? nextBar(
                  "Capture evidence & hand over ↓",
                  "Capture evidence and hand over",
                  `<button type="button" class="btn" data-scroll-to="phase-handover" aria-label="__FULL__" title="__FULL__">__LABEL__</button>`,
                )
              : next
                ? nextBar(
                    `Next job: Job ${next.sequence} →`,
                    `Next job: ${next.title}`,
                    `<a class="btn" href="#/job?id=${encodeURIComponent(next.id)}" aria-label="__FULL__" title="__FULL__">__LABEL__</a>`,
                  )
                : nextBar(
                    "Back to the pathway →",
                    "Back to the pathway",
                    `<a class="btn" href="#/jobs" aria-label="__FULL__" title="__FULL__">__LABEL__</a>`,
                  );

  container.innerHTML = `
    <section class="page page-job">
      <div class="page-header">
        <span class="eyebrow"><span class="eyebrow-part">Job ${pack.sequence}</span><span class="eyebrow-part">${esc(pack.stage)}</span></span>
        <h1>${esc(pack.title)}</h1>
        <p class="page-sub">${esc(pack.subtitle)}</p>
        ${chipsHtml(pack)}
        <div class="job-actions">
          <button type="button" class="btn btn-secondary" data-job-print>Print job card</button>
          <a class="btn btn-secondary" href="#/jobs">All jobs</a>
        </div>
      </div>

      ${storageWarning()}
      ${pack.review.status !== "approved" ? prototypeWarning() : ""}

      <div class="job-sticky" aria-label="Job progress">
        <div class="job-sticky-row">
          <span class="phase-label">${esc(PHASES.find((p) => p.id === currentPhase)!.label)}</span>
          <span class="step-count" data-job-progress aria-live="polite">${doneSteps.length}/${pack.steps.length} steps · ${readingsDone}/${pack.checkpoints.length} readings</span>
        </div>
        <div class="progress-track" role="progressbar" aria-valuemin="0" aria-valuemax="${pack.steps.length}" aria-valuenow="${doneSteps.length}" aria-label="Checklist steps ticked">
          <div class="progress-fill" style="width:${Math.round((doneSteps.length / pack.steps.length) * 100)}%"></div>
        </div>
        <nav class="phase-tabs" aria-label="Job phases">
          ${PHASES.map(
            (phase, i) =>
              `<button type="button" class="phase-tab${phase.id === currentPhase ? " is-current" : phaseDone[phase.id] ? " is-done" : ""}" data-scroll-to="phase-${phase.id}" aria-label="Go to phase ${i + 1}: ${phase.label}${phaseDone[phase.id] ? " (done)" : phase.id === currentPhase ? " (current)" : ""}"${phase.id === currentPhase ? ' aria-current="step"' : ""}><span class="phase-tab-bar" aria-hidden="true"></span><span class="phase-tab-label">${phaseDone[phase.id] ? "✓" : i + 1} ${phase.shortLabel}</span></button>`,
          ).join("")}
        </nav>
      </div>
      <div class="job-nextbar-sentinel" aria-hidden="true"></div>

      <section class="phase" id="phase-understand" aria-labelledby="phase-understand-title">
        <div class="phase-head"><span class="phase-num" aria-hidden="true">1</span><h2 id="phase-understand-title">Understand first</h2></div>
        <p class="phase-intro"><strong>Theory before touch.</strong> Watching someone and copying them is how people get hurt and systems fail. Work through these ideas first — they are the theory that makes this job safe and fault-findable. Steps stay locked until the theory check below is done.</p>
        <article class="card">
          <h3>${esc(pack.theoryPhase.title)}</h3>
          <p class="small">${esc(pack.theoryPhase.intro)}</p>
          ${pack.theoryPhase.sections
            .map(
              (section) => `<details class="why" data-job-guide>
                <summary>${esc(section.title)}</summary>
                <div class="details-body">
                  <p>${esc(section.concept)}</p>
                  <p><strong>In this job:</strong> ${esc(section.example)}</p>
                  <p><strong>Common misconception:</strong> ${esc(section.misconception)}</p>
                  <p class="muted"><strong>Where this pays off:</strong> ${esc(section.paysOffAt)}</p>
                  <h3>Check your understanding</h3>
                  ${section.checkQuestions
                    .map(
                      (q) => `<p><strong>${esc(q.question)}</strong></p>
                        <details class="why"><summary>Answer and explanation</summary>
                        <div class="details-body"><p><strong>${esc(q.answer)}</strong></p><p>${esc(q.explanation)}</p></div></details>`,
                    )
                    .join("")}
                </div>
              </details>`,
            )
            .join("")}
          <h3>You are ready to touch kit when you can:</h3>
          ${list(pack.theoryPhase.readyGate)}
          <label class="gate-confirm${mine.theoryConfirmed ? " is-confirmed" : ""}">
            <input type="checkbox" data-job-theory-confirm ${mine.theoryConfirmed ? "checked" : ""} />
            <span class="gate-copy"><strong>${mine.theoryConfirmed ? "Theory check self-marked complete ✓" : "I worked through the theory and answered the check questions."}</strong>
            <span>${mine.theoryConfirmed ? "Self-marked: this records your honest attempt, not an assessor pass. Your supervisor may ask you to explain any idea out loud." : "Self-marked honestly: tick only after attempting every check question. This is not an assessor pass."}</span></span>
          </label>
          <details class="why">
            <summary>Supervisor override for the theory gate</summary>
            <div class="details-body">
              <p class="small">Only if a supervisor has checked your understanding another way. The supervisor must be named — an unnamed tick unlocks nothing.</p>
              <div class="field-block">
                <label for="theory-supervisor-name-${esc(pack.id)}">Supervisor name</label>
                <input id="theory-supervisor-name-${esc(pack.id)}" type="text" data-job-supervisor-name
                  value="${esc(mine.supervisorName)}" placeholder="Who checked your understanding?" autocomplete="off" />
              </div>
              <label class="gate-confirm${theoryOverrideValid ? " is-confirmed" : ""}">
                <input type="checkbox" data-job-theory-override ${mine.theoryOverride ? "checked" : ""} />
                <span class="gate-copy"><strong>${theoryOverrideValid ? "Theory override recorded ✓" : "My supervisor checked my understanding and agrees I may proceed."}</strong>
                <span>${theoryOverrideValid ? `Override recorded for ${esc(mine.supervisorName.trim())}. The theory is still owed.` : "Steps stay locked until the supervisor is named above and this is ticked."}</span></span>
              </label>
            </div>
          </details>
        </article>
      </section>

      <section class="phase" id="phase-before" aria-labelledby="phase-before-title">
        <div class="phase-head"><span class="phase-num" aria-hidden="true">2</span><h2 id="phase-before-title">Before you start</h2></div>
        <p class="phase-intro">Know the finished job, check the kit, pass the safety gate. Nothing is touched before this phase.</p>

        <article class="card">
          <h3>The job</h3>
          <p class="small">${esc(pack.customerSituation)}</p>
          <p class="small muted">${esc(pack.story.continuity)}</p>
          <details class="why">
            <summary>Time plan and what to say first</summary>
            <div class="details-body">
              <h3>Time plan — about ${pack.estimatedMinutes} minutes</h3>
              <ul>${pack.timePlan.map((t) => `<li><strong>${esc(t.phase)} — ${t.minutes} min:</strong> ${esc(t.note)}</li>`).join("")}</ul>
              <h3>Say to the customer at the start</h3>${list(pack.customerScripts.start)}
              <p><strong>Customer goal:</strong> ${esc(pack.story.customerGoal)}</p>
            </div>
          </details>
          <ul class="outcome-list">${pack.outcomeSummary.map((o) => `<li>${esc(o)}</li>`).join("")}</ul>
          <details class="why">
            <summary>Finished result, scope and limits</summary>
            <div class="details-body">
              <p><strong>Finished result:</strong> ${esc(pack.finishedResult)}</p>
              <p><strong>In scope:</strong></p>${list(pack.scope.inScope)}
              <p><strong>Out of scope:</strong></p>${list(pack.scope.outOfScope)}
              <p><strong>Limits:</strong></p>${list(pack.scope.limits)}
            </div>
          </details>
          ${diagramsHtml(pack)}
          ${
            prerequisites.length
              ? `<p class="small"><strong>Do first:</strong> ${prerequisites
                  .map((p) => `<a href="#/job?id=${encodeURIComponent(p.id)}">${esc(p.title)}</a>`)
                  .join(" · ")}</p>`
              : ""
          }
        </article>

        <article class="card">
          <h3>Kit check — ${esc(KIT_LABELS[pack.kitTier])}</h3>
          <p class="small">${esc(pack.kitNotes)}</p>
          <details class="why">
            <summary>Kit list — ${pack.tools.length} tools, ${pack.materials.length} materials</summary>
            <div class="details-body">
          <ul class="kit-list">
            ${pack.tools.map((tool) => `<li><strong>${esc(tool.name)}</strong> — ${esc(tool.purpose)}${tool.alternatives.length ? `<br /><span class="muted">Alternatives:</span> ${tool.alternatives.map(esc).join("; ")}` : ""}<br /><span class="muted">Missing or damaged:</span> ${esc(tool.ifMissing)}</li>`).join("")}
            ${pack.materials.map((material) => `<li><strong>${esc(material.name)}</strong> — ${esc(material.specification)}<br /><span class="muted">${esc(material.notes)}</span>${material.alternatives.length ? `<br /><span class="muted">Alternatives:</span> ${material.alternatives.map(esc).join("; ")}` : ""}<br /><span class="muted">Missing or damaged:</span> ${esc(material.ifMissing)}</li>`).join("")}
          </ul>
            </div>
          </details>
          <details class="why">
            <summary>Shared-kit check-out, check-in and record sheet</summary>
            <div class="details-body">
              <h3>Check the kit out</h3>${list(pack.kitCheck.checkOut)}
              <h3>Check the kit back in</h3>${list(pack.kitCheck.checkIn)}
              <h3>Record sheet — fill in every field</h3>
              <ul>${pack.recordSheet.map((r) => `<li><strong>${esc(r.field)}:</strong> e.g. ${esc(r.example)} <span class="muted">(${esc(r.why)})</span></li>`).join("")}</ul>
            </div>
          </details>
          ${guidesHtml(pack)}
        </article>

        ${
          incompletePrereqs.length
            ? `<article class="card" role="note">
                <h3>Prerequisite not finished</h3>
                <p class="small">Finish first: ${incompletePrereqs.map((p) => esc(p.title)).join(", ")}.
                A supervisor may agree an override, but it must be named — an unnamed tick unlocks nothing.</p>
                <div class="field-block">
                  <label for="supervisor-name-${esc(pack.id)}">Supervisor name</label>
                  <input id="supervisor-name-${esc(pack.id)}" type="text" data-job-supervisor-name
                    value="${esc(mine.supervisorName)}" placeholder="Who agreed you may start?" autocomplete="off" />
                </div>
                <label class="gate-confirm${overrideValid ? " is-confirmed" : ""}">
                  <input type="checkbox" data-job-prereq-override ${mine.prerequisiteOverride ? "checked" : ""} />
                  <span class="gate-copy"><strong>${overrideValid ? "Supervisor override recorded ✓" : "My supervisor agrees I may start this job now."}</strong>
                  <span>${overrideValid ? `Override recorded for ${esc(mine.supervisorName.trim())}. The prerequisite job is still owed.` : "Steps stay locked until the supervisor is named above and this is ticked."}</span></span>
                </label>
              </article>`
            : ""
        }

        <article class="card safety-card" id="safety-gate">
          <h3>Safety gate — before you touch anything</h3>
          ${list(pack.safety.gate)}
          <h3>Stop rules</h3>
          <div class="stop-box">${list(pack.safety.stopRules)}</div>
          <p class="small"><strong>Wear / use:</strong> ${pack.safety.ppe.map(esc).join(" · ")}</p>
          <label class="gate-confirm${mine.safetyConfirmed ? " is-confirmed" : ""}">
            <input type="checkbox" data-job-safety-confirm ${mine.safetyConfirmed ? "checked" : ""} />
            <span class="gate-copy"><strong>${mine.safetyConfirmed ? "Safety gate confirmed ✓" : "I have checked every safety-gate item and I understand the stop rules."}</strong>
            <span>${mine.safetyConfirmed ? "Steps, readings and evidence are unlocked in order. Untick this only if something changes and you need to stop and re-check." : "Steps, readings and evidence stay locked until this is ticked."}</span></span>
          </label>
        </article>
      </section>

      <section class="phase" id="phase-do" aria-labelledby="phase-do-title">
        <div class="phase-head"><span class="phase-num" aria-hidden="true">3</span><h2 id="phase-do-title">Do the job</h2></div>
        <p class="phase-intro">One step at a time, in order. Ticks are my checklist, not evidence — the readings in “Prove it” are the evidence.</p>
        ${
          stepsLocked
            ? `<p class="stop-box"><strong>Steps locked:</strong> ${prereqLocked ? "finish the prerequisite job, or record a named supervisor override above" : !theoryDone ? "complete the Understand first theory check above — theory before touch" : "confirm the safety gate above"}.</p>`
            : ""
        }
        ${stepsHtml}
      </section>

      <section class="phase" id="phase-prove" aria-labelledby="phase-prove-title">
        <div class="phase-head"><span class="phase-num" aria-hidden="true">4</span><h2 id="phase-prove-title">Prove it</h2></div>
        <p class="phase-intro">Record what you actually measured. A reading unlocks when you reach its step.</p>
        ${checkpointsHtml}
        <h3>Fault-finding practice</h3>
        <p class="small">Work each fault in the safe test order. Measure first, guess last.</p>
        ${faultScenariosHtml(pack)}
      </section>

      <section class="phase" id="phase-handover" aria-labelledby="phase-handover-title">
        <div class="phase-head"><span class="phase-num" aria-hidden="true">5</span><h2 id="phase-handover-title">Hand over</h2></div>
        <p class="phase-intro">Evidence and sign-off. Target evidence level: <strong>${esc(SIGN_OFF_LABELS[pack.signOff.level])}</strong> (target, not yet achieved).</p>
        <article class="card">
          <p class="small">${esc(pack.signOff.statement)}</p>
          <p class="signoff-state${assessorPass ? " is-pass" : ""}">${
            assessorPass
              ? `Signed off: <strong>${esc(mine.assessor.name.trim())}</strong>, ${esc(mine.assessor.date)}, result: <strong>pass</strong>.`
              : passClaimedButIncomplete
                ? "Pass entered but <strong>not counted</strong>: sign-off needs every step ticked, every reading recorded, every evidence item captured, and a named assessor with a real date. Complete the record first."
                : assessorNotYet
                ? `Assessed by <strong>${esc(mine.assessor.name.trim())}</strong>${mine.assessor.date ? `, ${esc(mine.assessor.date)}` : ""}: <strong>not yet</strong>. This is not a sign-off — agree what to practise and be assessed again.`
                : "Not signed off: no assessor pass recorded yet. Ticking boxes does not make this supervised."
          }</p>
          <details class="why">
            <summary>What to say: fault found, handover, escalation</summary>
            <div class="details-body">
              <h3>When you find a fault</h3>${list(pack.customerScripts.faultFound)}
              <h3>At handover</h3>${list(pack.customerScripts.handover)}
              <p><strong>Handover goal:</strong> ${esc(pack.story.handoverGoal)}</p>
              <h3>When you must escalate or refuse</h3>${list(pack.customerScripts.escalate)}
            </div>
          </details>
          <h3>Evidence to capture</h3>
          ${
            evidenceLocked
              ? `<p class="small"><strong>Evidence locked</strong> until every checklist step is ticked${stepsLocked ? " and the safety gate is confirmed" : ""}.</p>`
              : ""
          }
          ${evidenceHtml}
          <h3>Assessor sign-off</h3>
          <div class="field-block">
            <label for="assessor-name-${esc(pack.id)}">Assessor name</label>
            <input id="assessor-name-${esc(pack.id)}" type="text" data-job-assessor="name" value="${esc(mine.assessor.name)}" ${evidenceLocked ? "disabled" : ""} autocomplete="off" />
          </div>
          <div class="field-block">
            <label for="assessor-date-${esc(pack.id)}">Date</label>
            <input id="assessor-date-${esc(pack.id)}" type="date" data-job-assessor="date" value="${esc(mine.assessor.date)}" ${evidenceLocked ? "disabled" : ""} />
          </div>
          <div class="field-block">
            <label for="assessor-result-${esc(pack.id)}">Result</label>
            <select id="assessor-result-${esc(pack.id)}" data-job-assessor="result" ${evidenceLocked ? "disabled" : ""}>
              <option value="" ${mine.assessor.result === "" ? "selected" : ""}>Not assessed</option>
              <option value="pass" ${mine.assessor.result === "pass" ? "selected" : ""}>Pass</option>
              <option value="not yet" ${mine.assessor.result === "not yet" ? "selected" : ""}>Not yet</option>
            </select>
          </div>
          <details class="why">
            <summary>An assessor will check</summary>
            <div class="details-body">${list(pack.signOff.assessorChecks)}</div>
          </details>
          <p style="margin-top:14px"><button type="button" class="btn btn-secondary" data-job-reset>Clear my checklist, readings and assessor entry for this job</button></p>
        </article>
      </section>

      <div data-job-appendix>
        <details class="appendix">
          <summary>Reference appendix — mistakes and glossary</summary>
          <div class="details-body">
            <h3>Mistakes that cause failures</h3>
            <ul>${pack.commonMistakes.map((m) => `<li><strong>${esc(m.mistake)}</strong> ${esc(m.whyItMatters)}<br /><span class="muted">Do instead:</span> ${esc(m.doInstead)}</li>`).join("")}</ul>
            <h3>Glossary</h3>
            <ul>${pack.glossary.map((g) => `<li><strong>${esc(g.term)}:</strong> ${esc(g.plainMeaning)} <span class="muted">${esc(g.localLanguageNote)}</span></li>`).join("")}</ul>
            <h3>After this job you can</h3>
            ${list(pack.canDoAfter)}
          </div>
        </details>
        <details class="appendix">
          <summary>Reference appendix — practise another way, offline notes</summary>
          <div class="details-body">
            <p><strong>${esc(pack.practiceVariation.title)}.</strong> ${esc(pack.practiceVariation.task)}</p>
            <p><strong>Success looks like:</strong> ${esc(pack.practiceVariation.successLooksLike)}</p>
            <h3>Offline notes</h3>
            ${list(pack.offlineNotes)}
            <h3>Review status</h3>
            <p>${esc(pack.review.note)}</p>
            <p><strong>A practitioner must confirm on real kit:</strong></p>
            ${list(pack.review.confirmItems)}
          </div>
        </details>
      </div>

      <div class="job-nextbar">${nextAction}</div>
    </section>`;

  wireNextBarReveal(container);

  if (focusSelector) {
    container.querySelector<HTMLElement>(focusSelector)?.focus({ preventScroll: true });
  }

  const rerender = (selector?: string) => renderJobPack(container, pack.id, selector);
  const update = (mutate: (entry: PackProgress) => void) => {
    const current = loadProgress();
    const entry = packProgress(current, pack);
    entry.steps = normalizeSteps(pack, entry.steps);
    mutate(entry);
    current.packs[pack.id] = entry;
    saveProgress(current);
    return current;
  };

  container.querySelector<HTMLInputElement>("[data-job-safety-confirm]")?.addEventListener("change", (event) => {
    const input = event.target as HTMLInputElement;
    update((entry) => { entry.safetyConfirmed = input.checked; });
    rerender("[data-job-safety-confirm]");
  });
  container.querySelector<HTMLInputElement>("[data-job-theory-confirm]")?.addEventListener("change", (event) => {
    const input = event.target as HTMLInputElement;
    update((entry) => { entry.theoryConfirmed = input.checked; });
    rerender("[data-job-theory-confirm]");
  });
  container.querySelector<HTMLInputElement>("[data-job-theory-override]")?.addEventListener("change", (event) => {
    const input = event.target as HTMLInputElement;
    update((entry) => { entry.theoryOverride = input.checked; });
    rerender("[data-job-theory-override]");
  });
  container.querySelector<HTMLInputElement>("[data-job-prereq-override]")?.addEventListener("change", (event) => {
    const input = event.target as HTMLInputElement;
    update((entry) => { entry.prerequisiteOverride = input.checked; });
    rerender("[data-job-prereq-override]");
  });
  container.querySelectorAll<HTMLInputElement>("[data-job-supervisor-name]").forEach((nameInput) => {
    nameInput.addEventListener("change", () => {
      update((entry) => { entry.supervisorName = nameInput.value; });
      rerender("[data-job-supervisor-name]");
    });
  });
  container.querySelectorAll<HTMLInputElement>("[data-job-tick]").forEach((input) => {
    input.addEventListener("change", () => {
      const kind = input.getAttribute("data-job-tick") as "steps" | "evidence" | null;
      const itemId = input.getAttribute("data-item");
      if (!kind || !itemId) return;
      update((entry) => {
        if (kind === "steps") {
          const index = pack.steps.findIndex((s) => s.id === itemId);
          if (input.checked) {
            entry.steps = normalizeSteps(pack, [...entry.steps, itemId]);
          } else {
            // Unticking cascades: later steps and evidence no longer stand.
            entry.steps = entry.steps.filter(
              (s) => pack.steps.findIndex((step) => step.id === s) < index,
            );
            entry.evidence = [];
          }
        } else {
          const ticked = new Set(entry.evidence);
          if (input.checked) ticked.add(itemId);
          else ticked.delete(itemId);
          entry.evidence = [...ticked];
        }
      });
      rerender(`[data-job-tick="${kind}"][data-item="${itemId}"]`);
    });
  });
  container.querySelectorAll<HTMLInputElement>("[data-job-reading]").forEach((input) => {
    input.addEventListener("input", () => {
      const checkpointId = input.getAttribute("data-job-reading");
      if (!checkpointId) return;
      update((entry) => { entry.readings[checkpointId] = input.value; });
    });
    input.addEventListener("change", () => {
      const checkpointId = input.getAttribute("data-job-reading");
      if (checkpointId) rerender(`[data-job-reading="${checkpointId}"]`);
    });
  });
  container.querySelectorAll<HTMLInputElement | HTMLSelectElement>("[data-job-assessor]").forEach((input) => {
    input.addEventListener("change", () => {
      const field = input.getAttribute("data-job-assessor") as "name" | "date" | "result" | null;
      if (!field) return;
      update((entry) => { entry.assessor[field] = input.value; });
      rerender(`[data-job-assessor="${field}"]`);
    });
  });
  container.querySelectorAll<HTMLElement>("[data-scroll-to]").forEach((el) => {
    el.addEventListener("click", () => {
      const targetId = el.getAttribute("data-scroll-to");
      const target = targetId ? container.querySelector<HTMLElement>(`#${targetId}`) : null;
      target?.scrollIntoView({ behavior: "smooth", block: "start" });
      target?.querySelector<HTMLElement>("input:not([disabled]), button, summary")?.focus({ preventScroll: true });
    });
  });
  container.querySelector<HTMLButtonElement>("[data-job-print]")?.addEventListener("click", () => {
    // The printed card must carry guides and reference expanded.
    const closed = [...container.querySelectorAll<HTMLDetailsElement>("details:not([open])")];
    closed.forEach((d) => { d.open = true; });
    const restore = () => {
      closed.forEach((d) => { d.open = false; });
      window.removeEventListener("afterprint", restore);
    };
    window.addEventListener("afterprint", restore);
    window.print();
  });
  container.querySelector<HTMLButtonElement>("[data-job-reset]")?.addEventListener("click", () => {
    if (!window.confirm("Clear this job's checklist, readings and assessor entry? This cannot be undone. Export the pilot record first if the centre needs it.")) return;
    const current = loadProgress();
    delete current.packs[pack.id];
    saveProgress(current);
    rerender("[data-job-safety-confirm]");
  });
}
