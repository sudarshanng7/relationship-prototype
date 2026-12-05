import { useCallback, useEffect, useId, useMemo, useRef, useState } from "react";
import { AppState } from "react-native";
import { supabase } from "@/lib/supabase";
import { fetchActivePartnerAnnoyanceChallenges } from "@/lib/annoyance-reframe";
import { formatCategory } from "@/lib/event-heading";
import {
  GardenCareEvent,
  GardenCareSignals,
  GardenStage,
  getGardenStage,
  getPositiveGrowthNotice,
  getPositiveLatestSubtext,
  resolvePositiveFeatureFamily,
} from "@/lib/garden-generator";
import {
  calculateAuthoritativeFoundation,
  calculateAuthoritativeLifecycle,
  mergeSharedCompletedChallenges,
  type AuthoritativeFoundationCalculation,
} from "@/lib/garden/stage-contracts";

export type { GardenCareEvent };

export interface LatestGardenEvent {
  kind: "positive_moment" | "reconnection" | "important_date" | "completed_challenge";
  headline: string;
  subtext: string;
  timestamp: string;
}

export interface GardenDataState {
  loading: boolean;
  error: string | null;
  coupleId: string | null;
  seedString: string;
  timeGrowthUnits: number;
  careGrowthUnits: number;
  totalGrowthUnits: number;
  stage: GardenStage;
  isResting: boolean;
  isNewGarden: boolean;
  daysSinceLatest: number | null;
  positiveCount: number;
  reconnectedCount: number;
  importantDatesCount: number;
  completedChallengesCount?: number;
  careSignals: GardenCareSignals;
  careEvents: GardenCareEvent[];
  newGrowthNotice: string | null;
  latestEvent: LatestGardenEvent | null;
  createdAt: string | null;
  foundationCalculation: AuthoritativeFoundationCalculation;
  discoveryRolloutAt: string | null;
  acknowledgedGrowthKeys: string[];
}

const GENERIC_ERROR_MESSAGE =
  "Your garden could not be prepared just now. Nothing has been changed. You can return to Our Space and try again later.";

const INITIAL_FOUNDATION = calculateAuthoritativeFoundation(0, 0);

const INITIAL_STATE: GardenDataState = {
  loading: true,
  error: null,
  coupleId: null,
  seedString: "purple-garden-couple-seed",
  timeGrowthUnits: 0,
  careGrowthUnits: 0,
  totalGrowthUnits: 0,
  stage: getGardenStage(0),
  isResting: false,
  isNewGarden: true,
  daysSinceLatest: null,
  positiveCount: 0,
  reconnectedCount: 0,
  importantDatesCount: 0,
  careSignals: {
    positiveMoments: 0,
    reconnections: 0,
    importantDates: 0,
  },
  careEvents: [],
  newGrowthNotice: null,
  latestEvent: null,
  createdAt: null,
  foundationCalculation: INITIAL_FOUNDATION,
  discoveryRolloutAt: null,
  acknowledgedGrowthKeys: [],
};

function normalizeTimestamp(
  ts: string | null | undefined,
  fallback: string
): string {
  if (!ts) return fallback;
  const time = new Date(ts).getTime();
  if (isNaN(time)) return fallback;
  return new Date(time).toISOString();
}

