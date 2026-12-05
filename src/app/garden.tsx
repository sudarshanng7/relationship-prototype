import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useFocusEffect, useRouter } from "expo-router";
import { tokens } from "@/components/couply-tokens";
import {
  CouplyEmptyState,
  CouplyHeader,
  CouplyPage,
  CouplyPrimaryButton,
  CouplySectionCard,
} from "@/components/CouplyUI";
import { useTheme } from "@/context/ThemeContext";
import { useUserIdentity } from "@/context/UserIdentityContext";
import { supabase } from "@/lib/supabase";
import { useGardenData } from "@/lib/use-garden-data";
import { GardenVisualizer } from "@/components/garden/GardenVisualizer";
import {
  getAmbienceLabel,
  generateGardenSVGScene,
  getGardenStage,
  hashStringToSeed,
  type GardenCareEvent,
  type GardenCareSignals,
} from "@/lib/garden-generator";
import {
  buildGardenWorld,
  matchAuthorizedCareEvent,
  resolveUnseenNewGrowthEvents,
  type CanonicalStageKeyOrBeginning,
} from "@/lib/garden";
import { useGardenHighlightEventId } from "@/lib/garden/use-garden-highlight-param";
import {
  createGardenStory,
  type GardenStory,
  type GardenStorySnapshot,
} from "@/lib/garden-story";
import { GardenStoryPlayer } from "@/components/garden/GardenStoryPlayer";
import { GardenExplorer } from "@/components/garden/GardenExplorer";
import { GardenProgressSection } from "@/components/garden/GardenProgressSection";
import {
  resolveMvpFoundationPresentation,
  resolveVisualLifecycleStage,
} from "@/lib/garden/stage-contracts";

