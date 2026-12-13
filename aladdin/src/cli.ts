#!/usr/bin/env node
import { pathToFileURL } from "node:url";
import { Command, CommanderError } from "commander";

import { reportTask, acceptPlan, acceptSpec, approveTask, discoveryList, evaluateCases, initTask, preflightTask, recoverTask, reviewTask, skillList, tickTask, verifyTask } from "./app.js";
import { loadConfig } from "./config.js";
import { AladdinError } from "./errors.js";
import { io } from "./io.js";
import { loadState } from "./core/state.js";
import { outcome } from "./report/reporter.js";

const program = new Command();
program
  .name("aladdin")
  .description("Record an Aladdin task, run configured checks, and report what actually happened.")
  .option("-c, --config <path>", "path to harness.config.json")
  .showHelpAfterError(true)
  .exitOverride();

program
  .command("init")
  .description("Create a task, copy Spec, Plan, Scratchpad, and Review, and snapshot git.")
  .requiredOption("--objective <text>", "engineering outcome in plain language")
  .option("--task <id>", "task id to create")
  .option("--small", "one-file fix with an obvious outcome; spec can be skipped")
  .action(async function (this: Command, options: { objective: string; task?: string; small?: boolean }) {
    const config = await loadConfig(configPath(this));
    const state = await initTask(config, {
      objective: options.objective,
      small: Boolean(options.small),
      ...(options.task ? { taskId: options.task } : {}),
    });
    io.stdout(`task ${state.taskId}\nphase ${state.currentPhase}\nscratchpad ${state.scratchpadPath}\n`);
  });

program
  .command("spec")
  .description("Validate Spec.md. Unresolved questions block planning.")
  .requiredOption("--task <id>", "task id")
  .action(async function (this: Command, options: { task: string }) {
    const config = await loadConfig(configPath(this));
    const state = await acceptSpec(config, options.task);
    io.stdout(`spec accepted\nphase ${state.currentPhase}\n`);
  });

program
  .command("plan")
  .description("Validate Plan.md (at most 3 phases) and refresh the shared Scratchpad checklist.")
  .requiredOption("--task <id>", "task id")
  .option("--replan", "count this as a replanning attempt")
  .option("--note <text>", "why the plan is changing")
  .action(async function (this: Command, options: { task: string; replan?: boolean; note?: string }) {
    const config = await loadConfig(configPath(this));
    const state = await acceptPlan(config, options.task, {
      replan: Boolean(options.replan),
      note: options.note ?? "",
    });
    io.stdout(`plan accepted\nrisk ${state.risk}\npending ${state.pendingSteps.length}\n`);
  });

program
  .command("preflight")
  .description("Check the state directory, risk gate, verification profile, and git baseline.")
  .requiredOption("--task <id>", "task id")
  .action(async function (this: Command, options: { task: string }) {
    const config = await loadConfig(configPath(this));
    const { checks } = await preflightTask(config, options.task);
    io.stdout(checks.map((item) => `${item.status}\t${item.id}\t${item.summary}`).join("\n") + "\n");
  });

program
  .command("verify")
  .description("Run one configured verification profile. A skip is not a pass.")
  .requiredOption("--task <id>", "task id")
  .option("--profile <name>", "verification profile", "default")
  .option("--skip <id>", "record a check as skipped", collect, [])
  .action(async function (this: Command, options: { task: string; profile: string; skip: string[] }) {
    const config = await loadConfig(configPath(this));
    const { checks } = await verifyTask(config, options.task, options.profile, options.skip);
    io.stdout(checks.map((item) => `${item.status}\t${item.id}\t${item.summary}`).join("\n") + "\n");
  });

program
  .command("recover")
  .description("Record the suspected cause of a captured failure. Does not raise the correction limit by itself.")
  .requiredOption("--task <id>", "task id")
  .requiredOption("--check <id>", "verification command id")
  .requiredOption("--note <text>", "cause and the correction you will make")
  .action(async function (this: Command, options: { task: string; check: string; note: string }) {
    const config = await loadConfig(configPath(this));
    const state = await recoverTask(config, options.task, options.check, options.note);
    io.stdout(`phase ${state.currentPhase}\n`);
  });

program
  .command("tick")
  .description("Mark one Scratchpad step done.")
  .requiredOption("--task <id>", "task id")
  .requiredOption("--step <text>", "text of the pending step")
  .action(async function (this: Command, options: { task: string; step: string }) {
    const config = await loadConfig(configPath(this));
    const state = await tickTask(config, options.task, options.step);
    io.stdout(`ticked\npending ${state.pendingSteps.length}\n`);
  });

