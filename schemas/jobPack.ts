// Job-pack schema for the job-first redesign.
//
// A job pack is the unit that replaces a lesson: one real job a customer
// might ask for, written so a beginner can do it safely, measure what
// happened, and capture evidence. The schema is deliberately strict about
// the parts that make a pack practical rather than theoretical — a safety
// gate with stop rules, sequential steps, measurement checkpoints with
// fault branches, common mistakes, evidence to capture and an honest
// review status are all required, not optional decoration.
//
// See docs/REDESIGN_JOB_FIRST.md for the blueprint this schema enforces.

import { z } from "zod";

const text = z.string().trim().min(1);
const textList = (min: number) => z.array(text).min(min);

export const JobPackToolSchema = z
  .object({
    name: text,
    purpose: text,
    /** Locally obtainable substitutes, or an empty list if there are none. */
    alternatives: z.array(text),
    /** Stop, or substitute safely, if this item is missing or damaged. */
    ifMissing: text,
  })
  .strict();

export const JobPackMaterialSchema = z
  .object({
    name: text,
    /** How to choose it: what to read on the label or in the manual. */
    specification: text,
    alternatives: z.array(text),
    notes: text,
    ifMissing: text,
  })
  .strict();

export const JobPackSafetySchema = z
  .object({
    /** Checks that must pass before any work starts. */
    gate: textList(4),
    /** Conditions under which the learner must stop and get help. */
    stopRules: textList(4),
    ppe: textList(2),
  })
  .strict();

export const JobPackStepSchema = z
  .object({
    id: text,
    title: text,
    /** The action, in plain language, one step at a time. */
    action: text,
    detail: text,
    /** What the learner should see/hear/read when the step worked. */
    expected: text,
    /** Branch to follow when the expected result does not happen. */
    ifNot: text,
    /** True when this step can hurt someone or damage kit if done wrong. */
    hazard: z.boolean(),
    /** Specific stop rule; required on hazard steps (enforced below). */
    stopRule: text.optional(),
    warning: text.optional(),
    /** Checkpoint the learner must measure at this step, if any. */
    checkpointId: text.optional(),
  })
  .strict();

export const JobPackFaultBranchSchema = z
  .object({
    ifYouRead: text,
    likelyCause: text,
    checkNext: text,
    /** True when this reading means stop work, not keep troubleshooting. */
    stop: z.boolean(),
  })
  .strict();

export const JobPackCheckpointSchema = z
  .object({
    id: text,
    title: text,
    howToMeasure: text,
    /**
     * What a good result looks like. Conditional where it depends on the
     * equipment: teach the learner to read the label, not a false constant.
     */
    expected: text,
    branches: z.array(JobPackFaultBranchSchema).min(3),
    /** Observable pass criteria: what an assessor sees, hears or reads. */
    passCriteria: textList(3),
    commonFailures: textList(2),
    /** Remediation loop: practise this, then retry that. */
    remediation: text,
    /** Exact record artefact for this checkpoint; no camera required. */
    evidenceRecord: text,
  })
  .strict();

export const JobPackMistakeSchema = z
  .object({
    mistake: text,
    whyItMatters: text,
    doInstead: text,
  })
  .strict();

/**
 * THEORY BEFORE TOUCH. VECTOR exists to break the watch-copy-install
 * pattern: no installation skill is taught without the theory that makes
 * it safe and diagnosable, and theory is always taught in the context of
 * the job it protects, never as detached lectures. The Understand phase
 * gates the steps in the UI.
 */
export const JobPackTheoryPhaseSchema = z
  .object({
    title: text,
    intro: text,
    sections: z
      .array(
        z
          .object({
            id: text,
            title: text,
            concept: text,
            /** Concrete example using this job's actual numbers and kit. */
            example: text,
            misconception: text,
            /**
             * Editorial rule: only the theory that makes you do the job
             * well. Every section must name where it pays off in this pack.
             */
            paysOffAt: text,
            checkQuestions: z
              .array(
                z
                  .object({
                    question: text,
                    answer: text,
                    explanation: text,
                  })
                  .strict(),
              )
              .min(2),
          })
          .strict(),
      )
      .min(6),
    /** "You are ready to touch kit when you can explain..." */
    readyGate: textList(4),
  })
  .strict();

