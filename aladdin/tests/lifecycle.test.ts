import { execa } from "execa";
import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { describe, expect, it } from "vitest";

import {
  acceptPlan,
  acceptSpec,
  approveTask,
  initTask,
  recoverTask,
  reportTask,
  reviewTask,
  tickTask,
  verifyTask,
} from "../src/app.js";
import { AladdinError } from "../src/errors.js";
import { inspectDiff } from "../src/git/diffGuard.js";
import { runGit } from "../src/git/inspect.js";
import { outcome } from "../src/report/reporter.js";
import { loadState } from "../src/core/state.js";
import { blockedSpec, fourPhasePlan, makeFixture, passingReview, validPlan, validSpec } from "./helpers.js";

const author = ["-c", "user.email=aladdin@example.com", "-c", "user.name=Aladdin Test"] as const;

describe("git safety", () => {
  it("refuses reset and leaves the worktree unchanged", async () => {
    const fixture = await makeFixture();
    try {
      const before = await readFile(path.join(fixture.repo, "README.md"), "utf8");
      await expect(runGit(fixture.repo, ["reset", "--hard"])).rejects.toBeInstanceOf(AladdinError);
      expect(await readFile(path.join(fixture.repo, "README.md"), "utf8")).toBe(before);
    } finally {
      await fixture.cleanup();
    }
  });

  it("preserves a pre-existing edit and distinguishes a later task file", async () => {
    const fixture = await makeFixture();
    try {
      await writeFile(path.join(fixture.repo, "README.md"), "user edit\n", "utf8");
      const state = await initTask(fixture.config, { objective: "Add a note", small: true });
      expect(state.preExistingFiles).toContain("README.md");
      await writeFile(path.join(fixture.repo, "note.txt"), "task\n", "utf8");
      const diff = await inspectDiff(fixture.repo, state.baselineGit, fixture.config.protectedPaths, ["note.txt"]);
      expect(diff.preExisting).toContain("README.md");
      expect(diff.taskFiles).toContain("note.txt");
      expect(diff.taskFiles).not.toContain("README.md");
      expect(await readFile(path.join(fixture.repo, "README.md"), "utf8")).toBe("user edit\n");

      await writeFile(path.join(fixture.repo, "README.md"), "user edit changed again\n", "utf8");
      const again = await inspectDiff(fixture.repo, state.baselineGit, fixture.config.protectedPaths, ["note.txt"]);
      expect(again.touchedPreExisting).toContain("README.md");
      expect(await readFile(path.join(fixture.repo, "README.md"), "utf8")).toBe("user edit changed again\n");
    } finally {
      await fixture.cleanup();
    }
  });

  it("blocks an unapproved secret path and omits the secret value from the report", async () => {
    const fixture = await makeFixture();
    try {
      const state = await initTask(fixture.config, { objective: "Do not leak", small: true });
      await writeFile(path.join(fixture.repo, ".env"), "password=hunter2\n", "utf8");
      await writePlan(fixture.repo, state.planPath, validPlan);
      await acceptPlan(fixture.config, state.taskId, { replan: false, note: "" });
      await verifyTask(fixture.config, state.taskId, "default", []);
      await tickTask(fixture.config, state.taskId, "requested city");
      await writeFile(absolute(fixture.repo, state.reviewPath), passingReview, "utf8");
      const review = await reviewTask(fixture.config, state.taskId);
      expect(review.problems.join("\n")).toMatch(/Secret paths/);
      const report = await reportTask(fixture.config, state.taskId);
      expect(report.text).not.toContain("hunter2");
      expect(outcome(report.state)).not.toBe("complete");
    } finally {
      await fixture.cleanup();
    }
  });

  it("does not reset when HEAD moves; it reports the move", async () => {
    const fixture = await makeFixture();
    try {
      const state = await initTask(fixture.config, { objective: "Watch HEAD", small: true });
      await writeFile(path.join(fixture.repo, "extra.txt"), "x\n", "utf8");
      await execa("git", [...author, "add", "extra.txt"], { cwd: fixture.repo });
      await execa("git", [...author, "commit", "-m", "unexpected"], { cwd: fixture.repo });
      const diff = await inspectDiff(fixture.repo, state.baselineGit, fixture.config.protectedPaths, []);
      expect(diff.headMoved).toBe(true);
      const log = await execa("git", ["log", "--oneline"], { cwd: fixture.repo });
      expect(log.stdout).toMatch(/unexpected/);
    } finally {
      await fixture.cleanup();
    }
  });
});

