import { describe, it, expect } from 'vitest';
import { extractParticipantCount } from './participantsExtractor';

describe('extractParticipantCount', () => {
  it('extracts from "n = 120"', () => {
    expect(extractParticipantCount('A cohort of n = 120 was followed for six months.')).toBe(120);
  });

  it('extracts from "N=85" (no spaces, uppercase N)', () => {
    expect(extractParticipantCount('We enrolled N=85 patients.')).toBe(85);
  });

  it('extracts from "participants: 200"', () => {
    expect(extractParticipantCount('Sample size. Participants: 200. Methods followed.')).toBe(200);
  });

  it('extracts from "200 participants"', () => {
    expect(extractParticipantCount('The study included 200 participants from three sites.')).toBe(200);
  });

  it('extracts from "150 patients"', () => {
    expect(extractParticipantCount('A total of 150 patients were recruited.')).toBe(150);
  });

  it('returns null when no pattern matches', () => {
    expect(extractParticipantCount('This systematic review examined the existing literature.')).toBeNull();
  });

  it('returns null for an empty string', () => {
    expect(extractParticipantCount('')).toBeNull();
  });

  it('does not match a bare percentage as N', () => {
    expect(extractParticipantCount('Approximately 50% of participants reported improvement.')).toBeNull();
  });

  it('does not match a year as N', () => {
    expect(extractParticipantCount('The study was conducted in 2024 across five hospitals.')).toBeNull();
  });

  it('returns the first match when multiple candidate numbers are present', () => {
    expect(
      extractParticipantCount('Study 1 had n = 120 participants. Study 2 had n = 85 participants.'),
    ).toBe(120);
  });
});
