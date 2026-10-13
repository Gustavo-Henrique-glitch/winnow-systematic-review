import { v4 as uuidv4 } from 'uuid';
import type { Article } from '../types/article';

/**
 * Detects encoding of a buffer and decodes it to a UTF-8 string.
 * Supports: UTF-8 (with/without BOM), UTF-16 LE/BE, ISO-8859-1 fallback.
 */
export function decodeBuffer(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);

  // UTF-8 BOM: EF BB BF
  if (bytes.length >= 3 && bytes[0] === 0xef && bytes[1] === 0xbb && bytes[2] === 0xbf) {
    return new TextDecoder('utf-8').decode(bytes.subarray(3));
  }

  // UTF-16 BE BOM: FE FF
  if (bytes.length >= 2 && bytes[0] === 0xfe && bytes[1] === 0xff) {
    return new TextDecoder('utf-16be').decode(bytes.subarray(2));
  }

  // UTF-16 LE BOM: FF FE
  if (bytes.length >= 2 && bytes[0] === 0xff && bytes[1] === 0xfe) {
    return new TextDecoder('utf-16le').decode(bytes.subarray(2));
  }

  // Try UTF-8 first (most common)
  try {
    const decoder = new TextDecoder('utf-8', { fatal: true });
    return decoder.decode(bytes);
  } catch {
    // Fallback to ISO-8859-1 (Latin-1)
    return new TextDecoder('iso-8859-1').decode(bytes);
  }
}

/**
 * Normalizes line breaks to LF.
 * Handles CRLF, CR, and LF (in that order to avoid double replacement).
 */
function normalizeLineBreaks(text: string): string {
  return text.replace(/\r\n/g, '\n').replace(/\r/g, '\n');
}

/**
 * RIS tag pattern: two uppercase/alphanumeric chars, then 1+ spaces or a
 * tab, a dash, then 0+ spaces/tab before the value.
 * Accepts the "official" 2-space format used by Rayyan ("TI  - value") as
 * well as common real-world variants exported by Zotero/EndNote/Mendeley
 * that use a single space ("TI - value") or a tab as separator.
 * The mandatory whitespace *before* the dash is what keeps this from
 * matching abstract prose containing an inline dash (e.g. "AI-based"),
 * since RIS tags are never immediately followed by "-" with no space.
 */
const RIS_TAG_PATTERN = /^([A-Z][A-Z0-9])[ \t]+-[ \t]*(.*)$/;

interface RisField {
  tag: string;
  value: string;
}

/**
 * Parses raw lines of a single RIS record into structured tag-value pairs.
 * Handles continuation lines (lines not matching "XX  - " pattern
 * belong to the previous field). A blank continuation line is treated as
 * a paragraph separator (common in structured abstracts, e.g.
 * Background/Methods/Results/Conclusions) and preserved as "\n" instead
 * of being collapsed into a single space like non-blank continuations.
 */
function parseRecordLines(lines: string[]): RisField[] {
  const fields: RisField[] = [];

  for (const line of lines) {
    const match = RIS_TAG_PATTERN.exec(line);
    if (match) {
      fields.push({ tag: match[1], value: match[2] });
    } else if (fields.length > 0) {
      const field = fields[fields.length - 1];
      const trimmed = line.trim();
      if (trimmed === '') {
        // Paragraph separator — preserve the break instead of joining with
        // a space. Collapse repeated blank lines into a single break.
        if (!field.value.endsWith('\n')) {
          field.value += '\n';
        }
      } else {
        const needsSpace = field.value !== '' && !field.value.endsWith('\n');
        field.value += (needsSpace ? ' ' : '') + trimmed;
      }
    }
  }

  return fields;
}

/**
 * Gets the first non-empty value for a list of tag names from parsed fields.
 */
function getFirst(fields: RisField[], tags: string[]): string {
  for (const tag of tags) {
    const field = fields.find((f) => f.tag === tag && f.value.trim() !== '');
    if (field) {
      return field.value.trim();
    }
  }
  return '';
}

/**
 * Gets the concatenated value (for multi-line fields with same tag).
 * Only used for abstract where multiple AB lines should be joined.
 */
function getConcatenated(fields: RisField[], tags: string[]): string {
  const values: string[] = [];
  for (const field of fields) {
    if (tags.includes(field.tag) && field.value.trim() !== '') {
      values.push(field.value.trim());
    }
  }
  return values.join(' ');
}

/**
 * Collects all values for given tags, returning a deduplicated list.
 */
function getAll(fields: RisField[], tags: string[]): string[] {
  const seen = new Set<string>();
  const result: string[] = [];
  for (const field of fields) {
    if (tags.includes(field.tag) && field.value.trim() !== '') {
      const val = field.value.trim();
      if (!seen.has(val)) {
        seen.add(val);
        result.push(val);
      }
    }
  }
  return result;
}

// Matches a plausible publication year (1900-2099) anywhere in a string,
// as a fallback for free-text dates where the year isn't the leading
// token (e.g. "Jan 2024", "15 Jan 2024").
const YEAR_TOKEN_PATTERN = /\b(?:19|20)\d{2}\b/;

/**
 * Extracts a 4-digit year from various RIS year formats.
 * Handles: "2024", "2024/01/15", "2024/01//", "2024 Jan 15" (year-first,
 * RIS's own date convention — matched directly), and "Jan 2024" /
 * "15 Jan 2024" (month-first free text — matched via fallback token
 * search so a genuinely undetectable year still returns null rather
 * than silently matching an unrelated 4-digit number).
 */