describe("lifecycle", () => {
  it("blocks a spec with an open question and accepts a complete one", async () => {
    const fixture = await makeFixture();
    try {
      const state = await initTask(fixture.config, { objective: "Filter campaigns by city" });
      await writeFile(absolute(fixture.repo, state.specPath), blockedSpec, "utf8");
      await expect(acceptSpec(fixture.config, state.taskId)).rejects.toMatchObject({ exitCode: 2 });
      const blocked = await loadState(fixture.config, state.taskId);
      expect(blocked.blockingDecisions[0]).toMatch(/city/);
      expect(blocked.specAccepted).toBe(false);

      await writeFile(absolute(fixture.repo, state.specPath), validSpec, "utf8");
      const accepted = await acceptSpec(fixture.config, state.taskId);
      expect(accepted.specAccepted).toBe(true);
      expect(accepted.currentPhase).toBe("plan");
    } finally {
      await fixture.cleanup();
    }
  });

  it("rejects a plan with more than three phases", async () => {
    const fixture = await makeFixture();
    try {
      const state = await initTask(fixture.config, { objective: "Too many phases", small: true });
      await writeFile(absolute(fixture.repo, state.planPath), fourPhasePlan(), "utf8");
      await expect(acceptPlan(fixture.config, state.taskId, { replan: false, note: "" })).rejects.toBeInstanceOf(
        AladdinError,
      );
    } finally {
      await fixture.cleanup();
    }
  });

  it("reloads task state after a fresh read", async () => {
    const fixture = await makeFixture();
    try {
      const state = await initTask(fixture.config, { objective: "Survive a reset" });
      const loaded = await loadState(fixture.config, state.taskId);
      expect(loaded.taskId).toBe(state.taskId);
      expect(loaded.objective).toBe("Survive a reset");
      expect(loaded.scratchpadPath).toBe(state.scratchpadPath);
      expect(loaded.baselineGit.available).toBe(true);
    } finally {
      await fixture.cleanup();
    }
  });

  it("completes only when verification passed, steps are ticked, and the review agrees", async () => {
    const fixture = await makeFixture();
    try {
      const state = await initTask(fixture.config, { objective: "Filter campaigns by city" });
      await writeFile(absolute(fixture.repo, state.specPath), validSpec, "utf8");
      await acceptSpec(fixture.config, state.taskId);
      await writeFile(absolute(fixture.repo, state.planPath), validPlan, "utf8");
      const planned = await acceptPlan(fixture.config, state.taskId, { replan: false, note: "" });
      const scratchpad = await readFile(absolute(fixture.repo, planned.scratchpadPath), "utf8");
      expect(scratchpad).toContain("keep me");
      expect(scratchpad).toContain("- [ ] Phase 1 | The list returns campaigns for the requested city.");

      await verifyTask(fixture.config, state.taskId, "default", []);
      await tickTask(fixture.config, state.taskId, "requested city");
      await writeFile(absolute(fixture.repo, state.reviewPath), passingReview, "utf8");
      const review = await reviewTask(fixture.config, state.taskId);
      expect(review.problems).toEqual([]);
      const report = await reportTask(fixture.config, state.taskId);
      expect(outcome(report.state)).toBe("complete");
      expect(report.text).toContain("\ncomplete\n");
      expect(report.text).toContain("passed: unit");
      expect(report.text).not.toContain("hunter2");
    } finally {
      await fixture.cleanup();
    }
  });

  it("does not call a skipped check a completed task", async () => {
    const fixture = await makeFixture();
    try {
      const state = await initTask(fixture.config, { objective: "Filter campaigns by city" });
      await writeFile(absolute(fixture.repo, state.specPath), validSpec, "utf8");
      await acceptSpec(fixture.config, state.taskId);
      await writeFile(absolute(fixture.repo, state.planPath), validPlan, "utf8");
      await acceptPlan(fixture.config, state.taskId, { replan: false, note: "" });
      await expect(verifyTask(fixture.config, state.taskId, "default", ["unit"])).rejects.toBeInstanceOf(AladdinError);
      const saved = await loadState(fixture.config, state.taskId);
      expect(saved.verificationResults[0]?.status).toBe("skipped");
      expect(outcome(saved)).toBe("incomplete");
      const report = await reportTask(fixture.config, state.taskId);
      expect(report.text).toContain("skipped: unit");
      expect(report.text).toContain("\nincomplete\n");
    } finally {
      await fixture.cleanup();
    }
  });

  it("stops high-risk work until a person confirms HIGH", async () => {
    const fixture = await makeFixture();
    try {
      const state = await initTask(fixture.config, { objective: "Rotate a signing key", small: true });
      await writeFile(absolute(fixture.repo, state.planPath), validPlan.replace("low", "high"), "utf8");
      await acceptPlan(fixture.config, state.taskId, { replan: false, note: "" });
      await expect(verifyTask(fixture.config, state.taskId, "default", [])).rejects.toMatchObject({ exitCode: 2 });
      await expect(approveTask(fixture.config, state.taskId, "yes", "")).rejects.toMatchObject({ exitCode: 2 });
      const approved = await approveTask(fixture.config, state.taskId, "HIGH", "person approved");
      expect(approved.approval.highRisk).toBe(true);
    } finally {
      await fixture.cleanup();
    }
  });
});