program
  .command("review")
  .description("Compare Review.md with the spec's user stories, verification results, and git diff.")
  .requiredOption("--task <id>", "task id")
  .action(async function (this: Command, options: { task: string }) {
    const config = await loadConfig(configPath(this));
    const { problems } = await reviewTask(config, options.task);
    if (problems.length > 0) {
      throw new AladdinError(problems.join("\n"));
    }
    io.stdout("review consistent\n");
  });

program
  .command("report")
  .description("Write a completion report from recorded results.")
  .requiredOption("--task <id>", "task id")
  .action(async function (this: Command, options: { task: string }) {
    const config = await loadConfig(configPath(this));
    const { state, file, text } = await reportTask(config, options.task);
    io.stdout(text);
    io.stdout(`report ${file}\n`);
    const status = outcome(state);
    if (status !== "complete") {
      throw new AladdinError(`Outcome is ${status}.`, status === "blocked" ? 2 : 1);
    }
  });

program
  .command("status")
  .description("Print the task state so a fresh session can continue.")
  .requiredOption("--task <id>", "task id")
  .option("--json", "print the state JSON")
  .action(async function (this: Command, options: { task: string; json?: boolean }) {
    const config = await loadConfig(configPath(this));
    const state = await loadState(config, options.task);
    if (options.json) {
      io.stdout(`${JSON.stringify(state, null, 2)}\n`);
      return;
    }
    io.stdout(
      [
        `task ${state.taskId}`,
        `phase ${state.currentPhase}`,
        `objective ${state.objective}`,
        `risk ${state.risk}`,
        `spec ${state.specPath}`,
        `plan ${state.planPath}`,
        `scratchpad ${state.scratchpadPath}`,
        `pending ${state.pendingSteps.length}`,
        `verification ${state.verificationResults.map((item) => `${item.id}=${item.status}`).join(", ") || "not_executed"}`,
        "",
      ].join("\n"),
    );
  });

program
  .command("approve")
  .description("Record a person's approval for a high-risk plan. The agent does not run this.")
  .requiredOption("--task <id>", "task id")
  .requiredOption("--confirm <HIGH>", "must be the word HIGH")
  .option("--note <text>", "what was approved")
  .action(async function (this: Command, options: { task: string; confirm: string; note?: string }) {
    const config = await loadConfig(configPath(this));
    await approveTask(config, options.task, options.confirm, options.note ?? "");
    io.stdout("high-risk work approved by this command\n");
  });

program
  .command("skills")
  .description("List skills Antigravity can select.")
  .action(async function (this: Command) {
    const config = await loadConfig(configPath(this));
    io.stdout(await skillList(config));
  });

program
  .command("discover")
  .description("List safe verification commands detected from the project. Does not run them.")
  .action(async function (this: Command) {
    const config = await loadConfig(configPath(this));
    io.stdout(await discoveryList(config));
  });

program
  .command("eval")
  .description("Check that the benchmark cases are complete enough to run.")
  .action(async function (this: Command) {
    const config = await loadConfig(configPath(this));
    const result = await evaluateCases(config);
    io.stdout(result.text);
    if (!result.ok) {
      throw new AladdinError("Benchmark cases are incomplete.");
    }
  });

function configPath(command: Command): string | undefined {
  const options = command.optsWithGlobals() as { config?: string };
  return options.config ?? process.env.ALADDIN_CONFIG;
}

function collect(value: string, previous: string[]): string[] {
  return [...previous, value];
}

export async function run(argv: string[]): Promise<number> {
  try {
    await program.parseAsync(argv, { from: "user" });
    return 0;
  } catch (error) {
    if (error instanceof CommanderError) {
      if (error.exitCode !== 0) {
        io.stderr(`${error.message}\n`);
      }
      return error.exitCode;
    }
    if (error instanceof AladdinError) {
      io.stderr(`${error.message}\n`);
      return error.exitCode;
    }
    io.stderr(`${error instanceof Error ? error.message : "Unknown error"}\n`);
    return 1;
  }
}

const entry = process.argv[1] ? pathToFileURL(process.argv[1]).href : "";
if (import.meta.url === entry) {
  run(process.argv.slice(2)).then((code) => {
    process.exitCode = code;
  });
}