export function useGardenData(coupleId: string | null) {
  const reactInstanceId = useId();
  const channelInstanceId = useMemo(
    () => reactInstanceId.replace(/[^a-zA-Z0-9_-]/g, "") || "instance",
    [reactInstanceId]
  );

  const [data, setData] = useState<GardenDataState>(INITIAL_STATE);
  const mountedRef = useRef(true);
  const isFetchingRef = useRef(false);
  const pendingSilentRefetchRef = useRef(false);
  const debounceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const noticeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const previousEventKeysRef = useRef<Set<string> | null>(null);
  const channelRef = useRef<ReturnType<typeof supabase.channel> | null>(null);
  const subscriptionSeqRef = useRef(0);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const fetchGardenData = useCallback(
    async (isSilent = false) => {
      if (!coupleId) {
        if (mountedRef.current) {
          setData((prev) => ({ ...prev, loading: false }));
        }
        return;
      }

      if (isFetchingRef.current) {
        if (isSilent) {
          pendingSilentRefetchRef.current = true;
        }
        return;
      }
      isFetchingRef.current = true;

      try {
        if (!isSilent && mountedRef.current) {
          setData((prev) => ({ ...prev, loading: true, error: null }));
        }

        // 1. Fetch couple record for created_at
        const { data: coupleData, error: coupleError } = await supabase
          .from("couples")
          .select("created_at")
          .eq("id", coupleId)
          .maybeSingle();

        // 2. Fetch positive shared moments (event_type = 'positive' AND visibility = 'ours')
        const { data: positiveEvents, error: positiveError } = await supabase
          .from("relationship_events")
          .select("id, created_at, shared_at, event_type, category")
          .eq("couple_id", coupleId)
          .eq("event_type", "positive")
          .eq("visibility", "ours")
          .order("created_at", { ascending: false });

        // 3. Fetch reconnected shared friction moments (event_type = 'friction' AND visibility = 'ours' AND status = 'reconnected')
        const { data: reconnectedEvents, error: reconnectedError } = await supabase
          .from("relationship_events")
          .select("id, reconnected_at, created_at, event_type, status, category")
          .eq("couple_id", coupleId)
          .eq("event_type", "friction")
          .eq("visibility", "ours")
          .eq("status", "reconnected")
          .not("reconnected_at", "is", null)
          .order("reconnected_at", { ascending: false });

        // 4. Fetch all couple-authorized shared important dates (past, present, and future; G.5g.2)
        const { data: importantDates, error: datesError } = await supabase
          .from("couple_important_dates")
          .select("id, event_date, created_at, label")
          .eq("couple_id", coupleId)
          .order("event_date", { ascending: false });

        // 5. Fetch completed shared challenges authored by either partner
        // Base-table RLS restricts direct SELECT on annoyance_reframes to author_id = auth.uid()
        // to protect private irritation notes, so we combine the user's own rows with the
        // privacy-safe SECURITY DEFINER partner challenge RPC (which masks private reframe text).
        const [
          { data: ownCompletedChallenges, error: challengesError },
          { data: partnerSharedChallenges, error: partnerChallengesError },
        ] = await Promise.all([
          supabase
            .from("annoyance_reframes")
            .select("id, completed_at, created_at, challenge_idea, status, shared_with_partner")
            .eq("couple_id", coupleId)
            .eq("shared_with_partner", true)
            .not("completed_at", "is", null)
            .order("completed_at", { ascending: false }),
          fetchActivePartnerAnnoyanceChallenges(supabase, coupleId),
        ]);

        const completedChallenges = mergeSharedCompletedChallenges(
          ownCompletedChallenges,
          partnerSharedChallenges
        );

        // 6. Fetch per-user new-growth discovery rollout cutoff & acknowledgements (G.5d.2)
        // Non-fatal fallback keeps core Garden rendering resilient if discovery RPC is unavailable.
        const [rolloutRes, ackRes] = await Promise.all([
          supabase.rpc("get_garden_discovery_rollout_at"),
          supabase
            .from("garden_growth_acknowledgements")
            .select("event_kind, source_id")
            .eq("couple_id", coupleId),
        ]);
        const discoveryRolloutAt: string | null =
          !rolloutRes.error && typeof rolloutRes.data === "string"
            ? rolloutRes.data
            : null;
        const acknowledgedGrowthKeys: string[] =
          !ackRes.error && Array.isArray(ackRes.data)
            ? ackRes.data
                .filter((row: any) => row?.event_kind && row?.source_id)
                .map((row: any) => `${row.event_kind}:${row.source_id}`)
            : [];

        // Partial-failure safety: if any required query fails, return error state
        // without fabricating zero events or calculating misleading growth.
        if (
          coupleError ||
          positiveError ||
          reconnectedError ||
          datesError ||
          challengesError ||
          partnerChallengesError
        ) {
          if (__DEV__) {
            console.warn("Shared Garden query issue:", {
              couple: coupleError?.message,
              positive: positiveError?.message,
              reconnected: reconnectedError?.message,
              dates: datesError?.message,
              challenges: challengesError?.message,
              partnerChallenges: partnerChallengesError?.message,
            });
          }
          if (mountedRef.current) {
            setData((prev) => ({
              ...prev,
              loading: false,
              error: GENERIC_ERROR_MESSAGE,
            }));
          }
          return;
        }

        // ------------------------------------------------
        // CANONICAL CARE SIGNALS (PART 2)
        // ------------------------------------------------
        const eventMap = new Map<string, GardenCareEvent>();
        const nowIso = new Date().toISOString();

        for (const row of positiveEvents || []) {
          const safeTs = normalizeTimestamp(row.created_at, nowIso);
          const sharedTs = normalizeTimestamp((row as any).shared_at || row.created_at, safeTs);
          eventMap.set(`positive_moment:${row.id}`, {
            id: row.id,
            kind: "positive_moment",
            occurredAt: safeTs,
            createdAt: safeTs,
            introducedAt: sharedTs,
            category: row.category ?? null,
            displayTitle: formatCategory(row.category) || null,
          });
        }

        for (const row of reconnectedEvents || []) {
          // Reconnection occurredAt and introducedAt strictly use reconnected_at
          const safeTs = normalizeTimestamp(
            row.reconnected_at,
            normalizeTimestamp(row.created_at, nowIso)
          );
          eventMap.set(`reconnection:${row.id}`, {
            id: row.id,
            kind: "reconnection",
            occurredAt: safeTs,
            createdAt: row.created_at ? normalizeTimestamp(row.created_at, safeTs) : safeTs,
            introducedAt: safeTs,
            category: row.category ?? null,
            displayTitle: formatCategory(row.category) || null,
          });
        }

        for (const row of importantDates || []) {
          const utcDateIso =
            typeof row.event_date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(row.event_date)
              ? `${row.event_date}T00:00:00.000Z`
              : normalizeTimestamp(row.event_date, nowIso);
          const createdIso = row.created_at
            ? normalizeTimestamp(row.created_at, nowIso)
            : null;
          // Use authoritative creation timestamp so pre-existing future dates never create a notification backlog
          // and editing event_date never re-triggers discovery (G.5g.2).
          const introducedIso = createdIso || utcDateIso;
          eventMap.set(`important_date:${row.id}`, {
            id: row.id,
            kind: "important_date",
            occurredAt: utcDateIso,
            createdAt: createdIso,
            introducedAt: introducedIso,
            displayTitle: row.label ? row.label.trim() : null,
          });
        }

        for (const row of completedChallenges || []) {
          const safeTs = normalizeTimestamp(row.completed_at, nowIso);
          const ideaTitle = row.challenge_idea ? row.challenge_idea.trim() : "Shared challenge";
          eventMap.set(`completed_challenge:${row.id}`, {
            id: row.id,
            kind: "completed_challenge",
            occurredAt: safeTs,
            createdAt: row.created_at
              ? normalizeTimestamp(row.created_at, nowIso)
              : null,
            introducedAt: safeTs,
            displayTitle: ideaTitle,
          });
        }

        // Canonical deterministic sort:
        // 1. occurredAt ascending
        // 2. id ascending as tie-breaker
        const careEvents = Array.from(eventMap.values());
        careEvents.sort((a, b) => {
          const tA = new Date(a.occurredAt).getTime();
          const tB = new Date(b.occurredAt).getTime();
          if (tA !== tB) return tA - tB;
          return a.id.localeCompare(b.id);
        });

        // ------------------------------------------------
        // AUTHORITATIVE 100-POINT FOUNDATION CALCULATION
        // ------------------------------------------------
        const couplesCreatedAt = coupleData?.created_at ?? null;
        const nowMs = Date.now();

        const foundationCalc = calculateAuthoritativeFoundation(
          careEvents,
          couplesCreatedAt,
          nowIso
        );
        const lifecycleCalc = calculateAuthoritativeLifecycle(
          careEvents,
          couplesCreatedAt,
          nowIso
        );

        const elapsedDays = lifecycleCalc.elapsedDays;
        const timeGrowthUnits = lifecycleCalc.lifetimeSupportingTime;
        const careGrowthUnits = lifecycleCalc.rawCareContribution;
        const totalGrowthUnits = lifecycleCalc.totalLifecyclePoints;
        const stage = getGardenStage(Math.min(100, totalGrowthUnits));

        // Care counts
        const posCount = foundationCalc.eligiblePositiveMoments;
        const recCount = foundationCalc.completedReconnections;
        const impCount = foundationCalc.importantDates;
        const totalCareEventsCount = foundationCalc.totalUniqueEvents;

        // ------------------------------------------------
        // NEW GROWTH ACKNOWLEDGEMENT (PARTS 8, 16, 17)
        // ------------------------------------------------
        let noticeText: string | null = null;
        const isInitialFetch = previousEventKeysRef.current === null;
        const currentKeys = new Set(careEvents.map((e) => `${e.kind}:${e.id}`));

        if (!isInitialFetch && previousEventKeysRef.current) {
          const newItems = careEvents.filter(
            (e) => !previousEventKeysRef.current?.has(`${e.kind}:${e.id}`)
          );
          // Only show growth notice if events increased and genuine new item added
          if (
            newItems.length > 0 &&
            careEvents.length >= previousEventKeysRef.current.size
          ) {
            const hasReconnection = newItems.some(
              (e) => e.kind === "reconnection"
            );
            if (hasReconnection) {
              noticeText = "A tender oak leaf flush has opened in your garden.";
            } else {
              const newPosItems = newItems.filter(
                (e) => e.kind === "positive_moment"
              );
              if (newPosItems.length > 0) {
                const newestPos = newPosItems[newPosItems.length - 1];
                const resolvedPos = resolvePositiveFeatureFamily(
                  newestPos,
                  stage.key
                );
                noticeText = getPositiveGrowthNotice(resolvedPos.family);
              } else {
                noticeText = "Something new has taken root.";
              }
            }
          }
        }

        const wasDeleted =
          previousEventKeysRef.current !== null &&
          careEvents.length < previousEventKeysRef.current.size;

        previousEventKeysRef.current = currentKeys;

        if (noticeText && mountedRef.current) {
          if (noticeTimerRef.current) clearTimeout(noticeTimerRef.current);
          noticeTimerRef.current = setTimeout(() => {
            if (mountedRef.current) {
              setData((prev) => ({ ...prev, newGrowthNotice: null }));
            }
          }, 5000);
        } else if (wasDeleted) {
          if (noticeTimerRef.current) {
            clearTimeout(noticeTimerRef.current);
            noticeTimerRef.current = null;
          }
        }

        // ------------------------------------------------
        // LATEST ACTIVITY & RESTING AMBIENCE (METADATA ONLY)
        // ------------------------------------------------
        interface CandidateEvent {
          timeMs: number;
          kind: LatestGardenEvent["kind"];
          headline: string;
          subtext: string;
          timestamp: string;
        }

        const candidates: CandidateEvent[] = [];

        if (positiveEvents && positiveEvents.length > 0) {
          const topPos = positiveEvents[0];
          const timeMs = new Date(topPos.created_at).getTime();
          const topPosFamily = resolvePositiveFeatureFamily(
            { id: topPos.id, category: topPos.category ?? null },
            stage.key
          ).family;
          candidates.push({
            timeMs,
            kind: "positive_moment",
            headline: "Shared good moment",
            subtext: getPositiveLatestSubtext(topPosFamily),
            timestamp: topPos.created_at,
          });
        }

        if (reconnectedEvents && reconnectedEvents.length > 0) {
          const topRec = reconnectedEvents[0];
          const dateStr = topRec.reconnected_at || topRec.created_at;
          const timeMs = new Date(dateStr).getTime();
          candidates.push({
            timeMs,
            kind: "reconnection",
            headline: "Moment of reconnection",
            subtext: "A tender oak leaf flush opened after a moment of reconnection.",
            timestamp: dateStr,
          });
        }

        if (importantDates && importantDates.length > 0) {
          const topDate = importantDates[0];
          const timeMs = new Date(topDate.event_date).getTime();
          candidates.push({
            timeMs,
            kind: "important_date",
            headline: "Meaningful date",
            subtext:
              "A small garden detail now remembers one of your meaningful dates.",
            timestamp: topDate.event_date,
          });
        }

        if (completedChallenges && completedChallenges.length > 0) {
          const topChallenge = completedChallenges[0];
          const timeMs = new Date(topChallenge.completed_at).getTime();
          candidates.push({
            timeMs,
            kind: "completed_challenge",
            headline: "Shared challenge bloomed",
            subtext: "Something you completed together left a calm bloom in your garden.",
            timestamp: topChallenge.completed_at,
          });
        }

        // Sort candidate events by timestamp descending
        candidates.sort((a, b) => b.timeMs - a.timeMs);
        const latestCandidate = candidates.length > 0 ? candidates[0] : null;

        let isResting = false;
        let isNewGarden = false;
        let daysSinceLatest: number | null = null;

        if (totalCareEventsCount === 0) {
          // No care events yet: A quiet beginning (New Garden state), NOT resting
          isNewGarden = true;
          isResting = false;
        } else if (latestCandidate) {
          daysSinceLatest = Math.max(
            0,
            Math.floor((nowMs - latestCandidate.timeMs) / (1000 * 60 * 60 * 24))
          );
          isResting = daysSinceLatest > 7;
          isNewGarden = false;
        }

        const latestEvent: LatestGardenEvent | null = latestCandidate
          ? {
              kind: latestCandidate.kind,
              headline: latestCandidate.headline,
              subtext: latestCandidate.subtext,
              timestamp: latestCandidate.timestamp,
            }
          : null;

        const careSignals: GardenCareSignals = {
          positiveMoments: posCount,
          reconnections: recCount,
          importantDates: impCount,
        };

        if (mountedRef.current) {
          setData((prev) => ({
            ...prev,
            loading: false,
            error: null,
            coupleId,
            seedString: coupleId,
            timeGrowthUnits,
            careGrowthUnits,
            totalGrowthUnits,
            stage,
            isResting,
            isNewGarden,
            daysSinceLatest,
            positiveCount: posCount,
            reconnectedCount: recCount,
            importantDatesCount: impCount,
            careSignals,
            careEvents,
            newGrowthNotice: noticeText
              ? noticeText
              : wasDeleted
              ? null
              : prev.newGrowthNotice,
            latestEvent,
            createdAt: couplesCreatedAt,
            foundationCalculation: foundationCalc,
            discoveryRolloutAt,
            acknowledgedGrowthKeys,
          }));
        }
      } catch (err: any) {
        if (__DEV__) {
          console.warn("Shared Garden unexpected fetch error:", err?.message);
        }
        if (mountedRef.current) {
          setData((prev) => ({
            ...prev,
            loading: false,
            error: GENERIC_ERROR_MESSAGE,
          }));
        }
      } finally {
        isFetchingRef.current = false;
        if (pendingSilentRefetchRef.current && mountedRef.current) {
          pendingSilentRefetchRef.current = false;
          void fetchGardenDataRef.current(true);
        }
      }
    },
    [coupleId]
  );

  const fetchGardenDataRef = useRef(fetchGardenData);
  useEffect(() => {
    fetchGardenDataRef.current = fetchGardenData;
  }, [fetchGardenData]);

  useEffect(() => {
    previousEventKeysRef.current = null;
    pendingSilentRefetchRef.current = false;
    void Promise.resolve().then(() => {
      if (mountedRef.current) {
        void fetchGardenData();
      }
    });
  }, [fetchGardenData]);

  // Realtime relationship events subscription (per-instance channel ownership)
  useEffect(() => {
    if (!coupleId) return;

    const subscriptionSeq = ++subscriptionSeqRef.current;
    const channelName = `pg_garden_${coupleId}_${channelInstanceId}_${subscriptionSeq}`;
    const channel = supabase.channel(channelName);
    channelRef.current = channel;

    const scheduleSilentRefresh = () => {
      if (debounceTimerRef.current) {
        clearTimeout(debounceTimerRef.current);
      }
      debounceTimerRef.current = setTimeout(() => {
        debounceTimerRef.current = null;
        if (mountedRef.current) {
          void fetchGardenDataRef.current(true);
        }
      }, 200);
    };

    // Register every listener synchronously BEFORE subscribe()
    channel.on(
      "postgres_changes",
      {
        event: "*",
        schema: "public",
        table: "relationship_events",
        filter: `couple_id=eq.${coupleId}`,
      },
      (payload) => {
        const eventType = payload.eventType;
        const newRow = payload.new as any;
        const oldRow = payload.old as any;

        // Defensive handling for DELETE (payload.new is empty in Supabase)
        if (eventType === "DELETE") {
          scheduleSilentRefresh();
          return;
        }

        const isPositive =
          newRow?.event_type === "positive" && newRow?.visibility === "ours";
        const isReconnected =
          newRow?.event_type === "friction" &&
          newRow?.status === "reconnected" &&
          newRow?.visibility === "ours";

        const wasPositive =
          oldRow?.event_type === "positive" && oldRow?.visibility === "ours";
        const wasReconnected =
          oldRow?.event_type === "friction" &&
          oldRow?.status === "reconnected" &&
          oldRow?.visibility === "ours";

        if (isPositive || isReconnected || wasPositive || wasReconnected) {
          scheduleSilentRefresh();
        }
      }
    );

    channel.on(
      "postgres_changes",
      {
        event: "*",
        schema: "public",
        table: "annoyance_reframes",
        filter: `couple_id=eq.${coupleId}`,
      },
      (payload) => {
        const newRow = payload.new as any;
        const oldRow = payload.old as any;
        if (
          Boolean(newRow?.completed_at) ||
          Boolean(oldRow?.completed_at) ||
          payload.eventType === "DELETE"
        ) {
          scheduleSilentRefresh();
        }
      }
    );

    channel.subscribe((status, err) => {
      if (__DEV__ && (status === "CHANNEL_ERROR" || status === "TIMED_OUT")) {
        console.warn("Garden Realtime status:", status, err?.message || "");
      }
    });

    return () => {
      if (debounceTimerRef.current) {
        clearTimeout(debounceTimerRef.current);
        debounceTimerRef.current = null;
      }
      if (noticeTimerRef.current) {
        clearTimeout(noticeTimerRef.current);
        noticeTimerRef.current = null;
      }
      const ownedChannel = channelRef.current;
      channelRef.current = null;
      if (ownedChannel) {
        void supabase.removeChannel(ownedChannel);
      }
    };
  }, [coupleId, channelInstanceId]);

  useEffect(() => {
    const subscription = AppState.addEventListener("change", (nextState) => {
      if (nextState === "active" && mountedRef.current) {
        void fetchGardenDataRef.current(true);
      }
    });
    return () => {
      subscription.remove();
    };
  }, []);

  const clearNewGrowthNotice = useCallback(() => {
    setData((prev) => ({ ...prev, newGrowthNotice: null }));
  }, []);

  const acknowledgeGardenGrowth = useCallback(
    async (
      eventKind: GardenCareEvent["kind"],
      sourceId: string
    ): Promise<boolean> => {
      if (!coupleId || !eventKind || !sourceId) return false;
      const key = `${eventKind}:${sourceId}`;
      try {
        const { error } = await supabase.rpc("acknowledge_garden_growth", {
          p_event_kind: eventKind,
          p_source_id: sourceId,
        });
        if (error) {
          if (__DEV__) {
            console.warn("Garden growth acknowledgement failed:", error.message);
          }
          // Do not mark locally acknowledged on failure so retry remains possible
          return false;
        }
        if (mountedRef.current) {
          setData((prev) => {
            if (prev.acknowledgedGrowthKeys.includes(key)) return prev;
            return {
              ...prev,
              acknowledgedGrowthKeys: [...prev.acknowledgedGrowthKeys, key],
            };
          });
        }
        return true;
      } catch (err: any) {
        if (__DEV__) {
          console.warn("Garden growth acknowledgement exception:", err?.message);
        }
        return false;
      }
    },
    [coupleId]
  );

  return {
    ...data,
    refetch: fetchGardenData,
    clearNewGrowthNotice,
    acknowledgeGardenGrowth,
  };
}
