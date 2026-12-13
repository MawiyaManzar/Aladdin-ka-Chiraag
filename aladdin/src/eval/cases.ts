import { access, readFile } from "node:fs/promises";
import path from "node:path";

import { parseFrontmatter } from "../skills/discover.js";

export interface EvalCase {
  id: string;
  title: string;
  risk: string;
  skills: string[];
  file: string;
  missing: string[];
}

const REQUIRED_SECTIONS = [
  "objective",
  "existing behavior",
  "expected behavior",
  "acceptance criteria",
  "likely files",
  "security",
  "testing strategy",
];

export async function loadCases(casesDir: string): Promise<EvalCase[]> {
  const { readdir } = await import("node:fs/promises");
  let names: string[];
  try {
    names = (await readdir(casesDir)).filter((name) => name.endsWith(".md")).sort();
  } catch {
    return [];
  }
  const cases: EvalCase[] = [];
  for (const name of names) {
    const file = path.join(casesDir, name);
    cases.push(await loadCase(file));
  }
  return cases;
}

export async function loadCase(file: string): Promise<EvalCase> {
  const text = await readFile(file, "utf8");
  const data = parseFrontmatter(text);
  const missing: string[] = [];
  for (const key of ["id", "title", "risk"]) {
    if (!data[key]) {
      missing.push(`frontmatter ${key}`);
    }
  }
  const body = text.replace(/^---\n[\s\S]*?\n---\n/, "").toLowerCase();
  for (const section of REQUIRED_SECTIONS) {
    if (!body.includes(`## ${section}`)) {
      missing.push(`section ${section}`);
    }
  }
  return {
    id: data.id ?? "",
    title: data.title ?? "",
    risk: data.risk ?? "",
    skills: (data.skills ?? "")
      .split(",")
      .map((item) => item.trim())
      .filter(Boolean),
    file,
    missing,
  };
}

export async function casesDir(aladdinDir: string): Promise<string> {
  const dir = path.join(aladdinDir, "evals", "cases");
  try {
    await access(dir);
  } catch {
    return dir;
  }
  return dir;
}
