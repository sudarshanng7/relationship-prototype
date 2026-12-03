export type GifProviderMode = "mock" | "klipy";

export interface KlipyGifItem {
  id: string;
  slug: string;
  title: string;
  mediaUrl: string;
  previewUrl: string;
  pageUrl: string;
  source: "klipy";
}

export interface KlipySearchResult {
  items: KlipyGifItem[];
  error: string | null;
  rateLimited: boolean;
  hasNext?: boolean;
}

const KLIPY_BASE = "https://api.klipy.com/api/v1";
const REQUEST_TIMEOUT_MS = 10000;

function isDevEnvironment(): boolean {
  return typeof __DEV__ !== "undefined" ? __DEV__ : process.env.NODE_ENV !== "production";
}

export function getKlipyApiKey(): string {
  if (!isDevEnvironment()) return "";
  return (process.env.EXPO_PUBLIC_KLIPY_API_KEY || "").trim();
}

export function getGifProviderMode(): GifProviderMode {
  if (!isDevEnvironment()) return "mock";
  const configured = (process.env.EXPO_PUBLIC_GIF_PROVIDER || "").trim().toLowerCase();
  if (configured === "mock") return "mock";
  if (configured === "klipy" && getKlipyApiKey().length > 0) return "klipy";
  return getKlipyApiKey().length > 0 ? "klipy" : "mock";
}

/**
 * Generates a stable pseudonymous customer_id without exposing emails or names.
 */
