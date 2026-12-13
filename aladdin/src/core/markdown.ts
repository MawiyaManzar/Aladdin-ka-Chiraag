import type { PlanPhase, Risk } from "../types.js";

export interface Story {
  id: string;
  text: string;
}

export interface SpecReport {
  ok: boolean;
  errors: string[];
  blocking: string[];
  stories: Story[];
  objective: string;
}

export interface PlanReport {
  ok: boolean;
  errors: string[];
  risk: Risk;
  skills: string[];
  phases: PlanPhase[];
}

export interface StoryResult {
  id: string;
  result: "" | "pass" | "fail" | "blocked";
  evidence: string;
}

export function validateSpec(text: string): SpecReport {
  const sections = levelSections(text, 2);
  const errors: string[] = [];
  const blocking: string[] = [];
  const objective = (sections.get("objective") ?? "").trim();
  if (!objective) {
    errors.push("Spec needs an Objective section with the behavior in plain language.");
  }
  if (!(sections.get("behavior") ?? "").trim()) {
    errors.push("Spec needs a Behavior section describing how the function performs.");
  }
  if (!(sections.get("recommended architecture") ?? "").trim()) {
    errors.push("Spec needs a Recommended architecture section for this feature.");
  }
  if (!sections.has("out of scope")) {
    errors.push("Spec needs an Out of scope section.");
  }
  if (!sections.has("open questions")) {
    errors.push("Spec needs an Open questions section. Write 'None.' when nothing is blocked.");
  } else {
    for (const line of (sections.get("open questions") ?? "").split("\n")) {
      const item = line.trim();
      if (item.startsWith("- [ ]")) {
        blocking.push(item.slice(5).trim() || "Unspecified open question");
      }
    }
  }
  const stories = parseStories(sections.get("user stories") ?? "");
  if (stories.length === 0) {
    errors.push("Spec needs at least one user story headed '### US-1' containing 'As a'.");
  }
  return {
    ok: errors.length === 0 && blocking.length === 0,
    errors,
    blocking,
    stories,
    objective,
  };
}

export function validatePlan(text: string): PlanReport {
  const sections = levelSections(text, 2);
  const errors: string[] = [];
  const riskText = (sections.get("risk") ?? "").toLowerCase();
  const risk = (["high", "medium", "low"] as const).find((level) => new RegExp(`\\b${level}\\b`).test(riskText));
  if (!risk) {
    errors.push("Plan needs a Risk section whose text includes low, medium, or high.");
  }
  const skills = bulletList(sections.get("skills") ?? "");
  const phases = parsePhases(text);
  if (phases.length === 0) {
    errors.push("Plan needs at least one '## Phase N' section.");
  }
  if (phases.length > 3) {
    errors.push(`Plan has ${phases.length} phases. Merge work so there are at most 3.`);
  }
  for (const phase of phases) {
    if (!phase.goal) {
      errors.push(`Phase ${phase.number} needs a Goal.`);
    }
    if (phase.files.length === 0) {
      errors.push(`Phase ${phase.number} needs a Files list.`);
    }
    if (!phase.verification) {
      errors.push(`Phase ${phase.number} needs a Verification section.`);
    }
    if (!phase.validation) {
      errors.push(`Phase ${phase.number} needs a Validation section.`);
    }
    if (phase.doneWhen.length === 0) {
      errors.push(`Phase ${phase.number} needs at least one Done when bullet.`);
    }
  }
  return {
    ok: errors.length === 0,
    errors,
    risk: risk ?? "low",
    skills,
    phases,
  };
}

export function planSteps(phases: readonly PlanPhase[]): string[] {
  return phases.flatMap((phase) => phase.doneWhen.map((item) => `Phase ${phase.number} | ${item}`));
}

export function planFiles(phases: readonly PlanPhase[]): string[] {
  return phases.flatMap((phase) => phase.files);
}

export function parseReview(text: string): StoryResult[] {
  const results: StoryResult[] = [];
  for (const chunk of text.split(/^###\s+/m).slice(1)) {
    const [heading, ...rest] = chunk.split("\n");
    const id = heading?.match(/^(US-\d+)\b/i)?.[1]?.toUpperCase();
    if (!id) {
      continue;
    }
    const body = rest.join("\n");
    const result = body.match(/^Result:\s*(pass|fail|blocked)\s*$/im)?.[1]?.toLowerCase();
    const evidence = body.match(/^Evidence:\s*(.+)$/im)?.[1]?.trim() ?? "";
    results.push({
      id,
      result: result === "pass" || result === "fail" || result === "blocked" ? result : "",
      evidence,
    });
  }
  return results;
}

function parseStories(text: string): Story[] {
  const stories: Story[] = [];
  for (const chunk of text.split(/^###\s+/m).slice(1)) {
    const [heading, ...rest] = chunk.split("\n");
    const id = heading?.match(/^(US-\d+)\b/i)?.[1]?.toUpperCase();
    const body = rest.join("\n").trim();
    if (id && /\bAs a\b/i.test(body)) {
      stories.push({ id, text: body });
    }
  }
  return stories;
}

function parsePhases(text: string): PlanPhase[] {
  const parts = text.split(/^## Phase\s+(\d+)\s*:?\s*/m);
  const phases: PlanPhase[] = [];
  for (let index = 1; index + 1 < parts.length; index += 2) {
    const number = Number(parts[index]);
    const body = parts[index + 1] ?? "";
    const [titleLine, ...rest] = body.split("\n");
    const sections = levelSections(rest.join("\n"), 3);
    phases.push({
      number,
      title: (titleLine ?? "").trim(),
      goal: (sections.get("goal") ?? "").trim(),
      files: bulletList(sections.get("files") ?? ""),
      verification: (sections.get("verification") ?? "").trim(),
      validation: (sections.get("validation") ?? "").trim(),
      doneWhen: bulletList(sections.get("done when") ?? ""),
    });
  }
  return phases;
}

function bulletList(text: string): string[] {
  const items: string[] = [];
  for (const line of text.split("\n")) {
    let item = line.trim().replace(/^-\s*/, "").replace(/^`|`$/g, "").trim();
    if (item.startsWith("[ ]") || item.startsWith("[x]") || item.startsWith("[X]")) {
      item = item.slice(3).trim();
    }
    if (item) {
      items.push(item);
    }
  }
  return items;
}

function levelSections(text: string, level: 2 | 3): Map<string, string> {
  const pattern = level === 2 ? /^##\s+(.+?)\s*$/gm : /^###\s+(.+?)\s*$/gm;
  const marks = [...text.matchAll(pattern)];
  const found = new Map<string, string>();
  for (let index = 0; index < marks.length; index += 1) {
    const mark = marks[index];
    const next = marks[index + 1];
    if (!mark) {
      continue;
    }
    const start = mark.index === undefined ? 0 : mark.index + mark[0].length;
    const end = next?.index ?? text.length;
    found.set((mark[1] ?? "").trim().toLowerCase(), text.slice(start, end).trim());
  }
  return found;
}