export default function GardenScreen() {
  const router = useRouter();
  const requestedHighlightEventId = useGardenHighlightEventId();
  const { theme, effectiveTheme } = useTheme();
  const {
    coupleId: contextCoupleId,
    partnerName,
    isLoading: isIdentityLoading,
  } = useUserIdentity();

  const [resolvedCoupleId, setResolvedCoupleId] = useState<string | null>(
    contextCoupleId
  );
  const [isResolvingCouple, setIsResolvingCouple] = useState<boolean>(
    !contextCoupleId
  );
  const [spaceError, setSpaceError] = useState<string | null>(null);

  useEffect(() => {
    if (contextCoupleId) {
      setResolvedCoupleId(contextCoupleId);
      setIsResolvingCouple(false);
      return;
    }

    let isDisposed = false;

    async function resolveCouple() {
      try {
        const {
          data: { user },
          error: userError,
        } = await supabase.auth.getUser();

        if (userError || !user) {
          if (!isDisposed) {
            setSpaceError("Please sign in to view your shared garden.");
            setIsResolvingCouple(false);
          }
          return;
        }

        const { data: membership, error: membershipError } = await supabase
          .from("couple_members")
          .select("couple_id")
          .eq("user_id", user.id)
          .maybeSingle();

        if (membershipError || !membership) {
          if (!isDisposed) {
            setSpaceError("You do not belong to a relationship space yet.");
            setIsResolvingCouple(false);
          }
          return;
        }

        if (!isDisposed) {
          setResolvedCoupleId(membership.couple_id);
          setIsResolvingCouple(false);
        }
      } catch (err: any) {
        if (!isDisposed) {
          setSpaceError(err?.message || "Failed to locate relationship space.");
          setIsResolvingCouple(false);
        }
      }
    }

    void resolveCouple();

    return () => {
      isDisposed = true;
    };
  }, [contextCoupleId]);

  const garden = useGardenData(resolvedCoupleId);

  useFocusEffect(
    useCallback(() => {
      void garden.refetch(true);
    }, [garden.refetch])
  );

  const handleBackToOurSpace = () => {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace({ pathname: "/events", params: { scope: "ours" } });
    }
  };

  // Garden Story Playback State
  const [isPlayingStory, setIsPlayingStory] = useState(false);
  const [story, setStory] = useState<GardenStory | null>(null);

  // Garden 2.5D Exploration Camera State (Phase 3A & G.5d.1 New-Growth Highlighting)
  const [isExploring, setIsExploring] = useState(false);
  const [exploreInitialFeatureId, setExploreInitialFeatureId] = useState<string | null>(null);
  const [exploreNewGrowthEventId, setExploreNewGrowthEventId] = useState<string | null>(null);
  const consumedHighlightEventIdRef = useRef<string | null>(null);
  const autoDiscoveredOnEntryRef = useRef<boolean>(false);

  // If couple membership changes, reset any active story playback or exploration
  useEffect(() => {
    setIsPlayingStory(false);
    setStory(null);
    setIsExploring(false);
    setExploreInitialFeatureId(null);
    setExploreNewGrowthEventId(null);
    consumedHighlightEventIdRef.current = null;
  }, [resolvedCoupleId]);

  // Clean up temporary highlight state when leaving the Garden screen
  useFocusEffect(
    useCallback(() => {
      return () => {
        setExploreNewGrowthEventId(null);
        consumedHighlightEventIdRef.current = null;
      };
    }, [])
  );

  const handleStartExplore = useCallback((initialFeatureId?: string | null) => {
    setIsPlayingStory(false);
    setStory(null);
    setExploreInitialFeatureId(initialFeatureId || null);
    setExploreNewGrowthEventId(null);
    setIsExploring(true);
  }, []);

  const handleCloseExplore = useCallback(() => {
    setIsExploring(false);
    setExploreInitialFeatureId(null);
    setExploreNewGrowthEventId(null);
  }, []);

  const effectiveTotalGrowthUnits = garden.totalGrowthUnits;
  const effectiveCareGrowthUnits = garden.careGrowthUnits;
  const effectiveTimeGrowthUnits = garden.timeGrowthUnits;
  const effectiveStage = garden.stage;
  const effectiveCareEvents = garden.careEvents;
  const mvpFoundationStage = resolveMvpFoundationPresentation(
    effectiveCareEvents && effectiveCareEvents.length > 0
      ? effectiveCareEvents
      : effectiveTotalGrowthUnits,
    effectiveCareGrowthUnits,
    effectiveTimeGrowthUnits
  );
  const visualLifecycle = resolveVisualLifecycleStage(effectiveTotalGrowthUnits);
  const lifecycleStage = visualLifecycle.visualStage;
  const foundationStage =
    effectiveTotalGrowthUnits >= 100
      ? {
          ...mvpFoundationStage,
          label: lifecycleStage.label,
          levelLabel: lifecycleStage.levelLabel,
          supportingCopy: visualLifecycle.supportingCopy,
          isFoundationComplete: true,
          overallDisplayPercent: visualLifecycle.displayPercent,
          nextMilestoneLabel: lifecycleStage.nextMilestoneLabel,
        }
      : mvpFoundationStage;
  const effectiveCareSignals = garden.careSignals;
  const effectiveSeedString = garden.seedString || resolvedCoupleId || "couple-seed-default";
  const effectiveCoupleId = resolvedCoupleId || "";

  // Independent per-partner unseen new-growth queue (G.5d.2)
  const unseenNewGrowthEvents = useMemo(
    () =>
      resolveUnseenNewGrowthEvents(
        effectiveCareEvents,
        garden.discoveryRolloutAt,
        garden.acknowledgedGrowthKeys
      ),
    [
      effectiveCareEvents,
      garden.discoveryRolloutAt,
      garden.acknowledgedGrowthKeys,
    ]
  );

  const handleOpenExploreWithDiscovery = useCallback(
    (initialFeatureId?: string | null) => {
      setIsPlayingStory(false);
      setStory(null);
      if (initialFeatureId) {
        setExploreInitialFeatureId(initialFeatureId);
        setExploreNewGrowthEventId(null);
      } else if (unseenNewGrowthEvents.length > 0) {
        setExploreInitialFeatureId(unseenNewGrowthEvents[0].id);
        setExploreNewGrowthEventId(unseenNewGrowthEvents[0].id);
      } else {
        setExploreInitialFeatureId(null);
        setExploreNewGrowthEventId(null);
      }
      setIsExploring(true);
    },
    [unseenNewGrowthEvents]
  );

  // Event-specific new-growth deep-link handler (?highlightEventId=...)
  // Waits until Garden data is loaded and strictly verifies the event is authorized.
  useEffect(() => {
    if (!requestedHighlightEventId) return;
    if (isResolvingCouple || garden.loading) return;
    if (consumedHighlightEventIdRef.current === requestedHighlightEventId) return;

    const matched = matchAuthorizedCareEvent(
      requestedHighlightEventId,
      effectiveCareEvents
    );
    if (!matched) {
      return;
    }

    consumedHighlightEventIdRef.current = requestedHighlightEventId;
    autoDiscoveredOnEntryRef.current = true;
    setIsPlayingStory(false);
    setStory(null);
    setExploreInitialFeatureId(matched.id);
    setExploreNewGrowthEventId(matched.id);
    setIsExploring(true);
  }, [
    requestedHighlightEventId,
    isResolvingCouple,
    garden.loading,
    effectiveCareEvents,
  ]);

  // Automatic new-growth discovery upon entering Garden when unseen memories exist (G.5g.1)
  useEffect(() => {
    if (requestedHighlightEventId) return;
    if (isResolvingCouple || garden.loading) return;
    if (autoDiscoveredOnEntryRef.current) return;
    if (unseenNewGrowthEvents.length === 0) return;

    autoDiscoveredOnEntryRef.current = true;
    handleOpenExploreWithDiscovery();
  }, [
    requestedHighlightEventId,
    isResolvingCouple,
    garden.loading,
    unseenNewGrowthEvents,
    handleOpenExploreWithDiscovery,
  ]);

  // Dedicated GardenWorld representation for interactive exploration
  const exploreGardenWorld = useMemo(() => {
    if (!isExploring) return null;
    const scene = generateGardenSVGScene(
      effectiveSeedString,
      effectiveTotalGrowthUnits,
      effectiveCareGrowthUnits,
      garden.isResting,
      effectiveCareSignals,
      effectiveTheme,
      effectiveCareEvents
    );
    return buildGardenWorld(scene, {
      coupleId: effectiveCoupleId,
      seedString: effectiveSeedString,
      totalGrowthUnits: effectiveTotalGrowthUnits,
      careGrowthUnits: effectiveCareGrowthUnits,
      timeGrowthUnits: effectiveTimeGrowthUnits,
      isResting: garden.isResting,
      effectiveTheme,
      careEvents: effectiveCareEvents,
      careSignals: effectiveCareSignals,
    });
  }, [
    isExploring,
    effectiveTotalGrowthUnits,
    effectiveCareGrowthUnits,
    effectiveTimeGrowthUnits,
    effectiveSeedString,
    effectiveCoupleId,
    garden.isResting,
    effectiveCareSignals,
    effectiveCareEvents,
    effectiveTheme,
  ]);

  const handleStartStory = useCallback(() => {
    const snapshot: GardenStorySnapshot = {
      coupleId: effectiveCoupleId,
      seedString: effectiveSeedString,
      createdAt: garden.createdAt,
      careEvents: effectiveCareEvents,
      asOfTime: new Date().toISOString(),
      isResting: garden.isResting,
      themeKey: theme.key,
    };
    const newStory = createGardenStory(snapshot);
    setStory(newStory);
    setIsPlayingStory(true);
  }, [
    effectiveCoupleId,
    effectiveSeedString,
    garden.createdAt,
    garden.isResting,
    effectiveCareEvents,
    theme.key,
  ]);

  const handleCloseStory = useCallback(() => {
    setIsPlayingStory(false);
    setStory(null);
  }, []);

  const handlePlayAgain = useCallback(() => {
    const snapshot: GardenStorySnapshot = {
      coupleId: effectiveCoupleId,
      seedString: effectiveSeedString,
      createdAt: garden.createdAt,
      careEvents: effectiveCareEvents,
      asOfTime: new Date().toISOString(),
      isResting: garden.isResting,
      themeKey: theme.key,
    };
    const newStory = createGardenStory(snapshot);
    setStory(newStory);
  }, [
    effectiveCoupleId,
    effectiveSeedString,
    garden.createdAt,
    garden.isResting,
    effectiveCareEvents,
    theme.key,
  ]);

  // 1. Initial Identity / Membership Loading State
  if (isIdentityLoading || isResolvingCouple || (garden.loading && !garden.error)) {
    return (
      <CouplyPage safe={true}>
        <CouplyHeader
          overline="OUR SPACE"
          title="Shared Garden"
          backLabel="‹ Our Space"
          onBack={handleBackToOurSpace}
        />
        <View style={styles.loadingWrapper}>
          <ActivityIndicator size="large" color={theme.primaryAccent} />
          <Text style={[styles.loadingNotice, { color: theme.secondaryText }]}>
            Preparing your shared garden…
          </Text>
        </View>
      </CouplyPage>
    );
  }

  // 2. Space Error or No Couple Membership State
  if (spaceError || (!resolvedCoupleId && !garden.loading)) {
    return (
      <CouplyPage safe={true}>
        <CouplyHeader
          overline="OUR SPACE"
          title="Shared Garden"
          backLabel="‹ Our Space"
          onBack={handleBackToOurSpace}
        />
        <CouplyEmptyState
          title="No shared space found"
          body={
            spaceError ||
            "The Shared Garden is a couple-owned space. Connect with your partner to begin growing your garden together."
          }
          action={
            <CouplyPrimaryButton
              label="Return to Our Space"
              onPress={handleBackToOurSpace}
              accessibilityLabel="Return to Our Space"
            />
          }
          style={styles.emptyStateCard}
        />
      </CouplyPage>
    );
  }

  // 3. Garden Data Fetch Error State
  if (garden.error) {
    return (
      <CouplyPage safe={true}>
        <CouplyHeader
          overline="OUR SPACE"
          title="Shared Garden"
          backLabel="‹ Our Space"
          onBack={handleBackToOurSpace}
        />
        <CouplyEmptyState
          title="Your garden could not be prepared just now."
          body="Nothing has been changed. You can return to Our Space and try again later."
          action={
            <CouplyPrimaryButton
              label="Return to Our Space"
              onPress={handleBackToOurSpace}
              accessibilityLabel="Return to Our Space"
            />
          }
          style={styles.emptyStateCard}
        />
      </CouplyPage>
    );
  }

  const {
    isResting,
    newGrowthNotice,
    latestEvent,
  } = garden;

  const ambienceLabel = getAmbienceLabel(effectiveStage.key, isResting);

  // Contrast-safe botanical pill colors aligned with Purple Garden identity
  const isLight = theme.key === "light";
  const isDim = theme.key === "dim";

  const summaryBg = isLight ? "#F4EEF7" : isDim ? "#514958" : "#302536";

  const pillBg = isResting
    ? isLight
      ? "#ECE5F0"
      : isDim
      ? "#3F3746"
      : "#2B2132"
    : isLight
    ? "#E8F0EA"
    : isDim
    ? "#324438"
    : "#223528";

  const pillBorder = isResting
    ? isLight
      ? "#DACFE0"
      : isDim
      ? "#584E61"
      : "#45364E"
    : isLight
    ? "#CFDFD2"
    : isDim
    ? "#4A6352"
    : "#35503D";

  const pillText = isResting
    ? isLight
      ? "#5C4A63"
      : isDim
      ? "#D9CCE0"
      : "#D6C7DC"
    : isLight
    ? "#244E2F"
    : isDim
    ? "#C7E5CF"
    : "#BFE2CA";

  const dynamicGrowthNote = isResting
    ? "Your garden is resting peacefully. Everything you have grown remains here."
    : effectiveCareGrowthUnits > 0
    ? "The care you share is taking shape here."
    : "Your roots are deepening quietly with time.";

  return (
    <CouplyPage safe={true} contentStyle={styles.pageContent}>
      <ScrollView
        contentContainerStyle={styles.scrollContainer}
        showsVerticalScrollIndicator={false}
        scrollEnabled={!isExploring && !isPlayingStory}
      >
        <View style={styles.mainColumn}>
          {/* Header */}
          <CouplyHeader
            overline="OUR SPACE"
            title="Shared Garden"
            subtitle={
              partnerName
                ? `A living reflection of time and care with ${partnerName}.`
                : "A living reflection of the time and care you have built together."
            }
            backLabel="‹ Our Space"
            onBack={handleBackToOurSpace}
          />

          {/* Temporary Calm Growth Acknowledgement (PART 8) */}
          {newGrowthNotice && (
            <View
              style={[
                styles.noticeBanner,
                {
                  backgroundColor: pillBg,
                  borderColor: pillBorder,
                },
              ]}
              accessibilityLiveRegion="polite"
            >
              <Text style={[styles.noticeText, { color: pillText }]}>
                {newGrowthNotice}
              </Text>
            </View>
          )}

          {/* Discreet Play Story & Explore Toolbar immediately above artwork */}
          {!isPlayingStory && !isExploring && (
            <View style={styles.gardenToolbar}>
              <Pressable
                style={({ pressed }) => [
                  styles.playStoryButton,
                  {
                    backgroundColor: isLight
                      ? "#FFFFFF"
                      : isDim
                      ? "#3C3444"
                      : "#241B2B",
                    borderColor: theme.borderSoft,
                  },
                  pressed && styles.playStoryButtonPressed,
                ]}
                onPress={() => handleOpenExploreWithDiscovery()}
                focusable={true}
                accessibilityRole="button"
                accessibilityLabel="Explore garden"
                accessibilityHint="Enter interactive 2.5D exploration camera with pan and zoom"
                hitSlop={6}
              >
                <Text
                  style={[
                    styles.playStoryIcon,
                    { color: theme.primaryAccent },
                  ]}
                >
                  🔍
                </Text>
                <Text
                  style={[
                    styles.playStoryLabel,
                    { color: theme.primaryText },
                  ]}
                >
                  Explore garden
                </Text>
              </Pressable>

              <Pressable
                style={({ pressed }) => [
                  styles.playStoryButton,
                  {
                    backgroundColor: isLight
                      ? "#FFFFFF"
                      : isDim
                      ? "#3C3444"
                      : "#241B2B",
                    borderColor: theme.borderSoft,
                  },
                  pressed && styles.playStoryButtonPressed,
                ]}
                onPress={handleStartStory}
                focusable={true}
                accessibilityRole="button"
                accessibilityLabel="Play our garden story"
                accessibilityHint="Watch how your garden has grown from shared moments"
                hitSlop={6}
              >
                <Text
                  style={[
                    styles.playStoryIcon,
                    { color: theme.primaryAccent },
                  ]}
                >
                  ▶
                </Text>
                <Text
                  style={[
                    styles.playStoryLabel,
                    { color: theme.primaryText },
                  ]}
                >
                  Our garden story
                </Text>
              </Pressable>
            </View>
          )}

          {/* Calm Discovery Cue when unseen post-rollout growth exists (G.5d.2) */}
          {!isPlayingStory && !isExploring && unseenNewGrowthEvents.length > 0 && (
            <Pressable
              style={({ pressed }) => [
                styles.unseenDiscoveryCard,
                {
                  backgroundColor: isLight
                    ? "rgba(255, 250, 236, 0.96)"
                    : "rgba(44, 34, 52, 0.94)",
                  borderColor: isLight ? "#E6C875" : "#C4A654",
                  opacity: pressed ? 0.9 : 1,
                },
              ]}
              onPress={() => handleOpenExploreWithDiscovery()}
              accessibilityRole="button"
              accessibilityLabel={
                unseenNewGrowthEvents.length === 1
                  ? "Discover 1 new element in your garden"
                  : `Discover ${unseenNewGrowthEvents.length} new elements in your garden`
              }
            >
              <View style={styles.unseenDiscoveryTextCol}>
                <Text
                  style={[
                    styles.unseenDiscoveryTitle,
                    { color: isLight ? "#5B4214" : "#F5DF9C" },
                  ]}
                >
                  ✦{" "}
                  {unseenNewGrowthEvents.length === 1
                    ? "1 new element in your garden"
                    : `${unseenNewGrowthEvents.length} new elements in your garden`}
                </Text>
                <Text
                  style={[
                    styles.unseenDiscoverySubtitle,
                    { color: theme.secondaryText },
                  ]}
                >
                  Tap to discover what has recently taken root.
                </Text>
              </View>
              <Text
                style={[
                  styles.unseenDiscoveryCta,
                  { color: theme.primaryAccent },
                ]}
              >
                Discover ›
              </Text>
            </Pressable>
          )}

          {/* SECTION 1 — Immersive Garden Hero / Garden Story Playback / 2.5D Exploration */}
          {isPlayingStory && story ? (
            <GardenStoryPlayer
              key={`${story.seedString}-${story.asOfTime}`}
              story={story}
              theme={theme}
              isLight={isLight}
              isDim={isDim}
              coupleId={effectiveCoupleId}
              liveCareEvents={effectiveCareEvents}
              isLiveLoading={garden.loading}
              liveError={garden.error}
              onExploreMoment={handleStartExplore}
              onClose={handleCloseStory}
              onPlayAgain={handlePlayAgain}
            />
          ) : isExploring && exploreGardenWorld ? (
            <GardenExplorer
              world={exploreGardenWorld}
              theme={theme}
              isLight={isLight}
              isDim={isDim}
              seedString={effectiveSeedString}
              totalGrowthUnits={effectiveTotalGrowthUnits}
              careGrowthUnits={effectiveCareGrowthUnits}
              timeGrowthUnits={effectiveTimeGrowthUnits}
              isResting={garden.isResting}
              careSignals={effectiveCareSignals}
              careEvents={effectiveCareEvents}
              initialFeatureId={exploreInitialFeatureId}
              newGrowthHighlightEventId={exploreNewGrowthEventId}
              unseenNewGrowthEvents={unseenNewGrowthEvents}
              onNewGrowthHighlightPresented={(eventKind, sourceId) =>
                garden.acknowledgeGardenGrowth(eventKind, sourceId)
              }
              onSelectNextUnseenNewGrowth={(eventId) => {
                setExploreInitialFeatureId(eventId);
                setExploreNewGrowthEventId(eventId);
              }}
              onNewGrowthHighlightComplete={() => setExploreNewGrowthEventId(null)}
              onClose={handleCloseExplore}
            />
          ) : (
            <Pressable
              style={({ pressed }) => [
                styles.gardenHero,
                {
                  backgroundColor: summaryBg,
                  borderColor: theme.borderSoft,
                  opacity: pressed ? 0.95 : 1,
                },
              ]}
              onPress={() => handleOpenExploreWithDiscovery()}
              accessibilityRole="button"
              accessibilityLabel="Explore garden"
              accessibilityHint="Open interactive garden exploration"
            >
              <GardenVisualizer
                totalGrowthUnits={effectiveTotalGrowthUnits}
                careGrowthUnits={effectiveCareGrowthUnits}
                timeGrowthUnits={effectiveTimeGrowthUnits}
                seedString={effectiveSeedString}
                isResting={isResting}
                careSignals={effectiveCareSignals}
                careEvents={effectiveCareEvents}
                style={styles.heroVisualizer}
              />
              <View
                style={[
                  styles.gardenSummary,
                  {
                    backgroundColor: summaryBg,
                    borderTopColor: theme.borderSoft,
                  },
                ]}
              >
                <View style={styles.summaryTopRow}>
                  <Text
                    style={[
                      styles.summaryStageTitle,
                      { color: theme.primaryText },
                    ]}
                    numberOfLines={1}
                  >
                    {foundationStage.label}
                  </Text>
                  <View
                    style={[
                      styles.statusPill,
                      {
                        backgroundColor: pillBg,
                        borderColor: pillBorder,
                      },
                    ]}
                  >
                    <Text style={[styles.statusPillText, { color: pillText }]}>
                      {ambienceLabel}
                    </Text>
                  </View>
                </View>
                <Text
                  style={[
                    styles.summarySupportingCopy,
                    { color: theme.primaryText },
                  ]}
                >
                  {foundationStage.supportingCopy}
                </Text>
                <Text
                  style={[
                    styles.summaryCareReflection,
                    { color: theme.secondaryText },
                  ]}
                >
                  {dynamicGrowthNote}
                </Text>
              </View>
            </Pressable>
          )}

          {/* SECTION 1.5 — Gentle Growth & Milestone Progress */}
          {!isPlayingStory && !isExploring && (
            <GardenProgressSection
              totalGrowthUnits={effectiveTotalGrowthUnits}
              careEventsCount={effectiveCareEvents.length}
              careGrowthUnits={effectiveCareGrowthUnits}
              timeGrowthUnits={effectiveTimeGrowthUnits}
              careEvents={effectiveCareEvents}
              foundationCalculation={garden.foundationCalculation}
            />
          )}

          {/* SECTION 2 — Recent Growth Reflection (Only when eligible event exists) */}
          {latestEvent && (
            <CouplySectionCard style={styles.reflectionCard}>
              <Text
                style={[
                  styles.reflectionHeading,
                  { color: theme.primaryText },
                ]}
              >
                Something new in your garden
              </Text>
              <Text
                style={[
                  styles.reflectionSubtext,
                  { color: theme.secondaryText },
                ]}
              >
                {latestEvent.subtext}
              </Text>
              <Text
                style={[
                  styles.reflectionReassurance,
                  { color: theme.mutedText },
                ]}
              >
                Nourishing your shared tree together.
              </Text>
            </CouplySectionCard>
          )}

          {/* SECTION 3 — About Your Garden (Grouped principles without scorecards/counts) */}
          <CouplySectionCard variant="muted" style={styles.aboutCard}>
            <Text
              style={[styles.aboutHeading, { color: theme.primaryText }]}
            >
              About your garden
            </Text>

            <View style={styles.aboutList}>
              <View style={styles.aboutRow}>
                <View
                  style={[
                    styles.bulletDot,
                    { backgroundColor: theme.primaryAccent },
                  ]}
                />
                <Text
                  style={[styles.aboutRowText, { color: theme.secondaryText }]}
                >
                  Time gives the garden steady roots.
                </Text>
              </View>

              <View style={styles.aboutRow}>
                <View
                  style={[
                    styles.bulletDot,
                    { backgroundColor: theme.status.celebration.text },
                  ]}
                />
                <Text
                  style={[styles.aboutRowText, { color: theme.secondaryText }]}
                >
                  Shared good moments bring fresh growth, buds, and quiet abundance.
                </Text>
              </View>

              <View style={styles.aboutRow}>
                <View
                  style={[
                    styles.bulletDot,
                    { backgroundColor: theme.status.reconnected.text },
                  ]}
                />
                <Text
                  style={[styles.aboutRowText, { color: theme.secondaryText }]}
                >
                  Reconnection may open blossoms.
                </Text>
              </View>

              <View style={styles.aboutRow}>
                <View
                  style={[
                    styles.bulletDot,
                    { backgroundColor: theme.primaryAccent },
                  ]}
                />
                <Text
                  style={[styles.aboutRowText, { color: theme.secondaryText }]}
                >
                  Meaningful dates add lasting details.
                </Text>
              </View>

              <View style={styles.aboutRow}>
                <View
                  style={[
                    styles.bulletDot,
                    { backgroundColor: theme.secondaryText },
                  ]}
                />
                <Text
                  style={[styles.aboutRowText, { color: theme.secondaryText }]}
                >
                  There is no streak to maintain.
                </Text>
              </View>

              <View style={styles.aboutRow}>
                <View
                  style={[
                    styles.bulletDot,
                    { backgroundColor: theme.secondaryText },
                  ]}
                />
                <Text
                  style={[styles.aboutRowText, { color: theme.secondaryText }]}
                >
                  The garden never loses what it has grown.
                </Text>
              </View>

              <View style={styles.aboutRow}>
                <View
                  style={[
                    styles.bulletDot,
                    { backgroundColor: theme.secondaryText },
                  ]}
                />
                <Text
                  style={[styles.aboutRowText, { color: theme.secondaryText }]}
                >
                  Private reflections and everyday chores never affect it.
                </Text>
              </View>
            </View>

            <View
              style={[
                styles.privacyDivider,
                { backgroundColor: theme.borderSoft },
              ]}
            />

            <Text
              style={[styles.privacyNote, { color: theme.mutedText }]}
            >
              A private sanctuary for two. Identical on both screens.
            </Text>
          </CouplySectionCard>
        </View>
      </ScrollView>
    </CouplyPage>
  );
}

