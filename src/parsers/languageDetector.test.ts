import { describe, it, expect } from 'vitest';
import { detectArticleLanguage } from './languageDetector';
import type { Article } from '../types/article';

function makeArticle(overrides: Partial<Article> = {}): Article {
  return {
    id: 'a1',
    title: '',
    abstract: '',
    authors: [],
    year: null,
    doi: '',
    journal: '',
    keywords: [],
    rawRecord: '',
    ...overrides,
  };
}

describe('detectArticleLanguage', () => {
  it('detects English abstracts as "en"', () => {
    const article = makeArticle({
      title: 'Digital phenotyping and machine learning for relapse prediction',
      abstract:
        'Background: Digital phenotyping has emerged as a promising approach for continuous monitoring of psychiatric symptoms using smartphone sensors and machine learning algorithms to predict relapse in schizophrenia.',
    });
    expect(detectArticleLanguage(article)).toBe('en');
  });

  it('detects Portuguese abstracts as "pt"', () => {
    const article = makeArticle({
      title: 'Fenotipagem digital e aprendizado de maquina para predicao de recaida',
      abstract:
        'Introducao: A fenotipagem digital emergiu como uma abordagem promissora para o monitoramento continuo de sintomas psiquiatricos usando sensores de smartphones e algoritmos de aprendizado de maquina para prever recaida em esquizofrenia.',
    });
    expect(detectArticleLanguage(article)).toBe('pt');
  });

  it('classifies an empty/undetectable abstract as "other"', () => {
    expect(detectArticleLanguage(makeArticle({ title: '', abstract: '' }))).toBe('other');
  });

  it('classifies a non-English/Portuguese language as "other"', () => {
    const article = makeArticle({
      title: 'Phénotypage numérique et apprentissage automatique',
      abstract:
        "Contexte : Le phénotypage numérique est apparu comme une approche prometteuse pour la surveillance continue des symptômes psychiatriques à l'aide de capteurs de smartphone et d'algorithmes d'apprentissage automatique.",
    });
    expect(detectArticleLanguage(article)).toBe('other');
  });

  it('caches the result per article object (same reference, called twice)', () => {
    const article = makeArticle({
      title: 'Digital phenotyping study',
      abstract: 'This is a sufficiently long English abstract about digital phenotyping and relapse prediction.',
    });
    const first = detectArticleLanguage(article);
    const second = detectArticleLanguage(article);
    expect(first).toBe(second);
    expect(first).toBe('en');
  });
});