export function buildPseudonymousCustomerId(rawId?: string | null): string {
  const seed = (rawId || "local-device").trim();
  let hash = 2166136261;
  for (let i = 0; i < seed.length; i++) {
    hash ^= seed.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return `pg_${(hash >>> 0).toString(16)}`;
}

function extractKlipyMediaUrl(item: any): { mediaUrl: string; previewUrl: string } {
  const file = item?.file || {};
  const hdGif = file?.hd?.gif?.url || file?.hd?.webp?.url || "";
  const mdGif = file?.md?.gif?.url || file?.md?.webp?.url || "";
  const smGif = file?.sm?.gif?.url || file?.sm?.webp?.url || "";
  const direct = typeof item?.media_url === "string" ? item.media_url : "";
  const mediaUrl = mdGif || hdGif || smGif || direct;
  const previewUrl = smGif || mdGif || hdGif || direct;
  return { mediaUrl, previewUrl };
}

function parseKlipyRows(data: any, limit: number): KlipyGifItem[] {
  const rows = data?.data?.data || data?.data || [];
  if (!Array.isArray(rows)) return [];
  return rows
    .slice(0, limit)
    .map((item: any): KlipyGifItem | null => {
      const { mediaUrl, previewUrl } = extractKlipyMediaUrl(item);
      if (!mediaUrl) return null;
      const slug = String(item?.slug || item?.id || "");
      return {
        id: slug || mediaUrl,
        slug,
        title: String(item?.title || item?.slug || "GIF").slice(0, 120),
        mediaUrl,
        previewUrl: previewUrl || mediaUrl,
        pageUrl: typeof item?.url === "string" && item.url.startsWith("https://") ? item.url : "",
        source: "klipy",
      };
    })
    .filter((x): x is KlipyGifItem => x !== null);
}

export async function searchKlipyGifs(
  query: string,
  options: {
    page?: number;
    perPage?: number;
    customerId?: string;
    signal?: AbortSignal;
    apiKeyOverride?: string;
    fetchImpl?: typeof fetch;
  } = {},
): Promise<KlipySearchResult> {
  const apiKey = (options.apiKeyOverride ?? getKlipyApiKey()).trim();
  const cleanQuery = query.trim();
  if (!apiKey) {
    return { items: [], error: "KLIPY API key is not configured.", rateLimited: false };
  }
  if (!cleanQuery) {
    return { items: [], error: null, rateLimited: false };
  }

  const page = Math.max(1, options.page ?? 1);
  const perPage = Math.min(20, Math.max(1, options.perPage ?? 5));
  const endpoint = new URL(`${KLIPY_BASE}/${encodeURIComponent(apiKey)}/gifs/search`);
  endpoint.searchParams.set("q", cleanQuery);
  endpoint.searchParams.set("page", String(page));
  endpoint.searchParams.set("per_page", String(perPage));
  endpoint.searchParams.set("content_filter", "high");
  endpoint.searchParams.set("format_filter", "gif,webp");
  if (options.customerId) {
    endpoint.searchParams.set("customer_id", options.customerId);
  }

  const fetchFn = options.fetchImpl ?? fetch;
  const timeoutSignal = AbortSignal.timeout(REQUEST_TIMEOUT_MS);
  const signal = options.signal
    ? AbortSignal.any([options.signal, timeoutSignal])
    : timeoutSignal;

  try {
    const response = await fetchFn(endpoint.toString(), {
      method: "GET",
      headers: { accept: "application/json" },
      signal,
    });
    if (response.status === 429) {
      return {
        items: [],
        error: "GIF search is temporarily rate-limited. Please try again in a moment or continue without a GIF.",
        rateLimited: true,
      };
    }
    if (!response.ok) {
      return {
        items: [],
        error: `Could not load GIFs from KLIPY (HTTP ${response.status}). You can continue without a GIF.`,
        rateLimited: false,
      };
    }
    const data = await response.json();
    const items = parseKlipyRows(data, perPage);
    const hasNext = Boolean(data?.data?.has_next) || items.length >= perPage;
    return { items, error: null, rateLimited: false, hasNext };
  } catch (err: any) {
    if (err?.name === "AbortError") {
      return { items: [], error: null, rateLimited: false };
    }
    return {
      items: [],
      error: "Could not reach KLIPY right now. You can retry or continue without a GIF.",
      rateLimited: false,
    };
  }
}

export async function fetchKlipyTrendingGifs(
  options: {
    page?: number;
    perPage?: number;
    customerId?: string;
    signal?: AbortSignal;
    apiKeyOverride?: string;
    fetchImpl?: typeof fetch;
  } = {},
): Promise<KlipySearchResult> {
  const apiKey = (options.apiKeyOverride ?? getKlipyApiKey()).trim();
  if (!apiKey) {
    return { items: [], error: "KLIPY API key is not configured.", rateLimited: false };
  }
  const page = Math.max(1, options.page ?? 1);
  const perPage = Math.min(20, Math.max(1, options.perPage ?? 5));
  const endpoint = new URL(`${KLIPY_BASE}/${encodeURIComponent(apiKey)}/gifs/trending`);
  endpoint.searchParams.set("page", String(page));
  endpoint.searchParams.set("per_page", String(perPage));
  endpoint.searchParams.set("content_filter", "high");
  endpoint.searchParams.set("format_filter", "gif,webp");
  if (options.customerId) {
    endpoint.searchParams.set("customer_id", options.customerId);
  }

  const fetchFn = options.fetchImpl ?? fetch;
  const timeoutSignal = AbortSignal.timeout(REQUEST_TIMEOUT_MS);
  const signal = options.signal
    ? AbortSignal.any([options.signal, timeoutSignal])
    : timeoutSignal;

  try {
    const response = await fetchFn(endpoint.toString(), {
      method: "GET",
      headers: { accept: "application/json" },
      signal,
    });
    if (response.status === 429) {
      return {
        items: [],
        error: "GIF browsing is temporarily rate-limited. Please try again in a moment.",
        rateLimited: true,
      };
    }
    if (!response.ok) {
      return {
        items: [],
        error: `Could not load general GIFs from KLIPY (HTTP ${response.status}).`,
        rateLimited: false,
      };
    }
    const data = await response.json();
    const items = parseKlipyRows(data, perPage);
    const hasNext = Boolean(data?.data?.has_next) || items.length >= perPage;
    return { items, error: null, rateLimited: false, hasNext };
  } catch (err: any) {
    if (err?.name === "AbortError") {
      return { items: [], error: null, rateLimited: false };
    }
    return {
      items: [],
      error: "Could not reach KLIPY right now. You can retry or continue without a GIF.",
      rateLimited: false,
    };
  }
}

export async function reportKlipyShare(
  slug: string,
  options: {
    query?: string;
    customerId?: string;
    apiKeyOverride?: string;
    fetchImpl?: typeof fetch;
  } = {},
): Promise<boolean> {
  const apiKey = (options.apiKeyOverride ?? getKlipyApiKey()).trim();
  const cleanSlug = slug.trim();
  if (!apiKey || !cleanSlug) return false;

  const endpoint = `${KLIPY_BASE}/${encodeURIComponent(apiKey)}/gifs/share/${encodeURIComponent(cleanSlug)}`;
  const fetchFn = options.fetchImpl ?? fetch;
  try {
    const response = await fetchFn(endpoint, {
      method: "POST",
      headers: { "content-type": "application/json", accept: "application/json" },
      body: JSON.stringify({
        customer_id: options.customerId || buildPseudonymousCustomerId(),
        q: options.query || undefined,
      }),
      signal: AbortSignal.timeout(5000),
    });
    return response.ok;
  } catch {
    return false;
  }
}
