type Candidate = {
  id?: string;
  mediaUrl?: string;
  eligible?: boolean;
  relevant?: boolean;
};

export function getGifRecommendationQueries(expression: string, safety: { eligible: boolean }): string[];

export function searchGifRecommendations<T extends Candidate>(
  queries: readonly string[],
  eligible: boolean,
  search: (query: string) => T[],
): {
  gifs: T[];
  status: "complete" | "insufficient_relevant_results" | "safety_blocked";
};
