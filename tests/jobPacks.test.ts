import { describe, expect, it } from "vitest";
import { invalidJobPacks, jobPack, jobPackGraphIssues, jobPacks, nextJobPack, quarantineGraphInvalid } from "../src/data/jobPacks";
import { JobPackSchema } from "../schemas/jobPack";

describe("job packs", () => {
  it("publishes the nine job packs with none quarantined", () => {
    expect(invalidJobPacks).toEqual([]);
    expect(jobPacks.map((pack) => pack.id)).toEqual([
      "job-01-multimeter-battery-checks",
      "job-02-dc-lighting",
      "job-03-panel-controller-battery-rig",
      "job-04-size-it-before-you-sell-it",
      "job-05-bigger-dc-system-rig",
      "job-06-inverter-practice-rig",
      "job-07-fault-find-dead-system",
      "job-08-service-visit",
      "job-09-capstone-full-job",
    ]);
  });

  it("keeps the packs in pathway sequence with earlier packs as prerequisites", () => {
    expect(jobPacks.map((pack) => pack.sequence)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9]);
    expect(jobPacks[0]?.prerequisites).toEqual([]);
    expect(jobPacks[1]?.prerequisites).toContain(jobPacks[0]?.id);
    expect(jobPacks[2]?.prerequisites).toContain(jobPacks[0]?.id);
    expect(jobPacks[2]?.prerequisites).toContain(jobPacks[1]?.id);
    for (const pack of jobPacks) {
      for (const prerequisite of pack.prerequisites) {
        const earlier = jobPack(prerequisite);
        expect(earlier, `${pack.id} prerequisite ${prerequisite}`).not.toBeNull();
        expect(earlier!.sequence).toBeLessThan(pack.sequence);
      }
    }
    expect(jobPacks[3]?.prerequisites).toContain(jobPacks[2]?.id);
    expect(jobPacks[4]?.prerequisites).toContain(jobPacks[3]?.id);
    expect(jobPacks[5]?.prerequisites).toContain(jobPacks[4]?.id);
    expect(jobPacks[6]?.prerequisites).toContain(jobPacks[5]?.id);
    expect(jobPacks[7]?.prerequisites).toContain(jobPacks[6]?.id);
    expect(jobPacks[8]?.prerequisites).toContain(jobPacks[7]?.id);
    expect(nextJobPack(jobPacks[0]!.id)?.id).toBe(jobPacks[1]?.id);
    expect(nextJobPack(jobPacks[2]!.id)?.id).toBe(jobPacks[3]?.id);
    expect(nextJobPack(jobPacks[5]!.id)?.id).toBe(jobPacks[6]?.id);
    expect(nextJobPack(jobPacks[8]!.id)).toBeNull();
  });

  it("gives every pack a safety gate, stop rules and protective equipment", () => {
    for (const pack of jobPacks) {
      expect(pack.safety.gate.length, pack.id).toBeGreaterThanOrEqual(4);
      expect(pack.safety.stopRules.length, pack.id).toBeGreaterThanOrEqual(4);
      expect(pack.safety.ppe.length, pack.id).toBeGreaterThanOrEqual(2);
    }
  });

  it("makes every pack a job to do: steps, checkpoints, fault branches, evidence", () => {
    for (const pack of jobPacks) {
      expect(pack.steps.length, pack.id).toBeGreaterThanOrEqual(10);
      expect(pack.checkpoints.length, pack.id).toBeGreaterThanOrEqual(4);
      expect(pack.commonMistakes.length, pack.id).toBeGreaterThanOrEqual(5);
      expect(pack.evidence.length, pack.id).toBeGreaterThanOrEqual(4);
      expect(pack.canDoAfter.length, pack.id).toBeGreaterThanOrEqual(3);
      for (const checkpoint of pack.checkpoints) {
        expect(checkpoint.branches.length, `${pack.id}/${checkpoint.id}`).toBeGreaterThanOrEqual(3);
        // Every checkpoint is reached from a step, so the learner is
        // actually told to take the measurement.
        expect(
          pack.steps.some((step) => step.checkpointId === checkpoint.id),
          `${pack.id}/${checkpoint.id} referenced by a step`,
        ).toBe(true);
      }
    }
  });

  it("keeps ids unique within and across packs", () => {
    expect(new Set(jobPacks.map((pack) => pack.id)).size).toBe(jobPacks.length);
    for (const pack of jobPacks) {
      for (const ids of [
        pack.steps.map((step) => step.id),
        pack.checkpoints.map((checkpoint) => checkpoint.id),
        pack.evidence.map((item) => item.id),
      ]) {
        expect(new Set(ids).size, pack.id).toBe(ids.length);
      }
    }
  });

  it("states review status honestly: prototype packs are not approved", () => {
    for (const pack of jobPacks) {
      expect(pack.review.status, pack.id).toBe("needs-practitioner-review");
      expect(pack.review.note.length, pack.id).toBeGreaterThan(20);
    }
  });

  it("keeps learner-facing content free of competency-code jargon", () => {
    for (const pack of jobPacks) {
      const learnerText = JSON.stringify(pack);
      expect(learnerText, pack.id).not.toMatch(/\bC\d\.\d\b/);
      expect(learnerText.toLowerCase(), pack.id).not.toContain("competency");
      expect(learnerText.toLowerCase(), pack.id).not.toContain("provenance");
    }
  });

  it("rejects a pack with no safety gate or an unreferenced checkpoint", () => {
    const [first] = jobPacks;
    expect(first).toBeDefined();

    const noSafety = structuredClone(first!) as Record<string, unknown>;
    noSafety.safety = { gate: [], stopRules: [], ppe: [] };
    expect(JobPackSchema.safeParse(noSafety).success).toBe(false);

    const orphanCheckpoint = structuredClone(first!);
    orphanCheckpoint.steps = orphanCheckpoint.steps.map((step) => {
      const { checkpointId: _checkpointId, ...rest } = step;
      return rest;
    });
    expect(JobPackSchema.safeParse(orphanCheckpoint).success).toBe(false);
  });

  it("declares scope, kit tier, glossary and diagrams on every pack", () => {
    for (const pack of jobPacks) {
      expect(pack.scope.inScope.length, pack.id).toBeGreaterThanOrEqual(2);
      expect(pack.scope.outOfScope.length, pack.id).toBeGreaterThanOrEqual(2);
      expect(pack.kitTier, pack.id).toBeTruthy();
      expect(pack.glossary.length, pack.id).toBeGreaterThanOrEqual(3);
      expect(pack.diagrams.length, pack.id).toBeGreaterThanOrEqual(1);
    }
    // Sizing is taught where cable/protection choices are made; matching
    // where panel/controller/battery are matched.
    expect(jobPacks[1]?.sizingGuide?.workedExample.join(" ")).toContain("round trip");
    expect(jobPacks[2]?.sizingGuide?.workedExample.join(" ")).toContain("20 A");
    expect(jobPacks[2]?.matchingGuide?.title).toMatch(/PWM versus MPPT/);
  });

  it("regression: pack 2 short test measures load side of the fuse holder", () => {
    const pack = jobPacks[1]!;
    const s14 = pack.steps.find((step) => step.id === "s14")!;
    const c3 = pack.checkpoints.find((checkpoint) => checkpoint.id === "c3")!;
    // The old, invalid method measured at the battery-end leads with the
    // fuse removed, which opens the positive path and hides a short.
    expect(s14.detail).toContain("LOAD side terminal of the fuse holder");
    expect(s14.detail).toContain("measuring between the battery-end leads proves nothing");
    expect(c3.howToMeasure).toContain("load-side terminal of the fuse holder");
    expect(c3.howToMeasure).not.toMatch(/measure resistance between positive and negative leads at the battery end/i);
    const s15 = pack.steps.find((step) => step.id === "s15")!;
    expect(s15.detail).toContain("battery-side terminal of the fuse holder");
  });

  it("regression: no touch-to-test-heat, no connected Voc, matching covers PWM/MPPT", () => {
    const all = JSON.stringify(jobPacks).toLowerCase();
    expect(all).not.toContain("careful touch");
    expect(all).not.toContain("touch of insulated");
    const pack3 = jobPacks[2]!;
    expect(pack3.practiceVariation.task).toContain("operating voltage");
    expect(pack3.practiceVariation.task).toContain("this is not Voc");
    const matching = JSON.stringify(pack3.matchingGuide);
    expect(matching).toContain("PWM");
    expect(matching).toContain("MPPT");
    expect(matching.toLowerCase()).toContain("temperature-corrected");
  });

  it("rejects reviewed status without reviewer/date and missing scope", () => {
    const [first] = jobPacks;
    const claimed = structuredClone(first!) as Record<string, unknown>;
    claimed.review = { status: "approved", note: "Trust me, it is fine." };
    expect(JobPackSchema.safeParse(claimed).success).toBe(false);
    const noScope = structuredClone(first!) as Record<string, unknown>;
    delete noScope.scope;
    expect(JobPackSchema.safeParse(noScope).success).toBe(false);
    const noKit = structuredClone(first!) as Record<string, unknown>;
    delete noKit.kitTier;
    expect(JobPackSchema.safeParse(noKit).success).toBe(false);
  });

  it("validates the cross-pack graph: sequence, prerequisites, cycles", () => {
    expect(jobPackGraphIssues(jobPacks).size).toBe(0);
    const dup = structuredClone(jobPacks);
    dup[1]!.sequence = dup[0]!.sequence;
    expect(jobPackGraphIssues(dup).size).toBeGreaterThan(0);
    const unknown = structuredClone(jobPacks);
    unknown[1]!.prerequisites = ["job-99-does-not-exist"];
    expect([...jobPackGraphIssues(unknown).values()].flat().join(" ")).toContain("unknown prerequisite");
    const cyclic = structuredClone(jobPacks);
    cyclic[0]!.prerequisites = [cyclic[1]!.id];
    expect([...jobPackGraphIssues(cyclic).values()].flat().join(" ")).toMatch(/cycle|does not come earlier/);
  });
});