export const JobPackEvidenceSchema = z
  .object({
    id: text,
    capture: text,
    why: text,
    /** The exact artefact: photo, record sheet entry, or reading set. */
    artefact: text,
    /** Paper alternative for learners without a camera phone. */
    withoutCamera: text,
  })
  .strict();

/** Structured fault-finding practice: the employable skill, taught safely. */
export const JobPackFaultScenarioSchema = z
  .object({
    id: text,
    title: text,
    symptom: text,
    safetyFirst: text,
    /** Safe test order, cheapest/safest first. Never an unsafe test. */
    testOrder: textList(4),
    likelyCauses: z
      .array(z.object({ cause: text, evidence: text }).strict())
      .min(3),
    fix: text,
    proveFixed: text,
    escalateIf: text,
  })
  .strict();

/** Decision table for the point where the learner actually decides. */
export const JobPackDecisionGuideSchema = z
  .object({
    title: text,
    intro: text,
    rows: z
      .array(
        z
          .object({ condition: text, decision: text, evidence: text })
          .strict(),
      )
      .min(5),
    workedExample: textList(4),
    yourTurn: z.object({ question: text, answer: text }).strict(),
  })
  .strict();

/**
 * How far the evidence from this pack can take a learner. Only the last two
 * levels count towards being an installer; see the redesign blueprint.
 */
export const JobPackSignOffLevelSchema = z.enum([
  "watched",
  "practised",
  "supervised",
  "independent-verified",
]);

export const JobPackReviewStatusSchema = z.enum([
  "needs-practitioner-review",
  "practitioner-reviewed",
  "approved",
]);

/** Which kit the job assumes. A pack must declare this, not imply it. */
export const JobPackKitTierSchema = z.enum([
  "personal-tools",
  "shared-training-kit",
  "customer-job-kit",
]);

export const JobPackScopeSchema = z
  .object({
    /** What this job covers. */
    inScope: textList(2),
    /** Work this job explicitly does not cover or authorise. */
    outOfScope: textList(2),
    /** Limits a learner must be able to state after the job. */
    limits: textList(1),
  })
  .strict();

export const JobPackGlossaryEntrySchema = z
  .object({
    term: text,
    plainMeaning: text,
    /**
     * Local-language support status. Translations are added only after
     * validation with learners; never guessed by an author.
     */
    localLanguageNote: text,
  })
  .strict();

export const JobPackDiagramSchema = z
  .object({
    id: text,
    /** Rendered as a simple inline diagram by the jobs view. */
    kind: z.enum([
      "battery-probes",
      "dc-lighting-parallel",
      "controller-terminals",
      "load-energy-balance",
      "series-parallel-rig",
      "inverter-rig",
      "fault-half-split",
      "service-route",
      "capstone-system",
    ]),
    title: text,
    caption: text,
    altText: text,
  })
  .strict();

/** Worked cable/protection sizing teaching, where a pack needs it. */
export const JobPackSizingGuideSchema = z
  .object({
    title: text,
    method: textList(4),
    workedExample: textList(3),
    selectionRules: textList(4),
  })
  .strict();

/** Component-matching decision table, where a pack needs it. */
export const JobPackMatchingGuideSchema = z
  .object({
    title: text,
    rows: z
      .array(
        z
          .object({
            check: text,
            pwm: text,
            mppt: text,
            record: text,
          })
          .strict(),
      )
      .min(4),
  })
  .strict();

