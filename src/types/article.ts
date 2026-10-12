/**
 * Represents a parsed scientific article from a RIS file.
 */
export interface Article {
  id: string;
  title: string;
  abstract: string;
  authors: string[];
  year: number | null;
  doi: string;
  journal: string;
  keywords: string[];
  rawRecord: string;
}
