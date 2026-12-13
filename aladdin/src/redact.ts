const ASSIGNMENT =
  /\b(api[_-]?key|secret|token|password|authorization|service[_-]?role)\b(\s*[:=]\s*)(\S+)/gi;
const BEARER = /\b(bearer)\s+\S+/gi;

/** Mask credential-shaped text before it is stored or printed. */
export function redact(text: string): string {
  return text.replace(ASSIGNMENT, "$1$2[redacted]").replace(BEARER, "$1 [redacted]");
}

export function tail(text: string, limit = 8_000): string {
  const cleaned = redact(text);
  if (cleaned.length <= limit) {
    return cleaned;
  }
  return cleaned.slice(-limit);
}
