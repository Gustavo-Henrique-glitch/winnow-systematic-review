import { createArticle, extractYearFromText, splitKeywords } from './articleFactory';
import type { Article } from '../types/article';

interface EndnoteField {
  tag: string;
  value: string;
}

/**
 * Parses EndNote tagged text (`%0 Journal Article`, `%T`, `%A`, ...).
 * Records are separated by blank lines; repeated tags accumulate lists.
 */
export function parseEndnoteString(content: string): Article[] {
  const normalized = content.replace(/\r\n?/g, '\n').replace(/^\uFEFF/, '');
  const blocks = normalized.split(/\n\s*\n/);
  const articles: Article[] = [];

  for (const block of blocks) {
    const lines = block.split('\n');
    if (!lines.some((line) => /^%[A-Za-z0-9@*]/.test(line))) continue;

    const fields: EndnoteField[] = [];
    for (const line of lines) {
      const match = /^%([A-Za-z0-9@*])\s?(.*)$/.exec(line);
      if (match) {
        fields.push({ tag: match[1].toUpperCase(), value: match[2].trim() });
      } else if (fields.length > 0 && line.trim() !== '') {
        const last = fields[fields.length - 1];
        last.value = `${last.value} ${line.trim()}`.trim();
      }
    }

    const values = (tags: string[]) =>
      fields
        .filter((field) => tags.includes(field.tag) && field.value.trim() !== '')
        .map((field) => field.value.trim());
    const first = (tags: string[]) => values(tags)[0] ?? '';

    const keywords = values(['K']).flatMap((value) => splitKeywords(value));
    const title = first(['T']);
    if (!title && values(['A', 'D', 'J'].flat()).length === 0) continue;

    articles.push(
      createArticle({
        title,
        abstract: first(['X']),
        authors: values(['A']),
        year: extractYearFromText(first(['D', '8'])),
        doi: first(['R']),
        journal: first(['J', 'B']),
        keywords,
        rawRecord: lines.join('\n'),
      }),
    );
  }

  return articles;
}
