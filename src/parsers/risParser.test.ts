import { describe, it, expect } from 'vitest';
import { parseRisString, decodeBuffer } from './risParser';

describe('RIS Parser', () => {
  it('parses a minimal record (TI + ER only)', () => {
    const ris = `TY  - JOUR
TI  - A simple title
ER  - `;

    const articles = parseRisString(ris);
    expect(articles).toHaveLength(1);
    expect(articles[0].title).toBe('A simple title');
    expect(articles[0].abstract).toBe('');
    expect(articles[0].authors).toEqual([]);
    expect(articles[0].year).toBeNull();
    expect(articles[0].doi).toBe('');
    expect(articles[0].journal).toBe('');
    expect(articles[0].keywords).toEqual([]);
    expect(articles[0].id).toBeTruthy();
  });

  it('parses multi-line abstract (continuation lines)', () => {
    const ris = `TY  - JOUR
TI  - Test Article
AB  - This is the first line of the abstract.
This is a continuation line that belongs to AB.
And another continuation line.
AB  - This is a second AB field.
ER  - `;

    const articles = parseRisString(ris);
    expect(articles).toHaveLength(1);
    expect(articles[0].abstract).toContain('first line of the abstract');
    expect(articles[0].abstract).toContain('continuation line');
    expect(articles[0].abstract).toContain('another continuation');
    expect(articles[0].abstract).toContain('second AB field');
  });

  it('parses multiple authors from repeated AU tags', () => {
    const ris = `TY  - JOUR
TI  - Multi Author Paper
AU  - Smith, John
AU  - Doe, Jane
AU  - Johnson, Bob
ER  - `;

    const articles = parseRisString(ris);
    expect(articles).toHaveLength(1);
    expect(articles[0].authors).toEqual(['Smith, John', 'Doe, Jane', 'Johnson, Bob']);
  });

  it('parses multiple authors from A1/A2/A3 tags', () => {
    const ris = `TY  - JOUR
TI  - Different Author Tags
A1  - Alpha, First
A2  - Beta, Second
A3  - Gamma, Third
ER  - `;

    const articles = parseRisString(ris);
    expect(articles).toHaveLength(1);
    expect(articles[0].authors).toEqual(['Alpha, First', 'Beta, Second', 'Gamma, Third']);
  });

  it('deduplicates authors across AU and A1', () => {
    const ris = `TY  - JOUR
TI  - Duplicate Authors
AU  - Smith, John
A1  - Smith, John
AU  - Doe, Jane
ER  - `;

    const articles = parseRisString(ris);
    expect(articles[0].authors).toEqual(['Smith, John', 'Doe, Jane']);
  });

  it('parses repeated KW tags', () => {
    const ris = `TY  - JOUR
TI  - Keywords Test
KW  - machine learning
KW  - deep learning
KW  - neural networks
ER  - `;

    const articles = parseRisString(ris);
    expect(articles[0].keywords).toEqual(['machine learning', 'deep learning', 'neural networks']);
  });

  it('parses single KW separated by semicolon', () => {
    const ris = `TY  - JOUR
TI  - Keywords Semicolon
KW  - machine learning; deep learning; neural networks
ER  - `;

    const articles = parseRisString(ris);
    expect(articles[0].keywords).toEqual(['machine learning', 'deep learning', 'neural networks']);
  });

  it('deduplicates keywords from KW and DE', () => {
    const ris = `TY  - JOUR
TI  - Keywords Dedupe
KW  - machine learning
DE  - machine learning
KW  - deep learning
ER  - `;

    const articles = parseRisString(ris);
    expect(articles[0].keywords).toEqual(['machine learning', 'deep learning']);
  });

  it('extracts year from format "2024/01/15"', () => {
    const ris = `TY  - JOUR
TI  - Year Format Test
PY  - 2024/01/15
ER  - `;

    const articles = parseRisString(ris);
    expect(articles[0].year).toBe(2024);
  });

  it('extracts year from Y1 when PY is missing', () => {
    const ris = `TY  - JOUR
TI  - Year Fallback
Y1  - 2022/03/
ER  - `;

    const articles = parseRisString(ris);
    expect(articles[0].year).toBe(2022);
  });

  it('extracts year from DA when PY and Y1 are missing', () => {
    const ris = `TY  - JOUR
TI  - Year DA
DA  - 2020/06/01
ER  - `;

    const articles = parseRisString(ris);
    expect(articles[0].year).toBe(2020);
  });

  it('returns null year when no year tags present', () => {
    const ris = `TY  - JOUR
TI  - No Year
ER  - `;

    const articles = parseRisString(ris);
    expect(articles[0].year).toBeNull();
  });

  it('extracts year from month-first free text "Jan 2024"', () => {
    const ris = `TY  - JOUR\nTI  - Month First\nPY  - Jan 2024\nER  - `;
    const articles = parseRisString(ris);
    expect(articles[0].year).toBe(2024);
  });

  it('extracts year from "15 Jan 2024" (day-month-year free text)', () => {
    const ris = `TY  - JOUR\nTI  - Day Month Year\nPY  - 15 Jan 2024\nER  - `;
    const articles = parseRisString(ris);
    expect(articles[0].year).toBe(2024);
  });

  it('still extracts year from "2024 Jan 15" (year-first free text)', () => {
    const ris = `TY  - JOUR\nTI  - Year Month Day\nPY  - 2024 Jan 15\nER  - `;
    const articles = parseRisString(ris);
    expect(articles[0].year).toBe(2024);
  });

  it('extracts DOI from DO tag', () => {
    const ris = `TY  - JOUR
TI  - DOI Test
DO  - 10.1234/test.2024.001
ER  - `;

    const articles = parseRisString(ris);
    expect(articles[0].doi).toBe('10.1234/test.2024.001');
  });

  it('extracts DOI from UR fallback when DO/DI are missing', () => {
    const ris = `TY  - JOUR
TI  - DOI Fallback
UR  - https://doi.org/10.5678/fallback.2024.002
ER  - `;

    const articles = parseRisString(ris);
    expect(articles[0].doi).toBe('10.5678/fallback.2024.002');
  });

  it('extracts journal from JO/T2/JF/JA priority', () => {
    const ris = `TY  - JOUR
TI  - Journal Priority
T2  - Secondary Title Journal
JF  - Journal Full
JA  - Journal Abbreviation
ER  - `;

    const articles = parseRisString(ris);
    // JO not present, so T2 should be used first
    expect(articles[0].journal).toBe('Secondary Title Journal');
  });

  it('prefers TI over T1 and CT for title', () => {
    const ris = `TY  - JOUR
TI  - Primary Title
T1  - Alternate Title
CT  - Caption Title
ER  - `;

    const articles = parseRisString(ris);
    expect(articles[0].title).toBe('Primary Title');
  });

  it('falls back to T1 when TI is missing', () => {
    const ris = `TY  - JOUR
T1  - Fallback Title
ER  - `;

    const articles = parseRisString(ris);
    expect(articles[0].title).toBe('Fallback Title');
  });

  it('returns empty array for empty file', () => {
    const articles = parseRisString('');
    expect(articles).toEqual([]);
  });

  it('returns empty array for file with no records', () => {
    const articles = parseRisString('Some random text\nwithout any RIS records\n');
    expect(articles).toEqual([]);
  });

  it('handles CRLF line endings', () => {
    const ris = 'TY  - JOUR\r\nTI  - CRLF Test\r\nAU  - Author, One\r\nER  - \r\n';

    const articles = parseRisString(ris);
    expect(articles).toHaveLength(1);
    expect(articles[0].title).toBe('CRLF Test');
    expect(articles[0].authors).toEqual(['Author, One']);
  });

  it('handles mixed CRLF and LF line endings', () => {
    const ris = 'TY  - JOUR\r\nTI  - Mixed Lines\nAU  - Author, Two\r\nER  - \n';

    const articles = parseRisString(ris);
    expect(articles).toHaveLength(1);
    expect(articles[0].title).toBe('Mixed Lines');
  });

  it('handles CR-only line endings', () => {
    const ris = 'TY  - JOUR\rTI  - CR Only\rER  - \r';

    const articles = parseRisString(ris);
    expect(articles).toHaveLength(1);
    expect(articles[0].title).toBe('CR Only');
  });

  it('parses multiple records', () => {
    const ris = `TY  - JOUR
TI  - First Article
PY  - 2020
ER  - 

TY  - JOUR
TI  - Second Article
PY  - 2021
ER  - 

TY  - JOUR
TI  - Third Article
PY  - 2022
ER  - `;

    const articles = parseRisString(ris);
    expect(articles).toHaveLength(3);
    expect(articles[0].title).toBe('First Article');
    expect(articles[1].title).toBe('Second Article');
    expect(articles[2].title).toBe('Third Article');
    expect(articles[0].year).toBe(2020);
    expect(articles[1].year).toBe(2021);
    expect(articles[2].year).toBe(2022);
  });

  it('preserves raw record', () => {
    const ris = `TY  - JOUR
TI  - Raw Test
ER  - `;

    const articles = parseRisString(ris);
    expect(articles[0].rawRecord).toContain('TY  - JOUR');
    expect(articles[0].rawRecord).toContain('TI  - Raw Test');
    expect(articles[0].rawRecord).toContain('ER  -');
  });

  it('generates unique IDs for each article', () => {
    const ris = `TY  - JOUR
TI  - First
ER  - 

TY  - JOUR
TI  - Second
ER  - `;

    const articles = parseRisString(ris);
    expect(articles[0].id).not.toBe(articles[1].id);
  });

  it('handles N2 as abstract fallback', () => {
    const ris = `TY  - JOUR
TI  - N2 Abstract
N2  - This is from N2 field
ER  - `;

    const articles = parseRisString(ris);
    expect(articles[0].abstract).toBe('This is from N2 field');
  });

  it('concatenates AB and N2 if both present', () => {
    const ris = `TY  - JOUR
TI  - Both Abstracts
AB  - From AB
N2  - From N2
ER  - `;

    const articles = parseRisString(ris);
    expect(articles[0].abstract).toContain('From AB');
    expect(articles[0].abstract).toContain('From N2');
  });

  it('splits keywords on forward slash', () => {
    const ris = `TY  - JOUR
TI  - Slash Keywords
KW  - alpha/beta/gamma
ER  - `;

    const articles = parseRisString(ris);
    expect(articles[0].keywords).toEqual(['alpha', 'beta', 'gamma']);
  });

  it('handles A4 author tag', () => {
    const ris = `TY  - JOUR
TI  - A4 Authors
A4  - Translator, One
ER  - `;

    const articles = parseRisString(ris);
    expect(articles[0].authors).toEqual(['Translator, One']);
  });

  it('handles DI as DOI fallback', () => {
    const ris = `TY  - JOUR
TI  - DI DOI
DI  - 10.9999/di.fallback
ER  - `;

    const articles = parseRisString(ris);
    expect(articles[0].doi).toBe('10.9999/di.fallback');
  });

  it('handles complex real-world record', () => {
    const ris = `TY  - JOUR
TI  - Digital phenotyping and machine learning approaches for early detection of relapse in schizophrenia: A systematic review
AU  - Smith, John A.
AU  - Jones, Maria B.
AU  - Williams, Robert C.
PY  - 2024/03/15
AB  - Background: Digital phenotyping has emerged as a promising approach for
continuous monitoring of psychiatric symptoms. This systematic review examines
the current evidence on using smartphone-based digital phenotyping and machine
learning algorithms for predicting relapse in schizophrenia.
Methods: We searched PubMed, PsycINFO, and Web of Science databases.
AB  - Results: Twenty-three studies met inclusion criteria. Machine learning
models achieved an average AUC of 0.82 for relapse prediction.
Conclusions: Digital phenotyping shows promising results.
JO  - Schizophrenia Research
DO  - 10.1016/j.schres.2024.03.001
KW  - digital phenotyping
KW  - machine learning
KW  - schizophrenia
KW  - relapse prediction
ER  - `;

    const articles = parseRisString(ris);
    expect(articles).toHaveLength(1);

    const a = articles[0];
    expect(a.title).toContain('Digital phenotyping');
    expect(a.authors).toHaveLength(3);
    expect(a.year).toBe(2024);
    expect(a.abstract).toContain('Background');
    expect(a.abstract).toContain('continuous monitoring');
    expect(a.abstract).toContain('We searched PubMed');
    expect(a.abstract).toContain('Twenty-three studies');
    expect(a.abstract).toContain('promising results');
    expect(a.journal).toBe('Schizophrenia Research');
    expect(a.doi).toBe('10.1016/j.schres.2024.03.001');
    expect(a.keywords).toEqual([
      'digital phenotyping',
      'machine learning',
      'schizophrenia',
      'relapse prediction',
    ]);
  });
});

