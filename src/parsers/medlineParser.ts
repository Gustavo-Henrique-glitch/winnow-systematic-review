import { createArticle, extractYearFromText, splitKeywords } from './articleFactory';
import type { Article } from '../types/article';

interface MedlineField {
  tag: string;
  value: string;
}

/**
 * Parses PubMed/MEDLINE tagged text (`PMID- 123`, `TI  - title`, `AU  - ...`).
 * Records are separated by blank lines; lines starting with six spaces are
 * continuations of the previous tag.
 */
export function parseMedlineString(content: string): Article[] {
  const normalized = content.replace(/\r\n?/g, '\n').replace(/^\uFEFF/, '');
  const blocks = normalized.split(/\n\s*\n/);
  const articles: Article[] = [];

  for (const block of blocks) {
    const fields: MedlineField[] = [];
    for (const line of block.split('\n')) {
      if (line.trim() === '') continue;
      const match = /^([A-Z]{2,4})\s{0,2}-\s?(.*)$/.exec(line);
      if (match) {
        fields.push({ tag: match[1], value: match[2].trim() });
      } else if (fields.length > 0) {
        const last = fields[fields.length - 1];
        last.value = `${last.value} ${line.trim()}`.trim();
      }
    }

    if (fields.length === 0) continue;

    const values = (tags: string[]) =>
      fields
        .filter((field) => tags.includes(field.tag) && field.value.trim() !== '')
        .map((field) => field.value.trim());
    const joined = (tags: string[]) => values(tags).join(' ');
    const first = (tags: string[]) => values(tags)[0] ?? '';

    const doiField = fields.find((field) =>
      (field.tag === 'LID' || field.tag === 'AID') && /\[doi\]/i.test(field.value),
    );
    const doi = doiField ? doiField.value.replace(/\s*\[doi\]\s*$/i, '').trim() : first(['DO']);

    const authors = values(['AU', 'FAU']);
    const keywords = values(['OT', 'KW']).flatMap((value) => splitKeywords(value));
    const title = joined(['TI', 'BTI']);

    articles.push(
      createArticle({
        title,
        abstract: joined(['AB']),
        authors,
        year: extractYearFromText(first(['DP', 'DCOM', 'DEP'])),
        doi,
        journal: first(['JT', 'TA']),
        keywords,
        rawRecord: block,
      }),
    );
  }

  return articles;
}