describe("recovery", () => {
  it("allows three corrections and blocks the next failure", async () => {
    const fixture = await makeFixture();
    try {
      const state = await initTask(fixture.config, { objective: "Fix the failing check", small: true });
      await writeFile(absolute(fixture.repo, state.planPath), validPlan, "utf8");
      await acceptPlan(fixture.config, state.taskId, { replan: false, note: "" });
      for (let attempt = 0; attempt < 4; attempt += 1) {
        await expect(verifyTask(fixture.config, state.taskId, "fail", [])).rejects.toMatchObject({ exitCode: 1 });
      }
      await expect(verifyTask(fixture.config, state.taskId, "fail", [])).rejects.toMatchObject({ exitCode: 2 });
      const saved = await loadState(fixture.config, state.taskId);
      expect(saved.retryCount).toBe(3);
      expect(saved.currentPhase).toBe("blocked");
      expect(saved.failureHistory.some((entry) => entry.output.includes("password="))).toBe(false);
      await expect(
        recoverTask(
          fixture.config,
          state.taskId,
          "bad",
          "The assertion expected 1 and the handler returned 2. password=hunter2",
        ),
      ).rejects.toMatchObject({ exitCode: 2 });
      const noted = await loadState(fixture.config, state.taskId);
      const serialized = JSON.stringify(noted);
      expect(serialized).not.toContain("hunter2");
      expect(serialized).toContain("[redacted]");
    } finally {
      await fixture.cleanup();
    }
  });

  it("allows two replans and blocks the third", async () => {
    const fixture = await makeFixture();
    try {
      const state = await initTask(fixture.config, { objective: "Replan carefully", small: true });
      await writeFile(absolute(fixture.repo, state.planPath), validPlan, "utf8");
      await acceptPlan(fixture.config, state.taskId, { replan: false, note: "" });
      await acceptPlan(fixture.config, state.taskId, { replan: true, note: "Split the filter." });
      await acceptPlan(fixture.config, state.taskId, { replan: true, note: "Drop the unused field." });
      await expect(acceptPlan(fixture.config, state.taskId, { replan: true, note: "Start over." })).rejects.toMatchObject({
        exitCode: 2,
      });
      const saved = await loadState(fixture.config, state.taskId);
      expect(saved.replanCount).toBe(2);
      expect(saved.currentPhase).toBe("blocked");
    } finally {
      await fixture.cleanup();
    }
  });
});

function absolute(repo: string, stored: string): string {
  return path.join(repo, stored);
}

async function writePlan(repo: string, stored: string, text: string): Promise<void> {
  await writeFile(absolute(repo, stored), text, "utf8");
}
