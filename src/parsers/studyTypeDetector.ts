import type { Article } from '../types/article';
import { normalizeSearchText } from './booleanParser';

/**
 * Heuristic study-type classification based on title+abstract keywords.
 * Not mutually exclusive — e.g. "protocol for a randomized controlled
 * trial" matches both 'study_protocol' and 'clinical_trial'.
 * 'primary_empirical' is the complement of "is some kind of review":
 * it's set whenever neither review category matched, not from its own
 * keyword list.
 */
export type StudyType =
  | 'systematic_review'
  | 'narrative_review'
  | 'primary_empirical'
  | 'study_protocol'
  | 'clinical_trial';

export const STUDY_TYPE_LABELS: Record<StudyType, string> = {
  systematic_review: 'Revisão sistemática',
  narrative_review: 'Revisão narrativa',
  primary_empirical: 'Estudo empírico primário',
  study_protocol: 'Protocolo de estudo',
  clinical_trial: 'Ensaio clínico',
};

const SYSTEMATIC_REVIEW_TERMS = ['systematic review', 'prisma', 'meta-analysis', 'meta analysis', 'scoping review'];
const NARRATIVE_REVIEW_TERMS = ['narrative review', 'overview'];
const STUDY_PROTOCOL_TERMS = ['study protocol', 'protocol for'];
const CLINICAL_TRIAL_TERMS = ['randomized controlled trial', 'rct', 'clinical trial'];

/** Escapes regex metacharacters so a term list can be matched literally. */
function escapeRegExp(term: string): string {
  return term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * Builds a single regex matching any of `terms` with word boundaries,
 * so short acronyms (e.g. "rct") don't match as a substring of an
 * unrelated longer word. Terms are matched against already-normalized
 * (lowercased, diacritics stripped) text, so no 'i' flag is needed.
 */
function buildTermMatcher(terms: string[]): RegExp {
  return new RegExp(`\\b(?:${terms.map(escapeRegExp).join('|')})\\b`);
}

const systematicReviewMatcher = buildTermMatcher(SYSTEMATIC_REVIEW_TERMS);
const narrativeReviewMatcher = buildTermMatcher(NARRATIVE_REVIEW_TERMS);
const studyProtocolMatcher = buildTermMatcher(STUDY_PROTOCOL_TERMS);
const clinicalTrialMatcher = buildTermMatcher(CLINICAL_TRIAL_TERMS);

/**
 * Detects which heuristic study-type categories apply to an article,
 * based on its title and abstract text.
 */
export function detectStudyTypes(article: Pick<Article, 'title' | 'abstract'>): Set<StudyType> {
  const normalized = normalizeSearchText(`${article.title} ${article.abstract}`);
  const types = new Set<StudyType>();

  const isSystematicReview = systematicReviewMatcher.test(normalized);
  const isNarrativeReview = narrativeReviewMatcher.test(normalized);

  if (isSystematicReview) types.add('systematic_review');
  if (isNarrativeReview) types.add('narrative_review');
  if (studyProtocolMatcher.test(normalized)) types.add('study_protocol');
  if (clinicalTrialMatcher.test(normalized)) types.add('clinical_trial');
  if (!isSystematicReview && !isNarrativeReview) types.add('primary_empirical');

  return types;
}