describe('Abstract paragraph preservation (A2)', () => {
  it('preserves paragraph breaks across blank continuation lines in a structured abstract', () => {
    const ris = [
      'TY  - JOUR',
      'TI  - Structured Abstract Test',
      'AB  - Background: Relapse prediction in schizophrenia is an open problem.',
      '',
      'Methods: We reviewed studies using wearable sensors and smartphones.',
      'This line wraps the same paragraph as the one above.',
      '',
      'Results: Machine learning models achieved moderate accuracy.',
      '',
      'Conclusions: Passive sensing shows promise but needs validation.',
      'ER  - ',
    ].join('\n');

    const articles = parseRisString(ris);
    expect(articles).toHaveLength(1);
    const { abstract } = articles[0];

    const paragraphs = abstract.split('\n');
    expect(paragraphs).toHaveLength(4);
    expect(paragraphs[0]).toBe('Background: Relapse prediction in schizophrenia is an open problem.');
    expect(paragraphs[1]).toBe(
      'Methods: We reviewed studies using wearable sensors and smartphones. This line wraps the same paragraph as the one above.',
    );
    expect(paragraphs[2]).toBe('Results: Machine learning models achieved moderate accuracy.');
    expect(paragraphs[3]).toBe('Conclusions: Passive sensing shows promise but needs validation.');
    // No stray leading spaces at the start of a new paragraph.
    for (const p of paragraphs) {
      expect(p.startsWith(' ')).toBe(false);
    }
  });

  it('still joins plain (non-blank) continuation lines with a single space', () => {
    const ris = `TY  - JOUR\nTI  - Plain Continuation\nAB  - First part of the sentence\ncontinues here without a blank line.\nER  - `;
    const articles = parseRisString(ris);
    expect(articles[0].abstract).toBe('First part of the sentence continues here without a blank line.');
  });
});

