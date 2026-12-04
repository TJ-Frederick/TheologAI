export interface HistoricalPassage {
  work: string;
  ref: string;
  role: string;
  groupRef: string;
  ordinal: number;
  sourceUri: string;
  text: string;
  characters: number;
}

export interface HistoricalCitation {
  work: string;
  ref: string;
  sourceUri: string;
  printed: string;
  passageUri: string;
  excerpt: string;
  compositionStart: number | null;
  compositionEnd: number | null;
}

