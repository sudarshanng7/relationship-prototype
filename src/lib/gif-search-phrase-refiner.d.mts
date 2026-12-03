export interface GifSearchSuggestion {
  kind: "direct" | "behavioral" | "abstraction" | "related";
  query: string;
  ranking: number;
  evidence: { origin: string; relation: string | null; wordCount: number };
}

export interface GifSearchPlan {
  protected: boolean;
  originalExpression?: string;
  suggestions: GifSearchSuggestion[];
  selectedSuggestion: GifSearchSuggestion | null;
  evidence: {
    sensitivity: string;
    outcomeType: string;
    frameId?: string;
    frameName?: string;
    inputConcepts?: Array<{ surface: string; role: string; type: string }>;
    inputAttributes?: string[];
    pgAssociationsAvailable?: Array<{ mention: string; relation: string; concept: string; evidence?: string }>;
  };
}

export function refineGifSearchPhrases(input: string): GifSearchPlan;