describe('Tag separator variants (A1)', () => {
  it('parses the standard Rayyan 2-space format ("TI  - value")', () => {
    const ris = `TY  - JOUR\nTI  - Rayyan Format Title\nPY  - 2024\nER  - `;
    const articles = parseRisString(ris);
    expect(articles).toHaveLength(1);
    expect(articles[0].title).toBe('Rayyan Format Title');
    expect(articles[0].year).toBe(2024);
  });

  it('parses the Zotero/EndNote single-space format ("TI - value")', () => {
    const ris = `TY - JOUR\nTI - Zotero Format Title\nAU - Doe, Jane\nPY - 2023\nAB - A single-space abstract.\nER - `;
    const articles = parseRisString(ris);
    expect(articles).toHaveLength(1);
    expect(articles[0].title).toBe('Zotero Format Title');
    expect(articles[0].authors).toEqual(['Doe, Jane']);
    expect(articles[0].year).toBe(2023);
    expect(articles[0].abstract).toBe('A single-space abstract.');
  });

  it('parses a tab-separated format ("TI\\t-\\tvalue")', () => {
    const ris = `TY\t-\tJOUR\nTI\t-\tTab Format Title\nER\t-\t`;
    const articles = parseRisString(ris);
    expect(articles).toHaveLength(1);
    expect(articles[0].title).toBe('Tab Format Title');
  });

  it('does not misinterpret an inline dash in abstract prose as a tag ("AI-based")', () => {
    const ris = `TY  - JOUR\nTI  - Dash Safety Test\nAB  - This AI-based approach improves outcomes.\nER  - `;
    const articles = parseRisString(ris);
    expect(articles).toHaveLength(1);
    expect(articles[0].abstract).toBe('This AI-based approach improves outcomes.');
  });
});

