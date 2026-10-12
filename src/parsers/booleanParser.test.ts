import { describe, it, expect } from 'vitest';
import {
  parseBooleanQuery,
  evaluateAst,
  normalizeSearchText,
} from './booleanParser';

describe('Boolean Parser (Shunting-Yard)', () => {
  it('parses single term "A"', () => {
    const res = parseBooleanQuery('A');
    expect(res.isValid).toBe(true);
    expect(res.ast).toEqual({ type: 'TERM', value: 'A' });

    expect(evaluateAst(res.ast!, normalizeSearchText('A is here'))).toBe(true);
    expect(evaluateAst(res.ast!, normalizeSearchText('B only'))).toBe(false);
  });

  it('parses "A AND B"', () => {
    const res = parseBooleanQuery('A AND B');
    expect(res.isValid).toBe(true);
    expect(res.ast).toEqual({
      type: 'AND',
      left: { type: 'TERM', value: 'A' },
      right: { type: 'TERM', value: 'B' },
    });

    expect(evaluateAst(res.ast!, normalizeSearchText('A and B present'))).toBe(true);
    expect(evaluateAst(res.ast!, normalizeSearchText('Only A present'))).toBe(false);
    expect(evaluateAst(res.ast!, normalizeSearchText('Only B present'))).toBe(false);
  });

  it('parses "A OR B"', () => {
    const res = parseBooleanQuery('A OR B');
    expect(res.isValid).toBe(true);
    expect(res.ast).toEqual({
      type: 'OR',
      left: { type: 'TERM', value: 'A' },
      right: { type: 'TERM', value: 'B' },
    });

    expect(evaluateAst(res.ast!, normalizeSearchText('A present'))).toBe(true);
    expect(evaluateAst(res.ast!, normalizeSearchText('B present'))).toBe(true);
    expect(evaluateAst(res.ast!, normalizeSearchText('Neither present'))).toBe(false);
  });

  it('parses "NOT A"', () => {
    const res = parseBooleanQuery('NOT A');
    expect(res.isValid).toBe(true);
    expect(res.ast).toEqual({
      type: 'NOT',
      child: { type: 'TERM', value: 'A' },
    });

    expect(evaluateAst(res.ast!, normalizeSearchText('Has A'))).toBe(false);
    expect(evaluateAst(res.ast!, normalizeSearchText('Only B'))).toBe(true);
  });

  it('parses "A AND NOT B"', () => {
    const res = parseBooleanQuery('A AND NOT B');
    expect(res.isValid).toBe(true);
    expect(res.ast).toEqual({
      type: 'AND',
      left: { type: 'TERM', value: 'A' },
      right: {
        type: 'NOT',
        child: { type: 'TERM', value: 'B' },
      },
    });

    expect(evaluateAst(res.ast!, normalizeSearchText('Has A'))).toBe(true);
    expect(evaluateAst(res.ast!, normalizeSearchText('Has A and B'))).toBe(false);
  });

  it('parses "(A OR B) AND C"', () => {
    const res = parseBooleanQuery('(A OR B) AND C');
    expect(res.isValid).toBe(true);
    expect(res.ast).toEqual({
      type: 'AND',
      left: {
        type: 'OR',
        left: { type: 'TERM', value: 'A' },
        right: { type: 'TERM', value: 'B' },
      },
      right: { type: 'TERM', value: 'C' },
    });

    expect(evaluateAst(res.ast!, normalizeSearchText('Has A and C'))).toBe(true);
    expect(evaluateAst(res.ast!, normalizeSearchText('Has B and C'))).toBe(true);
    expect(evaluateAst(res.ast!, normalizeSearchText('Has A and B'))).toBe(false);
  });

  it('parses exact phrase \'"digital phenotyping" AND relapse\'', () => {
    const res = parseBooleanQuery('"digital phenotyping" AND relapse');
    expect(res.isValid).toBe(true);
    expect(res.ast).toEqual({
      type: 'AND',
      left: { type: 'TERM', value: 'digital phenotyping' },
      right: { type: 'TERM', value: 'relapse' },
    });

    expect(
      evaluateAst(
        res.ast!,
        normalizeSearchText('digital phenotyping in psychiatry predicts relapse'),
      ),
    ).toBe(true);
    expect(
      evaluateAst(
        res.ast!,
        normalizeSearchText('digital and phenotyping separated relapse'),
      ),
    ).toBe(false);
  });

  it('returns error on malformed expression "A AND"', () => {
    const res = parseBooleanQuery('A AND');
    expect(res.isValid).toBe(false);
    expect(res.error).toBeTruthy();
  });

  it('returns error on malformed expression "A OR"', () => {
    const res = parseBooleanQuery('A OR');
    expect(res.isValid).toBe(false);
    expect(res.error).toBeTruthy();
  });

  it('returns error on unmatched opening parenthesis "(A OR B"', () => {
    const res = parseBooleanQuery('(A OR B');
    expect(res.isValid).toBe(false);
    expect(res.error).toBeTruthy();
  });

  it('returns error on unmatched closing parenthesis "A OR B)"', () => {
    const res = parseBooleanQuery('A OR B)');
    expect(res.isValid).toBe(false);
    expect(res.error).toBeTruthy();
  });

  it('returns error on unclosed quotes \'"digital phenotyping\'', () => {
    const res = parseBooleanQuery('"digital phenotyping');
    expect(res.isValid).toBe(false);
    expect(res.error).toBeTruthy();
  });

  it('evaluates case and accent insensitivity correctly', () => {
    const res = parseBooleanQuery('esquizofrenia AND prevenção');
    expect(res.isValid).toBe(true);

    const text = normalizeSearchText(
      'Estudo sobre ESQUIZOFRENIA e prevencao de recaídas',
    );
    expect(evaluateAst(res.ast!, text)).toBe(true);
  });
});
