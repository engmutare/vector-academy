import { describe, expect, it } from "vitest";
import { jobPacks } from "../src/data/jobPacks";

/**
 * Material quality gates for v0.4.0: the packs are the template every
 * future pack copies, so the craft rules are tests, not hopes.
 */

const BANNED = [
  "in order to",
  "it is important to note",
  "delve",
  "furthermore",
  "utilise",
  "competency",
  "provenance",
  "comfortably above",
  "careful touch",
];

const REQUIRED_TERMS: Record<string, string[]> = {
  "job-01-multimeter-battery-checks": [
    "multimeter",
    "com",
    "polarity",
    "resting voltage",
    "surface charge",
    "state of charge",
    "state of health",
    "continuity",
    "open circuit",
    "short circuit",
  ],
  "job-02-dc-lighting": [
    "parallel",
    "voltage drop",
    "fuse",
    "interrupt rating",
    "open circuit",
    "short circuit",
    "continuity",
    "polarity",
    "conductor",
    "load current",
  ],
  "job-04-size-it-before-you-sell-it": [
    "load audit",
    "watt-hour",
    "depth of discharge",
    "autonomy",
    "peak sun hours",
    "diversity",
    "efficiency",
    "surge",
    "amp-hour",
    "usable capacity",
  ],
  "job-05-bigger-dc-system-rig": [
    "series",
    "parallel",
    "string",
    "mismatch",
    "mc4",
    "busbar",
    "voltage drop",
    "voc",
    "isc",
    "fuse coordination",
  ],
  "job-06-inverter-practice-rig": [
    "inverter",
    "surge",
    "pure sine",
    "modified sine",
    "efficiency",
    "low-voltage cut-off",
    "backfeed",
    "earthing",
    "neutral",
    "overload",
  ],
  "job-07-fault-find-dead-system": [
    "symptom", "half-split", "open circuit", "short circuit",
    "high resistance", "intermittent", "root cause", "voltage drop",
    "isolation", "prove it",
  ],
  "job-08-service-visit": [
    "baseline", "trend", "degradation", "corrosion", "soiling",
    "settings drift", "load growth", "preventive", "amber",
    "service report",
  ],
  "job-09-capstone-full-job": [
    "capstone", "energy balance", "risk assessment", "evidence portfolio",
    "critical fail", "teach-back", "scope limit", "escalate", "sign-off",
    "licence",
  ],
  "job-03-panel-controller-battery-rig": [
    "voc",
    "vmp",
    "imp",
    "isc",
    "pwm",
    "mppt",
    "operating voltage",
    "voltage drop",
    "interrupt rating",
    "polarity",
  ],
};

function learnerText(pack: (typeof jobPacks)[number]): string {
  return JSON.stringify(pack);
}

