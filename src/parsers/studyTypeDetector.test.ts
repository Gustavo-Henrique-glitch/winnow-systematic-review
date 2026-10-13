import { describe, it, expect } from 'vitest';
import { detectStudyTypes } from './studyTypeDetector';

function article(title: string, abstract: string) {
  return { title, abstract };
}

describe('detectStudyTypes', () => {
  it('detects a systematic review via "systematic review"', () => {
    const types = detectStudyTypes(
      article('A systematic review of digital phenotyping', 'We conducted a systematic review of the literature.'),
    );
    expect(types.has('systematic_review')).toBe(true);
    expect(types.has('primary_empirical')).toBe(false);
  });

  it('detects a systematic review via "PRISMA" and "meta-analysis"', () => {
    const types1 = detectStudyTypes(article('Title', 'This PRISMA-compliant review examined...'));
    expect(types1.has('systematic_review')).toBe(true);

    const types2 = detectStudyTypes(article('Title', 'A meta-analysis of 20 randomized trials.'));
    expect(types2.has('systematic_review')).toBe(true);
  });

  it('detects a scoping review', () => {
    const types = detectStudyTypes(article('Title', 'This scoping review maps the evidence.'));
    expect(types.has('systematic_review')).toBe(true);
  });

  it('detects a narrative review via "narrative review" or "overview"', () => {
    const types1 = detectStudyTypes(article('Title', 'This narrative review summarizes...'));
    expect(types1.has('narrative_review')).toBe(true);
    expect(types1.has('primary_empirical')).toBe(false);

    const types2 = detectStudyTypes(article('An overview of current approaches', 'Abstract text.'));
    expect(types2.has('narrative_review')).toBe(true);
  });

  it('detects a study protocol', () => {
    const types = detectStudyTypes(article('Study protocol for a trial', 'This is the protocol for...'));
    expect(types.has('study_protocol')).toBe(true);
  });

  it('detects a clinical trial via full phrase, acronym, or "clinical trial"', () => {
    const types1 = detectStudyTypes(article('Title', 'A randomized controlled trial of...'));
    expect(types1.has('clinical_trial')).toBe(true);

    const types2 = detectStudyTypes(article('An RCT of digital interventions', 'Abstract.'));
    expect(types2.has('clinical_trial')).toBe(true);

    const types3 = detectStudyTypes(article('Title', 'This clinical trial enrolled...'));
    expect(types3.has('clinical_trial')).toBe(true);
  });

  it('does not false-positive match "rct" inside an unrelated word', () => {
    const types = detectStudyTypes(
      article('Abstract reasoning in schizophrenia', 'This abstract describes a construct validated instrument.'),
    );
    expect(types.has('clinical_trial')).toBe(false);
  });

  it('marks primary_empirical for a study with no review keywords', () => {
    const types = detectStudyTypes(
      article('Smartphone sensors predict relapse', 'We followed 120 patients for six months.'),
    );
    expect(types.has('primary_empirical')).toBe(true);
    expect(types.has('systematic_review')).toBe(false);
    expect(types.has('narrative_review')).toBe(false);
  });

  it('can match multiple categories at once (protocol for an RCT)', () => {
    const types = detectStudyTypes(
      article('Protocol for a randomized controlled trial', 'This study protocol describes an RCT design.'),
    );
    expect(types.has('study_protocol')).toBe(true);
    expect(types.has('clinical_trial')).toBe(true);
    expect(types.has('primary_empirical')).toBe(true); // not a review, so still counts as empirical
  });

  it('is case- and accent-insensitive', () => {
    const types = detectStudyTypes(article('Título', 'Realizamos uma SYSTEMATIC REVIEW completa.'));
    expect(types.has('systematic_review')).toBe(true);
  });
});
