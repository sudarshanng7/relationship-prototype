import { supabase } from "@/lib/supabase";
import { useCallback, useEffect, useRef } from "react";
import { AppState, Platform } from "react-native";

const DEFAULT_REVALIDATE_INTERVAL_MS = 25_000;

export type CoupleMembershipGuardOptions = {
  /** Expected couple ID for the currently displayed shared screen (null if none). */
  expectedCoupleId: string | null;
  /** Called immediately when server-side membership check finds no active couple or a different couple. */
  onMembershipRevoked: () => void;
  /** Whether the guard should actively revalidate (e.g. while screen is mounted/focused). */
  enabled?: boolean;
  /** Bounded foreground revalidation interval in ms (defaults to 25s, matching 9bf2360). */
  intervalMs?: number;
};

/**
 * Bounded foreground membership revalidation hook (adapted from Lineage B commits aa1c4e2, c876c0b, 9bf2360).
 * Revalidates active couple_members authorization on AppState foreground, web window focus/visibility/online,
 * and a bounded interval. Never trusts client cache alone: server RLS remains authoritative, and any loss
 * of membership triggers immediate client state invalidation so stale partner data is cleared.
 */
export function useCoupleMembershipGuard({
  expectedCoupleId,
  onMembershipRevoked,
  enabled = true,
  intervalMs = DEFAULT_REVALIDATE_INTERVAL_MS,
}: CoupleMembershipGuardOptions): { revalidateNow: () => Promise<boolean> } {
  const onRevokedRef = useRef(onMembershipRevoked);
  useEffect(() => {
    onRevokedRef.current = onMembershipRevoked;
  }, [onMembershipRevoked]);

  const inFlightRef = useRef(false);

  const revalidateNow = useCallback(async (): Promise<boolean> => {
    if (!enabled || !expectedCoupleId) return true;
    if (inFlightRef.current) return true;
    inFlightRef.current = true;
    try {
      const {
        data: { user },
        error: userErr,
      } = await supabase.auth.getUser();
      if (userErr || !user) {
        onRevokedRef.current();
        return false;
      }
      const { data: membership, error: memErr } = await supabase
        .from("couple_members")
        .select("couple_id")
        .eq("user_id", user.id)
        .eq("couple_id", expectedCoupleId)
        .maybeSingle();

      if (memErr || !membership || membership.couple_id !== expectedCoupleId) {
        onRevokedRef.current();
        return false;
      }
      return true;
    } catch {
      return true;
    } finally {
      inFlightRef.current = false;
    }
  }, [enabled, expectedCoupleId]);

  useEffect(() => {
    if (!enabled || !expectedCoupleId) return;

    const appSub = AppState.addEventListener("change", (nextState) => {
      if (nextState === "active") {
        void revalidateNow();
      }
    });

    const timer = setInterval(() => {
      void revalidateNow();
    }, intervalMs);

    const handleWebFocus = () => {
      if (typeof document === "undefined" || document.visibilityState === "visible") {
        void revalidateNow();
      }
    };

    if (Platform.OS === "web" && typeof window !== "undefined") {
      window.addEventListener("focus", handleWebFocus);
      window.addEventListener("online", handleWebFocus);
      document.addEventListener("visibilitychange", handleWebFocus);
    }

    return () => {
      appSub.remove();
      clearInterval(timer);
      if (Platform.OS === "web" && typeof window !== "undefined") {
        window.removeEventListener("focus", handleWebFocus);
        window.removeEventListener("online", handleWebFocus);
        document.removeEventListener("visibilitychange", handleWebFocus);
      }
    };
  }, [enabled, expectedCoupleId, intervalMs, revalidateNow]);

  return { revalidateNow };
}