export const JobPackSchema = z
  .object({
    id: z
      .string()
      .regex(/^job-\d{2}-[a-z0-9-]+$/, "id must look like job-01-short-name"),
    version: text,
    sequence: z.number().int().positive(),
    stage: text,
    title: text,
    subtitle: text,
    pathway: text,
    estimatedMinutes: z.number().int().positive(),
    difficulty: z.enum(["beginner", "intermediate", "advanced"]),
    /** Ids of job packs that must come first. */
    prerequisites: z.array(text),
    scope: JobPackScopeSchema,
    kitTier: JobPackKitTierSchema,
    kitNotes: text,
    customerSituation: text,
    finishedResult: text,
    /** One story across the pathway: same customer, battery, lamps, rig. */
    story: z
      .object({
        continuity: text,
        customerGoal: text,
        handoverGoal: text,
      })
      .strict(),
    /** Phase pacing; minutes must sum to estimatedMinutes. */
    timePlan: z
      .array(
        z
          .object({
            phase: z.enum([
              "Understand first",
              "Before you start",
              "Do the job",
              "Prove it",
              "Hand over",
            ]),
            minutes: z.number().int().positive(),
            note: text,
          })
          .strict(),
      )
      .length(5),
    customerScripts: z
      .object({
        start: textList(2),
        faultFound: textList(2),
        handover: textList(2),
        escalate: textList(2),
      })
      .strict(),
    recordSheet: z
      .array(
        z.object({ field: text, example: text, why: text }).strict(),
      )
      .min(6),
    kitCheck: z
      .object({ checkOut: textList(4), checkIn: textList(4) })
      .strict(),
    decisionGuide: JobPackDecisionGuideSchema,
    faultScenarios: z.array(JobPackFaultScenarioSchema).min(3),
    /** Short outcome bullets for list/hero surfaces; finishedResult stays full. */
    outcomeSummary: z.array(text).min(3).max(5),
    /**
     * Guides this pack must carry because of the choices it teaches: a pack
     * that chooses cables/protection must teach sizing; a pack that matches
     * panel/controller/battery must teach matching. Declared, not implied.
     */
    guideRequirements: z
      .object({ sizing: z.boolean(), matching: z.boolean() })
      .strict(),
    canDoAfter: textList(3),
    tools: z.array(JobPackToolSchema).min(4),
    materials: z.array(JobPackMaterialSchema).min(2),
    safety: JobPackSafetySchema,
    steps: z.array(JobPackStepSchema).min(10),
    checkpoints: z.array(JobPackCheckpointSchema).min(4),
    commonMistakes: z.array(JobPackMistakeSchema).min(5),
    theoryPhase: JobPackTheoryPhaseSchema,
    practiceVariation: z
      .object({
        title: text,
        task: text,
        successLooksLike: text,
      })
      .strict(),
    evidence: z.array(JobPackEvidenceSchema).min(4),
    signOff: z
      .object({
        level: JobPackSignOffLevelSchema,
        statement: text,
        assessorChecks: textList(4),
      })
      .strict(),
    review: z
      .object({
        status: JobPackReviewStatusSchema,
        note: text,
        /** Required once a pack claims to be reviewed or approved. */
        reviewer: text.optional(),
        reviewedAt: text.optional(),
        reviewEvidence: text.optional(),
        /** Specific items a practitioner must confirm on real kit. */
        confirmItems: textList(4),
      })
      .strict(),
    glossary: z.array(JobPackGlossaryEntrySchema).min(10),
    diagrams: z.array(JobPackDiagramSchema).min(1),
    sizingGuide: JobPackSizingGuideSchema.optional(),
    matchingGuide: JobPackMatchingGuideSchema.optional(),
    offlineNotes: textList(2),
  })
  .strict()
  .superRefine((pack, ctx) => {
    const checkUnique = (ids: string[], path: string, label: string) => {
      const seen = new Set<string>();
      ids.forEach((id, index) => {
        if (seen.has(id)) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            path: [path, index, "id"],
            message: `duplicate ${label} id "${id}"`,
          });
        }
        seen.add(id);
      });
    };
    checkUnique(pack.steps.map((s) => s.id), "steps", "step");
    checkUnique(pack.checkpoints.map((c) => c.id), "checkpoints", "checkpoint");
    checkUnique(pack.evidence.map((e) => e.id), "evidence", "evidence");

    const checkpointIds = new Set(pack.checkpoints.map((c) => c.id));
    pack.steps.forEach((step, index) => {
      if (step.checkpointId && !checkpointIds.has(step.checkpointId)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["steps", index, "checkpointId"],
          message: `step references unknown checkpoint "${step.checkpointId}"`,
        });
      }
    });

    // Every checkpoint must be reached from a step, otherwise the learner
    // is never told to take that measurement.
    const referenced = new Set(
      pack.steps.map((s) => s.checkpointId).filter((id): id is string => Boolean(id)),
    );
    pack.checkpoints.forEach((checkpoint, index) => {
      if (!referenced.has(checkpoint.id)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["checkpoints", index, "id"],
          message: `checkpoint "${checkpoint.id}" is not referenced by any step`,
        });
      }
    });

    checkUnique(pack.diagrams.map((d) => d.id), "diagrams", "diagram");

    if (pack.review.status !== "needs-practitioner-review") {
      if (!pack.review.reviewer || !pack.review.reviewedAt) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["review"],
          message:
            "a reviewed or approved pack must name its reviewer and review date",
        });
      } else if (
        !/^\d{4}-\d{2}-\d{2}$/.test(pack.review.reviewedAt) ||
        Number.isNaN(Date.parse(pack.review.reviewedAt))
      ) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["review", "reviewedAt"],
          message: "reviewedAt must be a real date in YYYY-MM-DD form",
        });
      }
    }
    if (pack.review.status === "approved" && !pack.review.reviewEvidence) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["review", "reviewEvidence"],
        message:
          "an approved pack must point to its review evidence (what was checked, on what kit)",
      });
    }
    if (pack.guideRequirements.sizing && !pack.sizingGuide) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["sizingGuide"],
        message:
          "this pack chooses cables or protection, so it must carry a sizing guide",
      });
    }
    if (pack.guideRequirements.matching && !pack.matchingGuide) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["matchingGuide"],
        message:
          "this pack matches components, so it must carry a matching guide",
      });
    }

    const planned = pack.timePlan.reduce((sum, p) => sum + p.minutes, 0);
    if (planned !== pack.estimatedMinutes) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["timePlan"],
        message: `timePlan sums to ${planned} minutes, not estimatedMinutes ${pack.estimatedMinutes}`,
      });
    }
    pack.steps.forEach((step, index) => {
      if (step.hazard && !step.stopRule) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["steps", index, "stopRule"],
          message: `hazard step "${step.id}" must carry a specific stop rule`,
        });
      }
    });
    checkUnique(pack.faultScenarios.map((f) => f.id), "faultScenarios", "fault scenario");
    checkUnique(pack.theoryPhase.sections.map((t) => t.id), "theoryPhase", "theory section");
    checkUnique(
      pack.glossary.map((g) => g.term.toLowerCase()),
      "glossary",
      "glossary term",
    );

    if (pack.prerequisites.includes(pack.id)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["prerequisites"],
        message: "a job pack cannot be its own prerequisite",
      });
    }
  });

export type JobPack = z.infer<typeof JobPackSchema>;
export type JobPackStep = z.infer<typeof JobPackStepSchema>;
export type JobPackCheckpoint = z.infer<typeof JobPackCheckpointSchema>;
export type JobPackSignOffLevel = z.infer<typeof JobPackSignOffLevelSchema>;
export type JobPackKitTier = z.infer<typeof JobPackKitTierSchema>;
export type JobPackDiagram = z.infer<typeof JobPackDiagramSchema>;
