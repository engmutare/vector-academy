// Job-pack register for the job-first redesign.
//
// Follows the same pattern as src/data/lessonContent.ts: packs are
// discovered from content/job-packs/*.json with an eager glob, validated
// against schemas/jobPack.ts at load time, and any pack that does not meet
// the schema is quarantined (reported, never rendered) so one
// work-in-progress file cannot take the platform down.
//
// Packs are small JSON documents bundled with the app, so the jobs list and
// every pack work fully offline once the PWA is installed.

import { JobPackSchema, type JobPack } from "../../schemas/jobPack";

const modules = import.meta.glob("../../content/job-packs/*.json", {
  eager: true,
  import: "default",
}) as Record<string, unknown>;

/** A pack that failed schema validation, with the reasons why. */
export interface InvalidJobPack {
  /** Source path relative to the project root. */
  path: string;
  id: string | null;
  title: string | null;
  issues: string[];
}

const invalid: InvalidJobPack[] = [];
const valid: JobPack[] = [];
const seenIds = new Set<string>();

for (const [path, raw] of Object.entries(modules)) {
  const sourcePath = path.replace(/^.*content\/job-packs\//, "content/job-packs/");
  const parsed = JobPackSchema.safeParse(raw);
  if (!parsed.success) {
    const meta = (raw ?? {}) as { id?: unknown; title?: unknown };
    invalid.push({
      path: sourcePath,
      id: typeof meta.id === "string" ? meta.id : null,
      title: typeof meta.title === "string" ? meta.title : null,
      issues: parsed.error.issues.map((i) => `${i.path.join(".") || "document"} ${i.message}`),
    });
    continue;
  }
  if (seenIds.has(parsed.data.id)) {
    invalid.push({
      path: sourcePath,
      id: parsed.data.id,
      title: parsed.data.title,
      issues: [`duplicate job pack id "${parsed.data.id}"`],
    });
    continue;
  }
  seenIds.add(parsed.data.id);
  valid.push(parsed.data);
}

/**
 * Cross-pack integrity: duplicate sequence numbers, unknown prerequisites
 * and prerequisite cycles are authoring errors. Packs that fail are
 * quarantined like schema failures, never rendered to learners.
 * Exported for tests with synthetic packs.
 */
export function jobPackGraphIssues(packs: JobPack[]): Map<string, string[]> {
  const issues = new Map<string, string[]>();
  const add = (id: string, issue: string) => {
    const list = issues.get(id) ?? [];
    list.push(issue);
    issues.set(id, list);
  };
  const byId = new Map(packs.map((pack) => [pack.id, pack]));
  const sequences = new Map<number, string>();
  for (const pack of packs) {
    const clash = sequences.get(pack.sequence);
    if (clash) {
      add(pack.id, `duplicate sequence ${pack.sequence} (also used by ${clash})`);
      add(clash, `duplicate sequence ${pack.sequence} (also used by ${pack.id})`);
    } else {
      sequences.set(pack.sequence, pack.id);
    }
    for (const prerequisite of pack.prerequisites) {
      const earlier = byId.get(prerequisite);
      if (!earlier) {
        add(pack.id, `unknown prerequisite "${prerequisite}"`);
      } else if (earlier.sequence >= pack.sequence) {
        add(
          pack.id,
          `prerequisite "${prerequisite}" does not come earlier in the sequence`,
        );
      }
    }
  }
  // Cycle detection over prerequisite edges.
  const visiting = new Set<string>();
  const visited = new Set<string>();
  const visit = (id: string, trail: string[]): void => {
    if (visited.has(id)) return;
    if (visiting.has(id)) {
      add(id, `prerequisite cycle: ${[...trail, id].join(" -> ")}`);
      return;
    }
    visiting.add(id);
    for (const prerequisite of byId.get(id)?.prerequisites ?? []) {
      if (byId.has(prerequisite)) visit(prerequisite, [...trail, id]);
    }
    visiting.delete(id);
    visited.add(id);
  };
  for (const pack of packs) visit(pack.id, []);
  return issues;
}

/**
 * Remove graph-invalid packs, cascading: quarantining a pack can orphan its
 * dependents (their prerequisite is now unknown), and those dependents must
 * be quarantined too rather than published with the prerequisite silently
 * dropped and its lock removed. Re-runs until the graph is clean.
 * Exported for tests with synthetic packs.
 */
export function quarantineGraphInvalid(packs: JobPack[]): {
  kept: JobPack[];
  quarantined: { pack: JobPack; issues: string[] }[];
} {
  const kept = [...packs];
  const quarantined: { pack: JobPack; issues: string[] }[] = [];
  for (;;) {
    const issues = jobPackGraphIssues(kept);
    if (!issues.size) break;
    for (let i = kept.length - 1; i >= 0; i -= 1) {
      const pack = kept[i]!;
      const packIssues = issues.get(pack.id);
      if (packIssues) {
        quarantined.push({ pack, issues: packIssues });
        kept.splice(i, 1);
      }
    }
  }
  return { kept, quarantined };
}

const graphResult = quarantineGraphInvalid(valid);
valid.length = 0;
valid.push(...graphResult.kept);
for (const { pack, issues } of graphResult.quarantined) {
  invalid.push({
    path: `content/job-packs/${pack.id}.json`,
    id: pack.id,
    title: pack.title,
    issues,
  });
}

if (invalid.length) {
  console.error(
    `Vector job packs: ${invalid.length} pack(s) did not meet the job-pack schema and were quarantined:\n` +
      invalid.map((d) => `  ${d.path} — ${d.issues.join("; ")}`).join("\n"),
  );
}

/** Packs that meet the schema, in pathway sequence order. */
export const jobPacks: JobPack[] = valid.sort(
  (a, b) => a.sequence - b.sequence || a.id.localeCompare(b.id),
);

/** Packs that failed validation. They are never rendered. */
export const invalidJobPacks: InvalidJobPack[] = invalid;

const byId = new Map(jobPacks.map((pack) => [pack.id, pack]));

export function jobPack(id: string): JobPack | null {
  return byId.get(id) ?? null;
}

/** The pack that follows this one in the pathway, if any. */
export function nextJobPack(id: string): JobPack | null {
  const index = jobPacks.findIndex((pack) => pack.id === id);
  if (index < 0 || index + 1 >= jobPacks.length) return null;
  return jobPacks[index + 1] ?? null;
}
