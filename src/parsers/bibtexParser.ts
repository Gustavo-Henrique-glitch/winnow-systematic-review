import { createArticle, extractYearFromText, splitKeywords } from './articleFactory';
import type { Article } from '../types/article';

function stripOuterBraces(value: string): string {
  const trimmed = value.trim();
  if (trimmed.startsWith('{') && trimmed.endsWith('}')) {
    return trimmed.slice(1, -1);
  }
  return trimmed;
}

function unescapeBibtex(value: string): string {
  return value
    .replace(/(?<!\\)[{}]/g, '')
    .replace(/\\([{}&%$#_])/g, '$1')
    .trim();
}

/** Reads a balanced `{...}` value starting at `start`. */
function readBraced(text: string, start: number): { value: string; end: number } {
  let depth = 0;
  let index = start;
  while (index < text.length) {
    const char = text[index];
    if (char === '\\') {
      index += 2;
      continue;
    }
    if (char === '{') depth++;
    if (char === '}') {
      depth--;
      if (depth === 0) {
        return { value: text.slice(start + 1, index), end: index + 1 };
      }
    }
    index++;
  }
  return { value: text.slice(start + 1), end: text.length };
}

function readQuoted(text: string, start: number): { value: string; end: number } {
  let index = start + 1;
  let value = '';
  while (index < text.length) {
    const char = text[index];
    if (char === '\\' && index + 1 < text.length) {
      value += char + text[index + 1];
      index += 2;
      continue;
    }
    if (char === '"') {
      return { value, end: index + 1 };
    }
    value += char;
    index++;
  }
  return { value, end: text.length };
}

function parseFields(body: string): Record<string, string> {
  const fields: Record<string, string> = {};
  let index = 0;

  while (index < body.length) {
    while (index < body.length && /[\s,]/.test(body[index])) index++;
    if (index >= body.length) break;

    const nameMatch = /^[A-Za-z][\w-]*/.exec(body.slice(index));
    if (!nameMatch) {
      index++;
      continue;
    }
    const name = nameMatch[0].toLowerCase();
    index += nameMatch[0].length;
    while (index < body.length && /\s/.test(body[index])) index++;
    if (body[index] !== '=') {
      while (index < body.length && body[index] !== ',') index++;
      continue;
    }
    index++;

    let value = '';
    let done = false;
    while (!done && index < body.length) {
      while (index < body.length && /\s/.test(body[index])) index++;
      const char = body[index];
      if (char === '{') {
        const part = readBraced(body, index);
        value += part.value;
        index = part.end;
      } else if (char === '"') {
        const part = readQuoted(body, index);
        value += part.value;
        index = part.end;
      } else {
        let part = '';
        while (index < body.length && !/[,}\s#]/.test(body[index])) {
          part += body[index];
          index++;
        }
        value += part;
      }
      while (index < body.length && /\s/.test(body[index])) index++;
      if (body[index] === '#') {
        index++;
        continue;
      }
      done = true;
    }

    fields[name] = unescapeBibtex(value);
    while (index < body.length && body[index] !== ',') index++;
    if (body[index] === ',') index++;
  }

  return fields;
}

/**
 * Parses BibTeX entries (`@article{key, field = {value}, ...}`) into
 * Articles. Handles nested braces, quoted values, `#` concatenation and
 * `and`-separated author lists.
 */
export function parseBibtexString(content: string): Article[] {
  const articles: Article[] = [];
  const entryStart = /@([A-Za-z]+)\s*[{(]/g;
  let match: RegExpExecArray | null;

  while ((match = entryStart.exec(content)) !== null) {
    const entryType = match[1].toLowerCase();
    if (['comment', 'preamble', 'string'].includes(entryType)) continue;

    const openIndex = match.index + match[0].length - 1;
    const open = content[openIndex];
    const close = open === '{' ? '}' : ')';
    let depth = 0;
    let index = openIndex;
    let endIndex = content.length;

    while (index < content.length) {
      const char = content[index];
      if (char === '\\') {
        index += 2;
        continue;
      }
      if (char === '{') depth++;
      if (char === '}') {
        depth--;
        if (open === '{' && depth === 0) {
          endIndex = index;
          break;
        }
      }
      if (open === '(' && char === close && depth === 0) {
        endIndex = index;
        break;
      }
      index++;
    }

    const inner = content.slice(openIndex + 1, endIndex);
    const keyEnd = (() => {
      let i = 0;
      let braceDepth = 0;
      while (i < inner.length) {
        const char = inner[i];
        if (char === '{') braceDepth++;
        if (char === '}') braceDepth--;
        if (char === ',' && braceDepth === 0) return i;
        i++;
      }
      return -1;
    })();
    if (keyEnd === -1) continue;

    const fields = parseFields(inner.slice(keyEnd + 1));
    const rawRecord = content.slice(match.index, Math.min(content.length, endIndex + 1));

    const authorField = fields.author || fields.editor || '';
    const authors = authorField
      .split(/\s+and\s+/i)
      .map((author) => unescapeBibtex(stripOuterBraces(author)))
      .filter(Boolean);

    const yearSource = fields.year || fields.date || '';
    const keywords = splitKeywords(fields.keywords ?? fields.keyword ?? '');

    articles.push(
      createArticle({
        title: fields.title,
        abstract: fields.abstract,
        authors,
        year: extractYearFromText(yearSource),
        doi: fields.doi,
        journal: fields.journal || fields.journaltitle || fields.booktitle || fields.publisher,
        keywords,
        rawRecord,
      }),
    );

    entryStart.lastIndex = endIndex + 1;
  }

  return articles;
}
