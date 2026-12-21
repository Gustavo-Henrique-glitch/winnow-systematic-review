import { parseRisString } from './risParser';
import { parseBibtexString } from './bibtexParser';
import { parseEndnoteString } from './endnoteParser';
import { parseMedlineString } from './medlineParser';
import { parseCsvString } from './csvParser';
import type { Article } from '../types/article';

export type ImportFormat = 'ris' | 'bibtex' | 'endnote' | 'medline' | 'csv';

const EXTENSION_FORMAT: Record<string, ImportFormat> = {
  ris: 'ris',
  bib: 'bibtex',
  enw: 'endnote',
  nbib: 'medline',
  medline: 'medline',
  csv: 'csv',
};

/**
 * Picks the parser for an import file. Explicit file extensions win;
 * otherwise the first lines of content are inspected. `.txt` files are
 * sniffed because RIS is often distributed as `.txt`.
 */
export function detectImportFormat(content: string, fileName = ''): ImportFormat {
  const extension = fileName.toLowerCase().split('.').pop() ?? '';
  if (extension && extension !== 'txt') {
    const byExtension = EXTENSION_FORMAT[extension];
    if (byExtension) return byExtension;
  }

  const sample = content.slice(0, 4000);
  if (/^\s*TY\s+-/m.test(sample)) return 'ris';
  if (/^\s*@\w+\s*[{(]/.test(sample)) return 'bibtex';
  if (/^\s*%0\s/m.test(sample)) return 'endnote';
  if (/^\s*(?:PMID|TI)\s*-\s/m.test(sample)) return 'medline';
  if (extension === 'csv' || /^[^\n]*,[^\n]*\n/.test(sample)) return 'csv';
  return 'ris';
}

/** Parses any supported import format from decoded text. */
export function parseImportString(content: string, fileName = ''): Article[] {
  switch (detectImportFormat(content, fileName)) {
    case 'bibtex':
      return parseBibtexString(content);
    case 'endnote':
      return parseEndnoteString(content);
    case 'medline':
      return parseMedlineString(content);
    case 'csv':
      return parseCsvString(content);
    case 'ris':
    default:
      return parseRisString(content);
  }
}