describe('Encoding detection', () => {
  it('decodes UTF-8 with BOM', () => {
    const bom = new Uint8Array([0xef, 0xbb, 0xbf]);
    const text = new TextEncoder().encode('TY  - JOUR\nTI  - BOM Test\nER  - \n');
    const combined = new Uint8Array(bom.length + text.length);
    combined.set(bom);
    combined.set(text, bom.length);

    const decoded = decodeBuffer(combined.buffer);
    const articles = parseRisString(decoded);
    expect(articles).toHaveLength(1);
    expect(articles[0].title).toBe('BOM Test');
  });

  it('decodes plain UTF-8 without BOM', () => {
    const text = new TextEncoder().encode('TY  - JOUR\nTI  - No BOM\nER  - \n');
    const decoded = decodeBuffer(text.buffer);
    const articles = parseRisString(decoded);
    expect(articles).toHaveLength(1);
    expect(articles[0].title).toBe('No BOM');
  });

  it('decodes UTF-16 LE with BOM', () => {
    const content = 'TY  - JOUR\nTI  - UTF16LE\nER  - \n';
    // Manually encode to UTF-16 LE
    const utf16Bytes: number[] = [0xff, 0xfe]; // BOM
    for (const char of content) {
      const code = char.charCodeAt(0);
      utf16Bytes.push(code & 0xff);
      utf16Bytes.push((code >> 8) & 0xff);
    }
    const buffer = new Uint8Array(utf16Bytes).buffer;

    const decoded = decodeBuffer(buffer);
    const articles = parseRisString(decoded);
    expect(articles).toHaveLength(1);
    expect(articles[0].title).toBe('UTF16LE');
  });

  it('decodes UTF-16 BE with BOM', () => {
    const content = 'TY  - JOUR\nTI  - UTF16BE\nER  - \n';
    // Manually encode to UTF-16 BE
    const utf16Bytes: number[] = [0xfe, 0xff]; // BOM
    for (const char of content) {
      const code = char.charCodeAt(0);
      utf16Bytes.push((code >> 8) & 0xff);
      utf16Bytes.push(code & 0xff);
    }
    const buffer = new Uint8Array(utf16Bytes).buffer;

    const decoded = decodeBuffer(buffer);
    const articles = parseRisString(decoded);
    expect(articles).toHaveLength(1);
    expect(articles[0].title).toBe('UTF16BE');
  });
});

describe('Record boundaries and DOI cleanup', () => {
  it('parses a final record that has no closing ER tag', () => {
    const ris = `TY  - JOUR\nTI  - Complete record\nER  - \n\nTY  - JOUR\nTI  - Truncated record\nPY  - 2024`;
    const articles = parseRisString(ris);
    expect(articles).toHaveLength(2);
    expect(articles[0].title).toBe('Complete record');
    expect(articles[1].title).toBe('Truncated record');
    expect(articles[1].year).toBe(2024);
  });

  it('strips trailing punctuation from a DOI extracted from UR', () => {
    const ris = `TY  - JOUR\nTI  - DOI cleanup\nUR  - https://doi.org/10.1016/j.schres.2024.03.001).\nER  - `;
    const articles = parseRisString(ris);
    expect(articles[0].doi).toBe('10.1016/j.schres.2024.03.001');
  });
});
