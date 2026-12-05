import { useMemo } from "react";
import { useLocalSearchParams } from "expo-router";

/**
 * Strictly extracts ONLY the `highlightEventId` navigation query parameter for
 * G.5d.1 event-specific new-growth highlighting. Never parses stage or growth
 * overrides from URL parameters.
 */
export function useGardenHighlightEventId(): string | null {
  const params = useLocalSearchParams<{ highlightEventId?: string | string[] }>();
  return useMemo(() => {
    const raw = Array.isArray(params.highlightEventId)
      ? params.highlightEventId[0]
      : params.highlightEventId;
    return typeof raw === "string" && raw.trim().length > 0 ? raw.trim() : null;
  }, [params.highlightEventId]);
}
