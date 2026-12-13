import { readdir, readFile } from "node:fs/promises";
import path from "node:path";

export interface SkillInfo {
  name: string;
  description: string;
  directory: string;
}

export async function discoverSkills(aladdinDir: string): Promise<SkillInfo[]> {
  const root = path.join(aladdinDir, ".agents", "skills");
  let entries;
  try {
    entries = await readdir(root, { withFileTypes: true });
  } catch {
    return [];
  }
  const skills: SkillInfo[] = [];
  for (const entry of entries) {
    if (!entry.isDirectory()) {
      continue;
    }
    const file = path.join(root, entry.name, "SKILL.md");
    let text: string;
    try {
      text = await readFile(file, "utf8");
    } catch {
      continue;
    }
    const data = parseFrontmatter(text);
    skills.push({
      name: data.name || entry.name,
      description: data.description || "",
      directory: path.join(root, entry.name),
    });
  }
  return skills.sort((left, right) => left.name.localeCompare(right.name));
}

export function parseFrontmatter(text: string): Record<string, string> {
  if (!text.startsWith("---\n")) {
    return {};
  }
  const end = text.indexOf("\n---\n", 4);
  if (end === -1) {
    return {};
  }
  const data: Record<string, string> = {};
  const lines = text.slice(4, end).split("\n");
  for (let index = 0; index < lines.length; index += 1) {
    const line = lines[index] ?? "";
    const match = /^([A-Za-z0-9_-]+):\s*(.*)$/.exec(line);
    if (!match) {
      continue;
    }
    const key = match[1] ?? "";
    let value = (match[2] ?? "").trim();
    if (value === ">-" || value === ">" || value === "|") {
      const folded: string[] = [];
      for (let cursor = index + 1; cursor < lines.length; cursor += 1) {
        const next = lines[cursor] ?? "";
        if (!/^\s/.test(next)) {
          break;
        }
        folded.push(next.trim());
        index = cursor;
      }
      value = folded.join(" ");
    } else if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    data[key] = value;
  }
  return data;
}