describe("job pack material quality (v0.4.0)", () => {
  it("is version 0.4.0, still prototype, one story across packs", () => {
    for (const pack of jobPacks) {
      expect(pack.version, pack.id).toBe("0.4.0");
      expect(pack.review.status, pack.id).toBe("needs-practitioner-review");
      const text = learnerText(pack);
      expect(text, pack.id).toContain("Mrs Ncube");
      expect(text, pack.id).toContain("B-01");
      expect(pack.review.confirmItems.length, pack.id).toBeGreaterThanOrEqual(4);
      expect(pack.review.note.toLowerCase(), pack.id).toContain("translation");
    }
    expect(learnerText(jobPacks[1]!)).toContain("L1");
    expect(learnerText(jobPacks[2]!)).toContain("P-01");
    expect(learnerText(jobPacks[2]!)).toContain("C-01");
    expect(learnerText(jobPacks[4]!)).toContain("P-02");
    expect(learnerText(jobPacks[4]!)).toContain("B-02");
    expect(learnerText(jobPacks[5]!)).toContain("I-01");
    expect(learnerText(jobPacks[6]!)).toContain("I-01");
    expect(learnerText(jobPacks[7]!)).toContain("C-02");
    expect(learnerText(jobPacks[8]!)).toContain("R-01");
  });

  it("every step: one short action, expected result, if-not branch, hazard stop rule", () => {
    for (const pack of jobPacks) {
      for (const step of pack.steps) {
        const label = `${pack.id}/${step.id}`;
        expect(step.action.split(/\s+/).length, label).toBeLessThanOrEqual(32);
        expect(step.title.split(/\s+/).length, label).toBeLessThanOrEqual(12);
        expect(step.expected.length, label).toBeGreaterThan(10);
        expect(step.ifNot.length, label).toBeGreaterThan(10);
        if (step.hazard) {
          expect(step.stopRule, label).toBeTruthy();
          expect(step.stopRule!.length, label).toBeGreaterThan(20);
        }
      }
      expect(pack.steps.some((s) => s.hazard), pack.id).toBe(true);
    }
  });

  it("every checkpoint has an observable pass mark and remediation loop", () => {
    for (const pack of jobPacks) {
      for (const checkpoint of pack.checkpoints) {
        const label = `${pack.id}/${checkpoint.id}`;
        expect(checkpoint.passCriteria.length, label).toBeGreaterThanOrEqual(3);
        expect(checkpoint.commonFailures.length, label).toBeGreaterThanOrEqual(2);
        expect(checkpoint.remediation.toLowerCase(), label).toContain("practise");
        expect(checkpoint.evidenceRecord.length, label).toBeGreaterThan(15);
      }
    }
  });

  it("fault-finding practice: structured, safe order, ranked causes", () => {
    for (const pack of jobPacks) {
      expect(pack.faultScenarios.length, pack.id).toBeGreaterThanOrEqual(4);
      for (const fault of pack.faultScenarios) {
        const label = `${pack.id}/${fault.id}`;
        expect(fault.testOrder.length, label).toBeGreaterThanOrEqual(4);
        expect(fault.likelyCauses.length, label).toBeGreaterThanOrEqual(3);
        expect(fault.safetyFirst.length, label).toBeGreaterThan(15);
        expect(fault.proveFixed.length, label).toBeGreaterThan(15);
        expect(fault.escalateIf.length, label).toBeGreaterThan(15);
      }
    }
    const all = jobPacks.map(learnerText).join(" ").toLowerCase();
    for (const trap of [
      "surface charge",
      "looks fine",
      "negative lead",
      "pwm",
      "mppt",
      "wrong battery type",
      "loose terminal",
      "shaded",
      "surge",
      "mismatched",
      "backfeed",
      "modified sine",
      "half-split",
      "root cause",
      "baseline",
      "settings drift",
      "critical fail",
      "teach-back",
    ]) {
      expect(all, trap).toContain(trap);
    }
  });

  it("decision guide with worked example and your-turn calculation", () => {
    for (const pack of jobPacks) {
      expect(pack.decisionGuide.rows.length, pack.id).toBeGreaterThanOrEqual(5);
      expect(pack.decisionGuide.workedExample.length, pack.id).toBeGreaterThanOrEqual(4);
      expect(pack.decisionGuide.yourTurn.question, pack.id).toMatch(/\d/);
      expect(pack.decisionGuide.yourTurn.answer, pack.id).toMatch(/\d/);
      for (const row of pack.decisionGuide.rows) {
        expect(row.evidence.length, pack.id).toBeGreaterThan(10);
      }
    }
    // Pinned arithmetic: re-derived, not asserted.
    const job2 = JSON.stringify(jobPacks[1]!.decisionGuide);
    expect(job2).toContain("1.25 A");
    expect(job2).toContain("0.18 V");
    const job3 = JSON.stringify(jobPacks[2]!.decisionGuide);
    expect(job3).toContain("25.8 V");
    expect(job3).toContain("4.2 V");
    const job4 = JSON.stringify(jobPacks[3]!.decisionGuide);
    for (const n of ["600 Wh", "800 Wh", "720 Wh", "280 W", "23.3 A"]) expect(job4).toContain(n);
    const job5 = JSON.stringify(jobPacks[4]!.decisionGuide);
    for (const n of ["51.6 V", "23.4 V", "120 Ah", "1440 Wh", "0.07 V"]) expect(job5).toContain(n);
    const job6 = JSON.stringify(jobPacks[5]!.decisionGuide);
    for (const n of ["470 W", "49 A", "78 A", "0.11 V", "612 Wh"]) expect(job6).toContain(n);
    const job7 = JSON.stringify(jobPacks[6]!.decisionGuide);
    for (const n of ["2.6 V", "0.13", "52 W"]) expect(job7).toContain(n);
    const job8 = JSON.stringify(jobPacks[7]!.decisionGuide);
    for (const n of ["30%", "300 Wh", "900 Wh", "180 Wh"]) expect(job8).toContain(n);
    const job9 = JSON.stringify(jobPacks[8]!.decisionGuide);
    for (const n of ["600 Wh", "800 Wh", "720 Wh", "51.6 V", "470 W", "300 Wh", "180 Wh"]) expect(job9).toContain(n);
  });

  it("customer scripts, record sheet, kit check and time plan", () => {
    for (const pack of jobPacks) {
      const scripts = JSON.stringify(pack.customerScripts).toLowerCase();
      expect(scripts, pack.id).toContain("cannot prove");
      expect(pack.customerScripts.escalate.length, pack.id).toBeGreaterThanOrEqual(2);
      expect(pack.recordSheet.length, pack.id).toBeGreaterThanOrEqual(6);
      expect(pack.kitCheck.checkOut.length, pack.id).toBeGreaterThanOrEqual(4);
      expect(pack.kitCheck.checkIn.length, pack.id).toBeGreaterThanOrEqual(4);
      expect(
        pack.timePlan.reduce((sum, p) => sum + p.minutes, 0),
        pack.id,
      ).toBe(pack.estimatedMinutes);
      for (const tool of pack.tools) expect(tool.ifMissing.length).toBeGreaterThan(10);
      for (const material of pack.materials)
        expect(material.ifMissing.length).toBeGreaterThan(10);
      for (const item of pack.evidence) {
        expect(item.artefact.length).toBeGreaterThan(10);
        expect(item.withoutCamera.length).toBeGreaterThan(10);
      }
    }
  });

  it("glossary covers the technical terms and awaits translation review", () => {
    for (const pack of jobPacks) {
      expect(pack.glossary.length, pack.id).toBeGreaterThanOrEqual(12);
      const terms = pack.glossary.map((g) => g.term.toLowerCase()).join(" | ");
      for (const required of REQUIRED_TERMS[pack.id] ?? []) {
        expect(terms, `${pack.id}: ${required}`).toContain(required);
      }
      for (const entry of pack.glossary) {
        expect(entry.localLanguageNote.toLowerCase()).toContain("translation review");
        expect(entry.plainMeaning.split(/\s+/).length).toBeLessThanOrEqual(40);
      }
    }
  });

  it("theory before touch: sections, misconceptions, scenario checks, ready gate", () => {
    for (const pack of jobPacks) {
      const theory = pack.theoryPhase;
      expect(theory.sections.length, pack.id).toBeGreaterThanOrEqual(6);
      expect(theory.readyGate.length, pack.id).toBeGreaterThanOrEqual(4);
      let questions = 0;
      for (const section of theory.sections) {
        expect(section.concept.length, section.id).toBeGreaterThan(80);
        expect(section.example.length, section.id).toBeGreaterThan(40);
        expect(section.misconception.length, section.id).toBeGreaterThan(40);
        // Only the theory that makes you do the job well: named payoff.
        expect(section.paysOffAt.toLowerCase(), section.id).toMatch(/step|checkpoint|fault/);
        const theoryWords =
          section.concept.split(/\s+/).length + section.example.split(/\s+/).length;
        expect(theoryWords, `${section.id} lean theory`).toBeLessThanOrEqual(260);
        expect(section.checkQuestions.length, section.id).toBeGreaterThanOrEqual(2);
        questions += section.checkQuestions.length;
        for (const q of section.checkQuestions) {
          expect(q.question, section.id).toContain("?");
          expect(q.explanation.length, section.id).toBeGreaterThan(30);
        }
      }
      expect(questions, pack.id).toBeGreaterThanOrEqual(12);
    }
    const j1 = JSON.stringify(jobPacks[0]!.theoryPhase).toLowerCase();
    for (const t of ["water", "surface charge", "series", "high-resistance"]) expect(j1).toContain(t);
    const j2 = JSON.stringify(jobPacks[1]!.theoryPhase).toLowerCase();
    for (const t of ["parallel", "ohm", "voltage drop", "negative lead"]) expect(j2).toContain(t);
    const j3 = JSON.stringify(jobPacks[2]!.theoryPhase).toLowerCase();
    for (const t of ["voc", "pwm", "mppt", "wh", "earthing"]) expect(j3).toContain(t);
    const j4 = JSON.stringify(jobPacks[3]!.theoryPhase).toLowerCase();
    for (const t of ["wh", "autonomy", "peak sun", "depth of discharge"]) expect(j4).toContain(t);
    const j5 = JSON.stringify(jobPacks[4]!.theoryPhase).toLowerCase();
    for (const t of ["series", "parallel", "mismatch", "mc4"]) expect(j5).toContain(t);
    const j6 = JSON.stringify(jobPacks[5]!.theoryPhase).toLowerCase();
    for (const t of ["surge", "pure sine", "backfeed", "cut-off"]) expect(j6).toContain(t);
    const j7 = JSON.stringify(jobPacks[6]!.theoryPhase).toLowerCase();
    for (const t of ["symptom", "half-split", "high-resistance", "intermittent"]) expect(j7).toContain(t);
    const j8 = JSON.stringify(jobPacks[7]!.theoryPhase).toLowerCase();
    for (const t of ["baseline", "trend", "degradation", "load growth"]) expect(j8).toContain(t);
    const j9 = JSON.stringify(jobPacks[8]!.theoryPhase).toLowerCase();
    for (const t of ["energy balance", "risk", "evidence", "licence"]) expect(j9).toContain(t);
  });

  it("protection table and battery chemistry are pinned (S1 fixes)", () => {
    const byId = Object.fromEntries(jobPacks.map((p) => [p.id, JSON.stringify(p)]));
    // Fuse values with sums shown, per rig stage.
    expect(byId["job-02-dc-lighting"]).toContain("F1 is 3 A for this lamp job only");
    expect(byId["job-03-panel-controller-battery-rig"]).toContain("20 A x 1.25 = 25 A");
    for (const id of ["job-05-bigger-dc-system-rig", "job-09-capstone-full-job"]) {
      const t = byId[id]!;
      expect(t, id).toContain("PROTECTION TABLE");
      expect(t, id).toContain("30 A x 1.25 = 37.5 A");
      expect(t, id).toContain("F1 40 A");
      expect(t, id).toContain("48.75 A");
      expect(t, id).toContain("F2 50 A and F3 50 A");
      expect(t, id).toContain("78 A x 1.25 = 97.5 A");
      expect(t, id).toContain("F4 100 A");
      expect(t, id).toContain("FL 3 A");
      expect(t, id).toContain("interrupt rating");
      expect(t, id).toContain("Manual values prevail");
    }
    // Chemistry named, watering conditional, lithium contrasted.
    for (const id of [
      "job-03-panel-controller-battery-rig",
      "job-05-bigger-dc-system-rig",
      "job-08-service-visit",
      "job-09-capstone-full-job",
    ]) {
      const t = byId[id]!.toLowerCase();
      expect(t, id).toContain("sealed lead-acid");
      expect(t, id).toContain("no watering");
      expect(t, id).toContain("lithium");
      expect(t, id).toContain("never mix");
    }
    expect(byId["job-08-service-visit"]).toContain("flooded lead-acid");
    expect(byId["job-08-service-visit"]).toContain("distilled water");
    // The two 0.75 sizing factors are labelled as different losses.
    for (const id of ["job-04-size-it-before-you-sell-it", "job-09-capstone-full-job"]) {
      expect(byId[id], id).toContain("system delivery factor");
      expect(byId[id], id).toContain("panel derate");
    }
  });

  it("plain language: no filler, consistent units, sentence discipline", () => {
    for (const pack of jobPacks) {
      const text = learnerText(pack);
      const lower = text.toLowerCase();
      for (const banned of BANNED) {
        expect(lower, `${pack.id}: ${banned}`).not.toContain(banned);
      }
      // Units always spaced: "12 V", never "12V"; area is mm², never mm2.
      expect(text, pack.id).not.toMatch(/\dV\b/);
      expect(text, pack.id).not.toContain("mm2");
      const sentences = text.split(/[.!?]+/).filter((s) => s.trim().length > 0);
      const words = text.split(/\s+/).length;
      expect(words / sentences.length, `${pack.id} avg sentence`).toBeLessThanOrEqual(24);
    }
  });
});
