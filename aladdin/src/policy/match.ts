/** Glob match for protected paths. Supports `*` within a segment and `**` across segments. */
export function globMatch(rel: string, pattern: string): boolean {
  const normal = rel.replace(/\\/g, "/").replace(/^\.\//, "");
  const raw = pattern.replace(/\\/g, "/").replace(/^\.\//, "");
  if (!raw) {
    return false;
  }
  const candidates = raw.startsWith("**/") ? [raw, raw.slice(3)] : [raw];
  const base = normal.split("/").pop() ?? normal;
  return candidates.some((item) => test(item, normal) || test(item, base));
}

export function matchesAny(rel: string, patterns: readonly string[]): boolean {
  return patterns.some((pattern) => globMatch(rel, pattern));
}

function test(pattern: string, value: string): boolean {
  return compile(pattern).test(value);
}

function compile(pattern: string): RegExp {
  let source = "^";
  for (let index = 0; index < pattern.length; index += 1) {
    const char = pattern[index];
    if (char === "*") {
      if (pattern[index + 1] === "*") {
        if (pattern[index + 2] === "/") {
          source += "(?:.*/)?";
          index += 2;
          continue;
        }
        source += ".*";
        index += 1;
        continue;
      }
      source += "[^/]*";
      continue;
    }
    if (char === "?") {
      source += "[^/]";
      continue;
    }
    source += char?.replace(/[.+^${}()|[\]\\]/g, "\\$&") ?? "";
  }
  source += "$";
  return new RegExp(source);
}