describe("material regressions from re-review", () => {
  it("pack 2 checkpoint c2 teaches the sizing-guide fuse rule", () => {
    const c2 = jobPacks[1]!.checkpoints.find((c) => c.id === "c2")!;
    const text = `${c2.howToMeasure} ${c2.expected}`.toLowerCase();
    expect(text).toContain("smallest conductor");
    expect(text).toContain("lamp leads");
    expect(text).toContain("interrupt rating");
    expect(text).toContain("dc voltage rating");
    expect(text).toContain("sizing guide");
    expect(c2.expected).not.toContain("comfortably above");
    const guide = JSON.stringify(jobPacks[1]!.sizingGuide);
    expect(guide).toContain("3%");
    expect(guide).toContain("25%");
    expect(JSON.stringify(jobPacks[1])).not.toContain("by sight and smell, by sight and smell");
  });

  it("pack 3 teaches a worked Voc temperature correction with margin in volts", () => {
    const matching = JSON.stringify(jobPacks[2]!.matchingGuide);
    expect(matching).toContain("25.8 V");
    expect(matching).toContain("margin is 30 - 25.8 = 4.2 V");
    expect(matching).toContain("lowest expected");
    const s11 = jobPacks[2]!.steps.find((s) => s.id === "s11")!;
    expect(s11.action).toContain("fuse OUT");
    expect(s11.detail).toContain("battery-side terminal of the fuse holder");
    expect(s11.detail).toContain("positive reading");
  });

  it("requires guides where choices are taught, and honest review metadata", () => {
    for (const pack of jobPacks) {
      expect(pack.outcomeSummary.length, pack.id).toBeGreaterThanOrEqual(3);
      if (pack.guideRequirements.sizing) expect(pack.sizingGuide, pack.id).toBeDefined();
      if (pack.guideRequirements.matching) expect(pack.matchingGuide, pack.id).toBeDefined();
    }
    const noGuide = structuredClone(jobPacks[1]!) as Record<string, unknown>;
    delete noGuide.sizingGuide;
    expect(JobPackSchema.safeParse(noGuide).success).toBe(false);

    const badDate = structuredClone(jobPacks[0]!) as Record<string, unknown>;
    badDate.review = { status: "practitioner-reviewed", note: "Checked on real kit.", reviewer: "A. Practitioner", reviewedAt: "last Tuesday", confirmItems: ["a","b","c","d"] };
    expect(JobPackSchema.safeParse(badDate).success).toBe(false);

    const noEvidence = structuredClone(jobPacks[0]!) as Record<string, unknown>;
    noEvidence.review = { status: "approved", note: "Checked on real kit.", reviewer: "A. Practitioner", reviewedAt: "2026-12-15", confirmItems: ["a","b","c","d"] };
    expect(JobPackSchema.safeParse(noEvidence).success).toBe(false);
    (noEvidence.review as Record<string, unknown>).reviewEvidence = "Ran on the shared training kit; readings verified.";
    expect(JobPackSchema.safeParse(noEvidence).success).toBe(true);
  });

  it("quarantine cascades to dependents of a quarantined pack", () => {
    const packs = structuredClone(jobPacks);
    // Duplicate pack 1's sequence with pack 2 so both are quarantined in
    // the first pass; pack 3 depends on them and must be quarantined in
    // the cascade, not published with prerequisites silently dropped.
    packs[0]!.sequence = 2;
    const { kept, quarantined } = quarantineGraphInvalid(packs);
    expect(kept).toEqual([]);
    expect(quarantined.map((q) => q.pack.id).sort()).toEqual(
      jobPacks.map((p) => p.id).sort(),
    );
  });
});