const styles = StyleSheet.create({
  pageContent: {
    paddingHorizontal: 0,
  },
  scrollContainer: {
    paddingHorizontal: tokens.layout.pagePaddingStandard,
    paddingBottom: 48,
    alignItems: "center",
  },
  mainColumn: {
    width: "100%",
    maxWidth: tokens.layout.appShell,
    gap: 20,
  },
  loadingWrapper: {
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 80,
    gap: 16,
  },
  loadingNotice: {
    fontSize: tokens.typeScale.bodyLarge,
  },
  emptyStateCard: {
    marginTop: 24,
  },
  noticeBanner: {
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderRadius: 16,
    borderWidth: 1,
    marginBottom: 12,
    alignItems: "center",
  },
  noticeText: {
    fontSize: tokens.typeScale.body,
    fontWeight: "600",
    textAlign: "center",
  },
  gardenHero: {
    width: "100%",
    borderRadius: 24,
    borderWidth: 1,
    overflow: "hidden",
    shadowColor: "#2D1F33",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.08,
    shadowRadius: 16,
    elevation: 3,
  },
  heroVisualizer: {
    borderBottomLeftRadius: 0,
    borderBottomRightRadius: 0,
    shadowOpacity: 0,
    elevation: 0,
  },
  gardenToolbar: {
    width: "100%",
    flexDirection: "row",
    justifyContent: "flex-end",
    alignItems: "center",
    marginBottom: -4,
    gap: 8,
  },
  playStoryButton: {
    minWidth: 44,
    minHeight: 44,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 22,
    borderWidth: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 4,
    elevation: 2,
  },
  playStoryButtonPressed: {
    opacity: 0.8,
    transform: [{ scale: 0.98 }],
  },
  playStoryIcon: {
    fontSize: 12,
    fontWeight: "700",
  },
  playStoryLabel: {
    fontSize: tokens.typeScale.caption,
    fontWeight: "600",
    letterSpacing: 0.2,
  },
  gardenSummary: {
    position: "relative",
    zIndex: 2,
    width: "100%",
    opacity: 1,
    borderTopWidth: 1,
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 18,
    gap: 6,
  },
  summaryTopRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
    marginBottom: 2,
  },
  summaryStageTitle: {
    fontSize: tokens.typeScale.sectionTitle,
    fontWeight: "700",
    letterSpacing: -0.2,
  },
  statusPill: {
    paddingHorizontal: 10,
    paddingVertical: 3.5,
    borderRadius: 12,
    borderWidth: 1,
  },
  statusPillText: {
    fontSize: tokens.typeScale.overline,
    fontWeight: "600",
    letterSpacing: 0.2,
  },
  summarySupportingCopy: {
    fontSize: tokens.typeScale.body,
    fontWeight: "500",
    lineHeight: 20,
  },
  summaryCareReflection: {
    fontSize: tokens.typeScale.caption,
    fontWeight: "400",
    lineHeight: 18,
  },
  reflectionCard: {
    padding: 18,
    gap: 6,
    borderRadius: 20,
  },
  reflectionHeading: {
    fontSize: tokens.typeScale.sectionTitle,
    fontWeight: "600",
  },
  reflectionSubtext: {
    fontSize: tokens.typeScale.bodyLarge,
    lineHeight: 22,
  },
  reflectionReassurance: {
    fontSize: tokens.typeScale.caption,
    fontStyle: "italic",
    marginTop: 4,
  },
  aboutCard: {
    padding: 20,
    gap: 14,
    borderRadius: 20,
  },
  aboutHeading: {
    fontSize: tokens.typeScale.sectionTitle,
    fontWeight: "600",
  },
  aboutList: {
    gap: 10,
  },
  aboutRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  bulletDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    flexShrink: 0,
  },
  aboutRowText: {
    fontSize: tokens.typeScale.body,
    lineHeight: 20,
    flex: 1,
  },
  privacyDivider: {
    height: 1,
    width: "100%",
    marginVertical: 2,
  },
  privacyNote: {
    fontSize: tokens.typeScale.caption,
    fontStyle: "italic",
    textAlign: "center",
  },
  unseenDiscoveryCard: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderRadius: 14,
    borderWidth: 1,
    gap: 10,
  },
  unseenDiscoveryTextCol: {
    flex: 1,
    gap: 2,
  },
  unseenDiscoveryTitle: {
    fontSize: 13,
    fontWeight: "700",
  },
  unseenDiscoverySubtitle: {
    fontSize: 12,
    lineHeight: 16,
  },
  unseenDiscoveryCta: {
    fontSize: 13,
    fontWeight: "700",
  },
});
