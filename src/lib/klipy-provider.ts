import { supabase } from "@/lib/supabase";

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

const REQUEST_TIMEOUT_MS = 10000;

/**
 * Live KLIPY retrieval via the authenticated Supabase Edge Function is the
 * default in both development and production. Mock mode is strictly opt-in
 * for isolated testing via EXPO_PUBLIC_GIF_PROVIDER=mock.
 */
export function getGifProviderMode(): GifProviderMode {
  const configured = (process.env.EXPO_PUBLIC_GIF_PROVIDER || "")
    .trim()
    .toLowerCase();
  if (configured === "mock") return "mock";
  return "klipy";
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

function getKlipyProxyUrl(): string {
  const baseUrl = (process.env.EXPO_PUBLIC_SUPABASE_URL || "")
    .trim()
    .replace(/\/+$/, "");
  if (!baseUrl) return "";
  return `${baseUrl}/functions/v1/klipy-gif-proxy`;
}

async function getAccessToken(override?: string): Promise<string> {
  if (override !== undefined) return override.trim();
  try {
    const { data } = await supabase.auth.getSession();
    return (data.session?.access_token || "").trim();
  } catch {
    return "";
  }
}

function sanitizeItems(rawItems: unknown, limit: number): KlipyGifItem[] {
  if (!Array.isArray(rawItems)) return [];
  return rawItems
    .slice(0, limit)
    .map((item: any): KlipyGifItem | null => {
      const mediaUrl =
        typeof item?.mediaUrl === "string" && item.mediaUrl.startsWith("https://")
          ? item.mediaUrl
          : "";
      if (!mediaUrl) return null;
      const previewUrl =
        typeof item?.previewUrl === "string" &&
        item.previewUrl.startsWith("https://")
          ? item.previewUrl
          : mediaUrl;
      const slug = String(item?.slug || item?.id || "");
      return {
        id: String(item?.id || slug || mediaUrl),
        slug,
        title: String(item?.title || slug || "GIF").slice(0, 120),
        mediaUrl,
        previewUrl,
        pageUrl:
          typeof item?.pageUrl === "string" && item.pageUrl.startsWith("https://")
            ? item.pageUrl
            : "",
        source: "klipy",
      };
    })
    .filter((x): x is KlipyGifItem => x !== null);
}

async function invokeKlipyProxy(
  body: Record<string, unknown>,
  options: {
    limit: number;
    signal?: AbortSignal;
    accessTokenOverride?: string;
    proxyUrlOverride?: string;
    fetchImpl?: typeof fetch;
  },
): Promise<KlipySearchResult> {
  const proxyUrl = (options.proxyUrlOverride ?? getKlipyProxyUrl()).trim();
  if (!proxyUrl) {
    return {
      items: [],
      error: "GIF service endpoint is not configured. You can continue without a GIF.",
      rateLimited: false,
    };
  }

  const accessToken = await getAccessToken(options.accessTokenOverride);
  if (!accessToken) {
    return {
      items: [],
      error: "Please sign in to load GIFs. You can continue without a GIF.",
      rateLimited: false,
    };
  }

  const fetchFn = options.fetchImpl ?? fetch;
  const timeoutSignal = AbortSignal.timeout(REQUEST_TIMEOUT_MS);
  const signal = options.signal
    ? AbortSignal.any([options.signal, timeoutSignal])
    : timeoutSignal;

  const headers: Record<string, string> = {
    "content-type": "application/json",
    accept: "application/json",
    authorization: `Bearer ${accessToken}`,
  };
  const anonKey = (process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY || "").trim();
  if (anonKey) {
    headers.apikey = anonKey;
  }

  try {
    const response = await fetchFn(proxyUrl, {
      method: "POST",
      headers,
      body: JSON.stringify(body),
      signal,
    });

    let data: any = null;
    try {
      data = await response.json();
    } catch {
      data = null;
    }

    const serverError =
      typeof data?.error === "string" && data.error.trim().length > 0
        ? data.error.trim()
        : null;

    if (response.status === 401) {
      return {
        items: [],
        error: "Please sign in to load GIFs. You can continue without a GIF.",
        rateLimited: false,
      };
    }

    if (response.status === 429) {
      return {
        items: [],
        error:
          serverError ??
          "GIF search is temporarily rate-limited. Please try again in a moment or continue without a GIF.",
        rateLimited: true,
      };
    }

    if (response.status === 503) {
      return {
        items: [],
        error:
          serverError ??
          "GIF provider is not configured on the server. You can continue without a GIF.",
        rateLimited: false,
      };
    }

    if (!response.ok) {
      return {
        items: [],
        error:
          serverError ??
          `Could not load GIFs right now (HTTP ${response.status}). You can continue without a GIF.`,
        rateLimited: false,
      };
    }

    const items = sanitizeItems(data?.items, options.limit);
    const hasNext = Boolean(data?.hasNext);
    return { items, error: null, rateLimited: false, hasNext };
  } catch (err: any) {
    if (err?.name === "AbortError" && options.signal?.aborted) {
      return { items: [], error: null, rateLimited: false };
    }
    if (err?.name === "TimeoutError" || err?.name === "AbortError") {
      return {
        items: [],
        error: "GIF search timed out. You can retry or continue without a GIF.",
        rateLimited: false,
      };
    }
    return {
      items: [],
      error: "Could not reach GIF service right now. You can retry or continue without a GIF.",
      rateLimited: false,
    };
  }
}

export async function searchKlipyGifs(
  query: string,
  options: {
    page?: number;
    perPage?: number;
    isManual?: boolean;
    customerId?: string;
    signal?: AbortSignal;
    accessTokenOverride?: string;
    proxyUrlOverride?: string;
    fetchImpl?: typeof fetch;
  } = {},
): Promise<KlipySearchResult> {
  const cleanQuery = query.trim();
  if (!cleanQuery) {
    return { items: [], error: null, rateLimited: false };
  }

  const page = Math.max(1, options.page ?? 1);
  const maxPerPage = options.isManual ? 12 : 5;
  const perPage = Math.min(maxPerPage, Math.max(1, options.perPage ?? 5));

  return invokeKlipyProxy(
    {
      action: "search",
      q: cleanQuery,
      page,
      perPage,
      isManual: Boolean(options.isManual),
    },
    {
      limit: perPage,
      signal: options.signal,
      accessTokenOverride: options.accessTokenOverride,
      proxyUrlOverride: options.proxyUrlOverride,
      fetchImpl: options.fetchImpl,
    },
  );
}

export async function fetchKlipyTrendingGifs(
  options: {
    page?: number;
    perPage?: number;
    isManual?: boolean;
    customerId?: string;
    signal?: AbortSignal;
    accessTokenOverride?: string;
    proxyUrlOverride?: string;
    fetchImpl?: typeof fetch;
  } = {},
): Promise<KlipySearchResult> {
  const page = Math.max(1, options.page ?? 1);
  const maxPerPage = options.isManual ? 12 : 5;
  const perPage = Math.min(maxPerPage, Math.max(1, options.perPage ?? 5));

  return invokeKlipyProxy(
    {
      action: "trending",
      page,
      perPage,
      isManual: Boolean(options.isManual),
    },
    {
      limit: perPage,
      signal: options.signal,
      accessTokenOverride: options.accessTokenOverride,
      proxyUrlOverride: options.proxyUrlOverride,
      fetchImpl: options.fetchImpl,
    },
  );
}

export async function reportKlipyShare(
  slug: string,
  options: {
    query?: string;
    customerId?: string;
    accessTokenOverride?: string;
    proxyUrlOverride?: string;
    fetchImpl?: typeof fetch;
  } = {},
): Promise<boolean> {
  const cleanSlug = slug.trim();
  if (!cleanSlug) return false;

  const proxyUrl = (options.proxyUrlOverride ?? getKlipyProxyUrl()).trim();
  if (!proxyUrl) return false;

  const accessToken = await getAccessToken(options.accessTokenOverride);
  if (!accessToken) return false;

  const fetchFn = options.fetchImpl ?? fetch;
  const headers: Record<string, string> = {
    "content-type": "application/json",
    accept: "application/json",
    authorization: `Bearer ${accessToken}`,
  };
  const anonKey = (process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY || "").trim();
  if (anonKey) {
    headers.apikey = anonKey;
  }

  try {
    const response = await fetchFn(proxyUrl, {
      method: "POST",
      headers,
      body: JSON.stringify({
        action: "share",
        slug: cleanSlug,
        q: options.query || undefined,
      }),
      signal: AbortSignal.timeout(5000),
    });
    return response.ok;
  } catch {
    return false;
  }
}
