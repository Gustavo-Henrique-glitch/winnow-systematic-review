import { describe, it, expect } from 'vitest';
import { detectImportFormat, parseImportString } from './importParser';

const RIS_SAMPLE = `TY  - JOUR
TI  - Ris Title
AU  - Smith, John
PY  - 2024
JO  - Ris Journal
DO  - 10.1000/ris
KW  - alpha; beta
AB  - Ris abstract.
ER  - 
`;

const BIBTEX_SAMPLE = `@article{smith2024,
  title = {BibTeX Title},
  author = {Smith, John and Doe, Jane},
  year = {2023},
  journal = {BibTeX Journal},
  doi = {10.1000/bib},
  keywords = {gamma, delta},
  abstract = {BibTeX abstract.}
}`;

const ENDNOTE_SAMPLE = `%0 Journal Article
%T EndNote Title
%A Smith, John
%A Doe, Jane
%D 2022
%J EndNote Journal
%R 10.1000/enw
%K epsilon
%X EndNote abstract.

`;

const MEDLINE_SAMPLE = `TI  - MEDLINE Title
AU  - Smith, John
DP  - 2021
JT  - MEDLINE Journal
LID - 10.1000/nbib [doi]
AB  - MEDLINE abstract.
OT  - zeta

`;

const CSV_SAMPLE = `"title","authors","year","journal","doi","abstract","keywords"
"CSV Title","Smith, John; Doe, Jane","2020","CSV Journal","10.1000/csv","CSV abstract.","eta; theta"
`;

describe('detectImportFormat', () => {
  it('uses explicit file extensions', () => {
    expect(detectImportFormat('', 'refs.ris')).toBe('ris');
    expect(detectImportFormat('', 'refs.bib')).toBe('bibtex');
    expect(detectImportFormat('', 'refs.enw')).toBe('endnote');
    expect(detectImportFormat('', 'refs.nbib')).toBe('medline');
    expect(detectImportFormat('', 'refs.csv')).toBe('csv');
  });

  it('sniffs content when the extension is missing or .txt', () => {
    expect(detectImportFormat(RIS_SAMPLE, 'export.txt')).toBe('ris');
    expect(detectImportFormat(BIBTEX_SAMPLE, 'export.txt')).toBe('bibtex');
    expect(detectImportFormat(ENDNOTE_SAMPLE, 'export.txt')).toBe('endnote');
    expect(detectImportFormat(MEDLINE_SAMPLE, 'export.txt')).toBe('medline');
    expect(detectImportFormat(CSV_SAMPLE, 'export.txt')).toBe('csv');
  });
});

describe('parseImportString', () => {
  it('parses RIS content', () => {
    const articles = parseImportString(RIS_SAMPLE, 'refs.ris');
    expect(articles).toHaveLength(1);
    expect(articles[0].title).toBe('Ris Title');
    expect(articles[0].authors).toEqual(['Smith, John']);
    expect(articles[0].keywords).toEqual(['alpha', 'beta']);
    expect(articles[0].doi).toBe('10.1000/ris');
  });

  it('parses BibTeX content, including nested braces in values', () => {
    const bibtex = `@article{nested,
  title = {A Study of {Deep} Learning},
  author = {Silva, Ana},
  date = {2024-05},
  journaltitle = {Journal of Tests}
}`;
    const articles = parseImportString(bibtex, 'refs.bib');
    expect(articles).toHaveLength(1);
    expect(articles[0].title).toBe('A Study of Deep Learning');
    expect(articles[0].authors).toEqual(['Silva, Ana']);
    expect(articles[0].year).toBe(2024);
    expect(articles[0].journal).toBe('Journal of Tests');
  });

  it('parses EndNote content with continuation lines', () => {
    const enw = `%0 Journal Article
%T A Very Long Title
that continues here
%A Smith, John
%D 2021
%J Journal
%X Abstract line one
continuation line two
`;
    const articles = parseImportString(enw, 'refs.enw');
    expect(articles).toHaveLength(1);
    expect(articles[0].title).toBe('A Very Long Title that continues here');
    expect(articles[0].authors).toEqual(['Smith, John']);
    expect(articles[0].abstract).toContain('continuation line two');
    expect(articles[0].year).toBe(2021);
  });

  it('parses MEDLINE content with continuation lines and multiple records', () => {
    const nbib = `${MEDLINE_SAMPLE}
TI  - Second Record
AU  - Doe, Jane
DP  - 2019 Nov
AB  - First abstract line.
      Second abstract line.
`;
    const articles = parseImportString(nbib, 'refs.nbib');
    expect(articles).toHaveLength(2);
    expect(articles[0].title).toBe('MEDLINE Title');
    expect(articles[0].doi).toBe('10.1000/nbib');
    expect(articles[0].keywords).toEqual(['zeta']);
    expect(articles[1].title).toBe('Second Record');
    expect(articles[1].year).toBe(2019);
    expect(articles[1].abstract).toBe('First abstract line. Second abstract line.');
  });

  it('parses CSV content and skips rows without a title', () => {
    const csv = `${CSV_SAMPLE}"","Nobody","2020","","","",""
`;
    const articles = parseImportString(csv, 'refs.csv');
    expect(articles).toHaveLength(1);
    expect(articles[0].title).toBe('CSV Title');
    expect(articles[0].authors).toEqual(['Smith, John', 'Doe, Jane']);
    expect(articles[0].year).toBe(2020);
    expect(articles[0].keywords).toEqual(['eta', 'theta']);
  });

  it('returns an empty list for unrecognized content instead of throwing', () => {
    expect(parseImportString('just some random text', 'notes.ris')).toEqual([]);
    expect(parseImportString('', 'empty.bib')).toEqual([]);
  });
});