function extractYear(fields: RisField[]): number | null {
  const yearTags = ['PY', 'Y1', 'DA', 'Y2'];
  for (const tag of yearTags) {
    const field = fields.find((f) => f.tag === tag && f.value.trim() !== '');
    if (!field) continue;
    const value = field.value.trim();

    const leading = /^(\d{4})/.exec(value);
    if (leading) {
      return parseInt(leading[1], 10);
    }

    const token = YEAR_TOKEN_PATTERN.exec(value);
    if (token) {
      return parseInt(token[0], 10);
    }
  }
  return null;
}

/**
 * Extracts DOI from DO/DI tags, or falls back to parsing UR for a DOI pattern.
 */
function extractDoi(fields: RisField[]): string {
  // Try DO, DI tags first
  const doi = getFirst(fields, ['DO', 'DI']);
  if (doi) return doi;

  // Fallback: look for DOI pattern in UR (URL) field
  const urls = getAll(fields, ['UR']);
  for (const url of urls) {
    const match = /(10\.\d{4,}\/[^\s]+)/.exec(url);
    if (match) {
      return match[1];
    }
  }

  return '';
}

/**
 * Extracts and deduplicates keywords from KW and DE tags.
 * Splits values on "; " or "/" to handle compound keyword fields.
 */
function extractKeywords(fields: RisField[]): string[] {
  const seen = new Set<string>();
  const result: string[] = [];

  for (const field of fields) {
    if ((field.tag === 'KW' || field.tag === 'DE') && field.value.trim() !== '') {
      // Split on "; " or "/"
      const parts = field.value.trim().split(/;\s*|\//).map((s) => s.trim()).filter(Boolean);
      for (const part of parts) {
        if (!seen.has(part)) {
          seen.add(part);
          result.push(part);
        }
      }
    }
  }

  return result;
}

/**
 * Normalizes a string to Unicode NFC form.
 */
function normalizeUnicode(text: string): string {
  return text.normalize('NFC');
}

/**
 * Parses a single RIS record block into an Article object.
 */
function parseRecord(rawRecord: string): Article {
  const lines = rawRecord.split('\n');
  const fields = parseRecordLines(lines);

  const title = normalizeUnicode(getFirst(fields, ['TI', 'T1', 'CT']));
  const abstract = normalizeUnicode(getConcatenated(fields, ['AB', 'N2']));
  const authors = getAll(fields, ['AU', 'A1', 'A2', 'A3', 'A4']).map(normalizeUnicode);
  const year = extractYear(fields);
  const doi = normalizeUnicode(extractDoi(fields));
  const journal = normalizeUnicode(getFirst(fields, ['JO', 'T2', 'JF', 'JA']));
  const keywords = extractKeywords(fields).map(normalizeUnicode);

  return {
    id: uuidv4(),
    title,
    abstract,
    authors,
    year,
    doi,
    journal,
    keywords,
    rawRecord: normalizeUnicode(rawRecord),
  };
}

/**
 * Parses a complete RIS file content (already decoded to string) into
 * an array of Article objects.
 *
 * Records are delimited by "TY  - " (start) and "ER  - " (end).
 */
export function parseRisString(content: string): Article[] {
  const normalized = normalizeLineBreaks(content);
  const articles: Article[] = [];

  // Split into records by finding TY and ER boundaries, using the same
  // relaxed tag pattern as field parsing so start/end detection tolerates
  // the same spacing variants (1 or 2 spaces, or a tab).
  const lines = normalized.split('\n');
  let recordLines: string[] = [];
  let inRecord = false;

  for (const line of lines) {
    const tagMatch = RIS_TAG_PATTERN.exec(line);
    const tag = tagMatch ? tagMatch[1] : null;

    if (tag === 'TY') {
      inRecord = true;
      recordLines = [line];
    } else if (inRecord) {
      recordLines.push(line);
      if (tag === 'ER') {
        // End of record
        const rawRecord = recordLines.join('\n');
        articles.push(parseRecord(rawRecord));
        inRecord = false;
        recordLines = [];
      }
    }
  }

  return articles;
}

/**
 * Parses a RIS file from raw binary data (handles encoding detection).
 */
export function parseRisBuffer(buffer: ArrayBuffer): Article[] {
  const content = decodeBuffer(buffer);
  return parseRisString(content);
}

/**
 * Shared warning message shown when a file has content but no record
 * matched the RIS tag pattern — distinguishes "formato não reconhecido"
 * from a genuinely empty file, used by both the Electron main process
 * and the web dev-mode import fallback.
 */
export const RIS_NO_RECORDS_WARNING =
  'Arquivo lido, mas nenhum registro RIS foi reconhecido. Verifique se o arquivo está no formato .ris correto (blocos "TY ... ER").';

/**
 * Returns a warning message when the decoded content is non-empty but no
 * articles were parsed from it, or null otherwise (either articles were
 * found, or the file itself was empty/whitespace-only).
 */
export function getEmptyResultWarning(decodedContent: string, articleCount: number): string | null {
  if (articleCount > 0) return null;
  if (decodedContent.trim().length === 0) return null;
  return RIS_NO_RECORDS_WARNING;
}
