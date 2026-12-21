/**
 * Heuristic extraction of a sample size ("N") from free-text abstract
 * prose. Tried in order against the raw text so case variants like "N="
 * and "n =" both match; the first pattern that hits wins. Abstracts that
 * mention several sub-study sizes only report the first one found, which
 * keeps the filter permissive rather than a precise extraction tool.
 */
const PARTICIPANT_COUNT_PATTERNS: RegExp[] = [
  /\bn\s*=\s*(\d{1,6})\b/i,
  /\bparticipants?\s*:\s*(\d{1,6})\b/i,
  /\bpatients?\s*:\s*(\d{1,6})\b/i,
  /\b(\d{1,6})\s+participants?\b/i,
  /\b(\d{1,6})\s+patients?\b/i,
];

/**
 * Extracts a sample size from abstract text, or returns null if none of
 * the known patterns match. A null result means "undetectable", not
 * "zero" — callers treat it as "this article can't be filtered by N".
 */
export function extractParticipantCount(text: string): number | null {
  for (const pattern of PARTICIPANT_COUNT_PATTERNS) {
    const match = pattern.exec(text);
    if (match) {
      const n = parseInt(match[1], 10);
      if (!Number.isNaN(n)) {
        return n;
      }
    }
  }
  return null;
}
