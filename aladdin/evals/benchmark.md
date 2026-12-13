# Benchmark

The cases in `evals/cases/` are scenarios for Antigravity. They are not executed as product changes by the toolkit.

Repeat the harness check:

```bash
cd aladdin
pnpm test
pnpm aladdin eval
```

`pnpm test` measures pass, fail, skip, timeout, discovery, retry limits, protected paths, preserved edits, and report accuracy.

`pnpm aladdin eval` checks that all 10 case files have the sections a session needs, and writes `evals/BENCHMARK_REPORT.md`.

Repeat a product case by opening a new Antigravity session, asking it to run that case file through Spec, Planner, Implementer, and Reviewer, then scoring the result with `evals/scoring.md`.
