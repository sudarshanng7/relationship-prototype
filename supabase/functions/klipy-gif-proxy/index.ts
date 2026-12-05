import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const KLIPY_BASE = "https://api.klipy.com/api/v1";
const UPSTREAM_TIMEOUT_MS = 10000;
const RATE_LIMIT_WINDOW_MS = 60_000;
const RATE_LIMIT_MAX_REQUESTS = 20;

// Sliding-window per-user rate limiter (in-memory per isolate)
const userRequestTimestamps = new Map<string, number[]>();

function isRateLimited(userId: string): boolean {
  const now = Date.now();
  const windowStart = now - RATE_LIMIT_WINDOW_MS;
  const recent = (userRequestTimestamps.get(userId) ?? []).filter((t) => t > windowStart);
  if (recent.length >= RATE_LIMIT_MAX_REQUESTS) {
    userRequestTimestamps.set(userId, recent);
    return true;
  }
  recent.push(now);
  userRequestTimestamps.set(userId, recent);
  return false;
}

function buildPseudonymousId(userId: string): string {
  let hash = 2166136261;
  for (let i = 0; i < userId.length; i++) {
    hash ^= userId.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return `pg_${(hash >>> 0).toString(16)}`;
}

function jsonResponse(status: number, body: Record<string, unknown>): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      ...corsHeaders,
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
    },
  });
}

function extractSafeMediaUrls(item: any): { mediaUrl: string; previewUrl: string } {
  const f = item?.file || {};
  const candidates = [
    f?.md?.gif?.url,
    f?.sd?.gif?.url,
    f?.md?.webp?.url,
    f?.sd?.webp?.url,
    f?.hd?.gif?.url,
    f?.hd?.webp?.url,
    f?.sm?.gif?.url,
    f?.sm?.webp?.url,
    item?.media_url,
  ].filter((u): u is string => typeof u === "string" && u.startsWith("https://"));

  const previewCandidates = [
    f?.sm?.gif?.url,
    f?.sm?.webp?.url,
    f?.sd?.gif?.url,
    f?.md?.gif?.url,
    ...candidates,
  ].filter((u): u is string => typeof u === "string" && u.startsWith("https://"));

  const mediaUrl = candidates[0] ?? "";
  const previewUrl = previewCandidates[0] ?? mediaUrl;
  return { mediaUrl, previewUrl };
}

function parseKlipyItems(data: any, limit: number) {
  const rows = data?.data?.data || data?.data || [];
  if (!Array.isArray(rows)) return [];
  return rows
    .slice(0, limit)
    .map((item: any) => {
      const { mediaUrl, previewUrl } = extractSafeMediaUrls(item);
      if (!mediaUrl) return null;
      const slug = String(item?.slug || item?.id || "");
      return {
        id: slug || mediaUrl,
        slug,
        title: String(item?.title || item?.slug || "GIF").slice(0, 120),
        mediaUrl,
        previewUrl: previewUrl || mediaUrl,
        pageUrl:
          typeof item?.url === "string" && item.url.startsWith("https://")
            ? item.url
            : "",
        source: "klipy" as const,
      };
    })
    .filter(Boolean);
}

serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  if (req.method !== "POST") {
    return jsonResponse(405, { error: "Method not allowed." });
  }

  try {
    // 1. Authenticate caller via Supabase JWT
    const authHeader = req.headers.get("Authorization");
    if (!authHeader || !authHeader.toLowerCase().startsWith("bearer ")) {
      return jsonResponse(401, { error: "Authentication required." });
    }

    const supabaseUrl = Deno.env.get("SUPABASE_URL") ?? "";
    const supabaseAnonKey = Deno.env.get("SUPABASE_ANON_KEY") ?? "";
    const clientUser = createClient(supabaseUrl, supabaseAnonKey, {
      global: { headers: { Authorization: authHeader } },
    });

    const {
      data: { user },
      error: userError,
    } = await clientUser.auth.getUser();

    if (userError || !user) {
      return jsonResponse(401, { error: "Unauthorized caller." });
    }

    // 2. Per-user rate limiting
    if (isRateLimited(user.id)) {
      return jsonResponse(429, {
        items: [],
        rateLimited: true,
        error: "GIF search is temporarily rate-limited. Please try again in a moment.",
      });
    }

    // 3. Server-side KLIPY_API_KEY check (never exposed to clients)
    const klipyKey = (Deno.env.get("KLIPY_API_KEY") ?? "").trim();
    if (!klipyKey) {
      return jsonResponse(503, {
        items: [],
        rateLimited: false,
        error: "GIF provider is not configured on the server. You can continue without a GIF.",
      });
    }

    // 4. Parse & validate request payload (only short keywords + pseudonymous id)
    let payload: Record<string, unknown>;
    try {
      payload = await req.json();
    } catch {
      return jsonResponse(400, { error: "Invalid JSON payload." });
    }

    const action = typeof payload.action === "string" ? payload.action : "search";
    const customerId = buildPseudonymousId(user.id);
    const page = Math.max(1, Math.min(20, Number(payload.page) || 1));
    const isManual = Boolean(payload.isManual);
    // Recommendation requests strictly capped at 5; manual discovery capped at 12
    const maxPerPage = isManual ? 12 : 5;
    const perPage = Math.max(1, Math.min(maxPerPage, Number(payload.perPage) || 5));

    if (action === "share") {
      const slug = typeof payload.slug === "string" ? payload.slug.trim() : "";
      if (!slug || slug.length > 160 || !/^[a-zA-Z0-9._-]+$/.test(slug)) {
        return jsonResponse(400, { error: "Invalid GIF slug." });
      }
      const q = typeof payload.q === "string" ? payload.q.trim().slice(0, 80) : undefined;
      const shareUrl = `${KLIPY_BASE}/${encodeURIComponent(klipyKey)}/gifs/share/${encodeURIComponent(slug)}`;
      try {
        const up = await fetch(shareUrl, {
          method: "POST",
          headers: { "content-type": "application/json", accept: "application/json" },
          body: JSON.stringify({ customer_id: customerId, q }),
          signal: AbortSignal.timeout(5000),
        });
        return jsonResponse(200, { ok: up.ok });
      } catch {
        return jsonResponse(200, { ok: false });
      }
    }

    let endpoint: URL;
    if (action === "trending") {
      endpoint = new URL(`${KLIPY_BASE}/${encodeURIComponent(klipyKey)}/gifs/trending`);
      endpoint.searchParams.set("page", String(page));
      endpoint.searchParams.set("per_page", String(perPage));
      endpoint.searchParams.set("locale", "en_US");
      endpoint.searchParams.set("content_filter", "high");
      endpoint.searchParams.set("format_filter", "gif,webp");
      endpoint.searchParams.set("customer_id", customerId);
    } else if (action === "search") {
      const rawQuery = typeof payload.q === "string" ? payload.q.trim() : "";
      const words = rawQuery.split(/\s+/).filter(Boolean);
      if (!rawQuery || rawQuery.length > 100 || words.length > 8) {
        return jsonResponse(400, {
          items: [],
          rateLimited: false,
          error: "Search must be a short keyword phrase (1–8 words, max 100 characters).",
        });
      }
      endpoint = new URL(`${KLIPY_BASE}/${encodeURIComponent(klipyKey)}/gifs/search`);
      endpoint.searchParams.set("q", rawQuery);
      endpoint.searchParams.set("page", String(page));
      endpoint.searchParams.set("per_page", String(perPage));
      endpoint.searchParams.set("locale", "en_US");
      endpoint.searchParams.set("content_filter", "high");
      endpoint.searchParams.set("format_filter", "gif,webp");
      endpoint.searchParams.set("customer_id", customerId);
    } else {
      return jsonResponse(400, { error: "Unsupported action." });
    }

    // 5. Upstream KLIPY request (never log URL/key)
    let upstream: Response;
    try {
      upstream = await fetch(endpoint.toString(), {
        method: "GET",
        headers: { accept: "application/json" },
        signal: AbortSignal.timeout(UPSTREAM_TIMEOUT_MS),
      });
    } catch {
      return jsonResponse(504, {
        items: [],
        rateLimited: false,
        error: "Could not reach GIF provider right now. You can retry or continue without a GIF.",
      });
    }

    if (upstream.status === 429) {
      return jsonResponse(429, {
        items: [],
        rateLimited: true,
        error: "GIF search is temporarily rate-limited. Please try again in a moment or continue without a GIF.",
      });
    }

    if (!upstream.ok) {
      return jsonResponse(502, {
        items: [],
        rateLimited: false,
        error: `Could not load GIFs from provider (HTTP ${upstream.status}). You can continue without a GIF.`,
      });
    }

    const data = await upstream.json();
    const items = parseKlipyItems(data, perPage);
    const hasNext = Boolean(data?.data?.has_next) || items.length >= perPage;

    return jsonResponse(200, {
      items,
      error: null,
      rateLimited: false,
      hasNext,
    });
  } catch {
    return jsonResponse(500, {
      items: [],
      rateLimited: false,
      error: "Unexpected GIF service error. You can continue without a GIF.",
    });
  }
});
