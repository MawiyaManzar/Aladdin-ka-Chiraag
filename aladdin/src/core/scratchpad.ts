export const STEPS_START = "<!-- aladdin:steps:start -->";
export const STEPS_END = "<!-- aladdin:steps:end -->";

export function renderSteps(pending: readonly string[], completed: readonly string[]): string {
  const lines = [
    ...completed.map((step) => `- [x] ${step}`),
    ...pending.map((step) => `- [ ] ${step}`),
  ];
  if (lines.length === 0) {
    lines.push("- [ ] (planner has not listed steps yet)");
  }
  return `${lines.join("\n")}\n`;
}

/** Replace the shared checklist and leave notes outside the markers alone. */
export function upsertSteps(text: string, pending: readonly string[], completed: readonly string[]): string {
  const block = renderSteps(pending, completed);
  if (text.includes(STEPS_START) && text.includes(STEPS_END)) {
    const [pre, rest] = text.split(STEPS_START);
    const post = rest?.split(STEPS_END)[1] ?? "";
    return `${pre ?? ""}${STEPS_START}\n${block}${STEPS_END}${post}`;
  }
  const suffix = text.endsWith("\n") || text.length === 0 ? "" : "\n";
  return `${text}${suffix}\n${STEPS_START}\n${block}${STEPS_END}\n`;
}

export function tickStep(
  pending: readonly string[],
  completed: readonly string[],
  query: string,
): { pending: string[]; completed: string[]; chosen: string } {
  const matches = pending.filter((step) => step === query || step.includes(query));
  const chosen = matches.length === 1 ? matches[0] : undefined;
  if (!chosen) {
    throw new Error(`Expected one pending step matching ${JSON.stringify(query)}, found ${matches.length}.`);
  }
  return {
    pending: pending.filter((step) => step !== chosen),
    completed: completed.includes(chosen) ? [...completed] : [...completed, chosen],
    chosen,
  };
}
