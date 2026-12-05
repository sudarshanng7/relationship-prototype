import { CouplyPrimaryButton, CouplyQuietButton, CouplySectionCard } from "@/components/CouplyUI";
import { getThemedTokens } from "@/components/couply-tokens";
import { type ChallengeInvitationPreview } from "@/context/ChallengePreviewContext";
import { ThemeColors, useTheme } from "@/context/ThemeContext";
import {
  createLocalGifSearch,
  findMockGif,
  GENERAL_DISCOVERY,
  getAnnoyanceGifRecommendations,
  MOCK_GIFS,
  searchAnnoyanceGifs,
  type MockGif,
} from "@/lib/gif-discovery";
import React, { useMemo, useState } from "react";
import {
  ActivityIndicator,
  Image,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from "react-native";
import { useUserIdentity } from "@/context/UserIdentityContext";
import {
  buildPseudonymousCustomerId,
  fetchKlipyTrendingGifs,
  getGifProviderMode,
  searchKlipyGifs,
  type KlipyGifItem,
} from "@/lib/klipy-provider";

interface GifRecommendationPanelProps {
  expression: string;
  selectedGif: ChallengeInvitationPreview["gif"];
  onSelectGif: (gif: ChallengeInvitationPreview["gif"]) => void;
  isLoading?: boolean;
  onEditReflection?: () => void;
  onRecordFrictionMoment?: () => void;
  onUnsafeFallbackAction?: () => void;
  unsafeFallbackLabel?: string;
  onExploreMore?: (activeQuery: string) => void;
}

export function GifRecommendationPanel({
  expression,
  selectedGif,
  onSelectGif,
  isLoading = false,
  onEditReflection,
  onRecordFrictionMoment,
  onUnsafeFallbackAction,
  unsafeFallbackLabel = "Return to private reflection",
  onExploreMore,
}: GifRecommendationPanelProps) {
  const { theme } = useTheme();
  const { userId } = useUserIdentity();
  const { width } = useWindowDimensions();
  const isTwoColumn = width >= 350;
  const styles = useMemo(() => createStyles(theme), [theme]);
  const themedTokens = useMemo(() => getThemedTokens(theme), [theme]);
  const providerMode = useMemo(() => getGifProviderMode(), []);
  const customerId = useMemo(() => buildPseudonymousCustomerId(userId), [userId]);

  const search = useMemo(() => createLocalGifSearch(MOCK_GIFS, true), []);
  const searchAll = useMemo(
    () => createLocalGifSearch([...MOCK_GIFS, ...GENERAL_DISCOVERY]),
    [],
  );
  const discovery = useMemo(
    () => getAnnoyanceGifRecommendations(expression, search),
    [expression, search],
  );

  const [queryState, setQueryState] = useState<{
    expression: string;
    value: string;
  } | null>(null);
  const [manualResults, setManualResults] = useState<{
    expression: string;
    gifs: MockGif[];
  } | null>(null);
  const [previewGifState, setPreviewGifState] = useState<{
    expression: string;
    gif: MockGif;
  } | null>(null);

  const query =
    queryState?.expression === expression
      ? queryState.value
      : (discovery.queries[0] ?? "");
  const previewGif =
    previewGifState?.expression === expression ? previewGifState.gif : null;

  const suggestedKeywords = useMemo(
    () => discovery.queries.slice(0, 4),
    [discovery.queries],
  );
  const [isExpanded, setIsExpanded] = useState(true);
  const [klipyState, setKlipyState] = useState<{
    expression: string;
    query: string;
    items: KlipyGifItem[];
    loading: boolean;
    error: string | null;
    isManual: boolean;
  } | null>(null);
  const requestSeqRef = React.useRef(0);
  const abortRef = React.useRef<AbortController | null>(null);

  const primaryQuery = discovery.queries[0] ?? "";

  React.useEffect(() => {
    if (providerMode !== "klipy" || !discovery.safety.eligible || !primaryQuery) {
      return;
    }
    const seq = ++requestSeqRef.current;
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    void searchKlipyGifs(primaryQuery, {
      perPage: 5,
      customerId,
      signal: controller.signal,
    }).then((res) => {
      if (requestSeqRef.current !== seq) return;
      setKlipyState({
        expression,
        query: primaryQuery,
        items: res.items,
        loading: false,
        error: res.error,
        isManual: false,
      });
    });

    return () => {
      controller.abort();
    };
  }, [providerMode, expression, primaryQuery, discovery.safety.eligible, customerId]);

  const activeKlipy = klipyState?.expression === expression ? klipyState : null;
  const activeSearch =
    providerMode === "klipy"
      ? activeKlipy?.isManual
        ? activeKlipy
        : null
      : manualResults?.expression === expression
      ? manualResults
      : null;

  const toSelectableGif = (
    item: KlipyGifItem,
    searchQuery?: string
  ): MockGif & {
    slug?: string;
    mediaUrl?: string;
    previewUrl?: string;
    source?: "mock" | "klipy";
    searchQuery?: string;
  } => ({
    id: item.id,
    slug: item.slug,
    title: item.title,
    emoji: "🎞️",
    caption: "",
    color: "#EADCF2",
    tags: [],
    mediaUrl: item.mediaUrl,
    previewUrl: item.previewUrl,
    source: "klipy",
    searchQuery,
  });

  const klipyResults = (activeKlipy?.items ?? []).slice(0, 5).map((item) =>
    toSelectableGif(item, activeKlipy?.query),
  );
  const mockResults = (
    (manualResults?.expression === expression ? manualResults.gifs : discovery.gifs) ?? []
  ).slice(0, 5);
  const results: MockGif[] =
    providerMode === "klipy" ? klipyResults : mockResults;

  function runKlipySearch(searchText: string, isManual: boolean) {
    if (!discovery.safety.eligible) return;
    const trimmed = searchText.trim();
    if (!trimmed) return;
    const seq = ++requestSeqRef.current;
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setKlipyState({
      expression,
      query: trimmed,
      items: [],
      loading: true,
      error: null,
      isManual,
    });

    void searchKlipyGifs(trimmed, {
      perPage: 5,
      isManual,
      customerId,
      signal: controller.signal,
    }).then((res) => {
      if (requestSeqRef.current !== seq) return;
      setKlipyState({
        expression,
        query: trimmed,
        items: res.items,
        loading: false,
        error: res.error,
        isManual,
      });
    });
  }

  function runKlipyTrending() {
    if (!discovery.safety.eligible) return;
    const seq = ++requestSeqRef.current;
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setKlipyState({
      expression,
      query: "trending",
      items: [],
      loading: true,
      error: null,
      isManual: true,
    });

    void fetchKlipyTrendingGifs({
      perPage: 5,
      customerId,
      signal: controller.signal,
    }).then((res) => {
      if (requestSeqRef.current !== seq) return;
      setKlipyState({
        expression,
        query: "trending",
        items: res.items,
        loading: false,
        error: res.error,
        isManual: true,
      });
    });
  }

  function runSearch(searchText = query) {
    if (!discovery.safety.eligible) return;
    if (providerMode === "klipy") {
      runKlipySearch(searchText, true);
      return;
    }
    setManualResults({
      expression,
      gifs: searchAnnoyanceGifs(searchText, true, searchAll).slice(0, 5),
    });
  }

  function handleSelectKeyword(keyword: string) {
    if (!discovery.safety.eligible) return;
    setQueryState({ expression, value: keyword });
    setIsExpanded(true);
    runSearch(keyword);
  }

  const isKlipyAutoLoading =
    providerMode === "klipy" &&
    discovery.safety.eligible &&
    Boolean(primaryQuery) &&
    activeKlipy === null;

  if (isLoading || isKlipyAutoLoading || (providerMode === "klipy" && activeKlipy?.loading)) {
    return (
      <View style={styles.loadingWrapper}>
        <ActivityIndicator size="small" color={themedTokens.colors.plum} />
        <Text style={styles.loadingText}>Finding matching GIFs…</Text>
      </View>
    );
  }

  if (!discovery.safety.eligible) {
    return (
      <CouplySectionCard variant="muted" style={styles.unsafeCard}>
        <Text style={styles.sectionTitle}>Keep this moment private</Text>
        <Text style={styles.body}>{discovery.safety.reason}</Text>
        <View style={styles.unsafeActionsRow}>
          {onEditReflection && (
            <Pressable
              style={[styles.unsafeActionButton, styles.unsafeActionHalf]}
              onPress={onEditReflection}
              accessibilityRole="button"
            >
              <Text style={styles.unsafeActionText}>Edit my reflection</Text>
            </Pressable>
          )}
          {onRecordFrictionMoment ? (
            <Pressable
              style={[
                styles.unsafeActionButton,
                styles.unsafeActionHalf,
                styles.unsafeActionPrimary,
              ]}
              onPress={onRecordFrictionMoment}
              accessibilityRole="button"
            >
              <Text
                style={[styles.unsafeActionText, styles.unsafeActionPrimaryText]}
              >
                Continue anyway
              </Text>
            </Pressable>
          ) : (
            onUnsafeFallbackAction && (
              <CouplyPrimaryButton
                label={unsafeFallbackLabel}
                onPress={onUnsafeFallbackAction}
              />
            )
          )}
        </View>
      </CouplySectionCard>
    );
  }

  return (
    <View style={styles.container}>
      {/* 1. Suggested search keywords */}
      {suggestedKeywords.length > 0 && (
        <View style={styles.keywordsSection}>
          <Text style={styles.subSectionTitle}>Suggested search keywords</Text>
          <View style={styles.keywordsGrid}>
            {suggestedKeywords.map((keyword) => {
              const activeQuery =
                providerMode === "klipy"
                  ? activeKlipy?.query || primaryQuery
                  : activeSearch
                  ? query
                  : primaryQuery;
              const isSelectedKeyword =
                activeQuery.trim().toLowerCase() === keyword.trim().toLowerCase();
              return (
                <Pressable
                  key={keyword}
                  onPress={() => handleSelectKeyword(keyword)}
                  style={[
                    styles.keywordChip,
                    isSelectedKeyword && styles.keywordChipSelected,
                  ]}
                  accessibilityRole="button"
                  accessibilityState={{ selected: isSelectedKeyword }}
                >
                  <Text
                    style={[
                      styles.keywordChipText,
                      isSelectedKeyword && styles.keywordChipTextSelected,
                    ]}
                  >
                    {keyword}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>
      )}

      {/* 2. Progressive expandable GIF recommendation tile */}
      {results.length > 0 && (
        <Pressable
          onPress={() => setIsExpanded((prev) => !prev)}
          style={styles.galleryToggleTile}
          accessibilityRole="button"
          accessibilityState={{ expanded: isExpanded }}
          accessibilityLabel={
            isExpanded
              ? "Collapse GIF recommendations"
              : "Expand GIF recommendations"
          }
        >
          <View style={styles.galleryToggleLeft}>
            <Text style={styles.sectionTitle}>
              {activeSearch ? "Search results" : "Recommended GIFs"} ({results.length})
            </Text>
            {!isExpanded && (
              <View style={styles.thumbStrip}>
                {results.slice(0, 4).map((gif) => (
                  <View key={gif.id} style={styles.thumbWrap}>
                    <MockVisual gif={gif} styles={{ ...styles, mockVisual: styles.thumbVisual, mockEmoji: styles.thumbEmoji, mockLabel: styles.thumbLabel }} />
                  </View>
                ))}
              </View>
            )}
          </View>
          <Text style={styles.galleryToggleAction}>
            {isExpanded ? "Hide ▲" : "Show ▼"}
          </Text>
        </Pressable>
      )}

      {activeSearch && isExpanded && (
        <CouplyQuietButton
          label="Back to recommendations"
          onPress={() => {
            setManualResults(null);
            setQueryState(null);
            if (providerMode === "klipy" && primaryQuery) {
              runKlipySearch(primaryQuery, false);
            }
          }}
          variant="soft"
        />
      )}

      {providerMode === "klipy" && activeKlipy?.error && (
        <Text style={styles.emptyInline}>{activeKlipy.error}</Text>
      )}

      {!activeKlipy?.error && results.length === 0 && (
        <Text style={styles.emptyInline}>
          No matching GIFs yet. Try another search or continue without one.
        </Text>
      )}

      {!activeSearch &&
        results.length > 0 &&
        providerMode === "mock" &&
        discovery.status === "insufficient_relevant_results" && (
          <Text style={styles.emptyInline}>
            These are the matches we found. You can also try another search.
          </Text>
        )}

      {isExpanded && results.length > 0 && (
        <View style={isTwoColumn ? styles.resultsGrid : styles.resultsList}>
          {results.map((gif) => (
            <GifResultCard
              key={gif.id}
              gif={gif}
              isTwoColumn={isTwoColumn}
              selected={selectedGif?.id === gif.id}
              onPreview={() => setPreviewGifState({ expression, gif })}
              onSelect={() => {
                onSelectGif(gif);
                setPreviewGifState(null);
              }}
              styles={styles}
            />
          ))}
        </View>
      )}

      {selectedGif && (
        <View style={styles.selectedCard}>
          <MockVisual
            gif={findMockGif(selectedGif.id) ?? { ...selectedGif, tags: [] }}
            styles={styles}
          />
          <View style={styles.selectedCopy}>
            <Text style={styles.selectedTitle}>GIF selected</Text>
            <Text style={styles.body} numberOfLines={1}>{selectedGif.title}</Text>
          </View>
          <Pressable
            onPress={() => onSelectGif(null)}
            accessibilityRole="button"
            accessibilityLabel="Remove selected GIF"
            style={styles.removeButton}
          >
            <Text style={styles.removeText}>Remove</Text>
          </Pressable>
        </View>
      )}

      {onExploreMore && (
        <View style={styles.exploreMoreSection}>
          <Text style={styles.exploreMoreHint}>Haven’t found the right one?</Text>
          <CouplyQuietButton
            label="Explore more GIFs"
            variant="soft"
            onPress={() =>
              onExploreMore(
                providerMode === "klipy"
                  ? activeKlipy?.query || primaryQuery
                  : activeSearch
                  ? query
                  : primaryQuery,
              )
            }
          />
        </View>
      )}

      <Modal
        visible={Boolean(previewGif)}
        transparent
        animationType="fade"
        onRequestClose={() => setPreviewGifState(null)}
      >
        {previewGif && (
          <View style={styles.modalScrim}>
            <View style={styles.modalCard}>
              <Text style={styles.modalOverline}>
                {providerMode === "klipy" ? "KLIPY PREVIEW" : "LOCAL MOCK PREVIEW"}
              </Text>
              <MockVisual gif={previewGif} styles={styles} large />
              <Text style={styles.modalTitle}>{previewGif.title}</Text>
              <Text style={styles.body}>{previewGif.caption}</Text>
              <View style={styles.modalActions}>
                <Pressable
                  onPress={() => setPreviewGifState(null)}
                  style={styles.modalSecondary}
                  accessibilityRole="button"
                >
                  <Text style={styles.modalSecondaryText}>Close</Text>
                </Pressable>
                <Pressable
                  onPress={() => {
                    onSelectGif(previewGif);
                    setPreviewGifState(null);
                  }}
                  style={styles.modalPrimary}
                  accessibilityRole="button"
                >
                  <Text style={styles.modalPrimaryText}>Select GIF</Text>
                </Pressable>
              </View>
            </View>
          </View>
        )}
      </Modal>
    </View>
  );
}

function GifResultCard({
  gif,
  isTwoColumn,
  selected,
  onPreview,
  onSelect,
  styles,
}: {
  gif: MockGif;
  isTwoColumn: boolean;
  selected: boolean;
  onPreview: () => void;
  onSelect: () => void;
  styles: ReturnType<typeof createStyles>;
}) {
  return (
    <View
      style={[
        styles.resultCard,
        isTwoColumn && styles.resultCardGrid,
        selected && styles.resultCardSelected,
      ]}
    >
      <Pressable onPress={onPreview} accessibilityRole="button" accessibilityLabel={`Preview ${gif.title}`}>
        <MockVisual gif={gif} styles={styles} grid={isTwoColumn} />
      </Pressable>
      <View style={styles.resultCopy}>
        <Text style={styles.resultTitle} numberOfLines={1}>
          {gif.title}
        </Text>
        <View style={styles.resultActions}>
          <Pressable
            onPress={onPreview}
            style={styles.smallAction}
            accessibilityRole="button"
          >
            <Text style={styles.smallActionText}>Preview</Text>
          </Pressable>
          <Pressable
            onPress={onSelect}
            style={[styles.smallAction, styles.selectAction]}
            accessibilityRole="button"
            accessibilityState={{ selected }}
          >
            <Text style={styles.selectActionText}>
              {selected ? "Selected" : "Select"}
            </Text>
          </Pressable>
        </View>
      </View>
    </View>
  );
}

export function MockVisual({
  gif,
  styles,
  large = false,
  grid = false,
}: {
  gif: Pick<MockGif, "color" | "emoji"> & { mediaUrl?: string; previewUrl?: string };
  styles: {
    mockVisual: any;
    mockVisualGrid?: any;
    mockVisualLarge?: any;
    mockEmoji: any;
    mockEmojiLarge?: any;
    mockLabel: any;
  };
  large?: boolean;
  grid?: boolean;
}) {
  const [failedUri, setFailedUri] = useState<string | null>(null);
  const uri = large ? gif.mediaUrl || gif.previewUrl : gif.previewUrl || gif.mediaUrl;
  const mediaFailed = Boolean(uri && failedUri === uri);
  if (uri && !mediaFailed) {
    return (
      <Image
        source={{ uri }}
        style={[
          styles.mockVisual,
          grid && styles.mockVisualGrid,
          large && styles.mockVisualLarge,
        ]}
        resizeMode="cover"
        onError={() => setFailedUri(uri)}
      />
    );
  }
  return (
    <View
      style={[
        styles.mockVisual,
        { backgroundColor: gif.color },
        grid && styles.mockVisualGrid,
        large && styles.mockVisualLarge,
      ]}
    >
      <Text style={[styles.mockEmoji, large && styles.mockEmojiLarge]}>
        {gif.emoji}
      </Text>
      <Text style={styles.mockLabel}>
        {mediaFailed ? "GIF UNAVAILABLE" : "MOCK GIF"}
      </Text>
    </View>
  );
}

const createStyles = (theme: ThemeColors) => {
  const themedTokens = getThemedTokens(theme);
  return StyleSheet.create({
    container: { gap: 10 },
    loadingWrapper: {
      paddingVertical: themedTokens.spacing.lg,
      alignItems: "center",
      justifyContent: "center",
      gap: 8,
    },
    loadingText: {
      fontSize: themedTokens.typeScale.body,
      color: themedTokens.colors.plum,
      fontWeight: "500",
    },
    unsafeCard: { gap: 10 },
    unsafeActionsRow: {
      flexDirection: "row",
      gap: 8,
      marginTop: 4,
      alignItems: "stretch",
    },
    unsafeActionHalf: { flex: 1 },
    unsafeActionButton: {
      minHeight: 44,
      justifyContent: "center",
      alignItems: "center",
      backgroundColor: themedTokens.colors.surface,
      borderWidth: 1,
      borderColor: themedTokens.colors.borderSoft,
      borderRadius: themedTokens.radii.small,
      paddingVertical: 8,
      paddingHorizontal: 12,
    },
    unsafeActionPrimary: {
      backgroundColor: themedTokens.colors.plum,
      borderColor: themedTokens.colors.plum,
    },
    unsafeActionText: {
      fontSize: themedTokens.typeScale.body,
      fontWeight: "600",
      color: themedTokens.colors.plum,
      textAlign: "center",
    },
    unsafeActionPrimaryText: {
      color: themedTokens.colors.surface,
    },
    sectionTitle: {
      color: theme.primaryText,
      fontSize: 17,
      fontWeight: "700",
    },
    subSectionTitle: {
      color: theme.primaryText,
      fontSize: 14,
      fontWeight: "700",
    },
    resultsHeaderRow: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      gap: 8,
    },
    keywordsSection: { gap: 8, marginTop: 4 },
    keywordsGrid: {
      flexDirection: "row",
      flexWrap: "wrap",
      gap: 8,
    },
    keywordChip: {
      paddingVertical: 6,
      paddingHorizontal: 12,
      borderRadius: 999,
      borderWidth: 1,
      borderColor: theme.border,
      backgroundColor: theme.surface,
    },
    keywordChipSelected: {
      borderColor: theme.primaryAccent,
      backgroundColor: theme.secondarySurface,
    },
    keywordChipText: {
      color: theme.primaryText,
      fontSize: 12,
      fontWeight: "600",
    },
    keywordChipTextSelected: {
      color: theme.primaryAccent,
      fontWeight: "700",
    },
    manualSearchSection: { gap: 8, marginTop: 4 },
    body: {
      color: theme.secondaryText,
      fontSize: 13,
      lineHeight: 19,
    },
    emptyInline: {
      color: theme.secondaryText,
      fontSize: 13,
      lineHeight: 19,
      paddingVertical: 6,
    },
    searchRow: { flexDirection: "row", gap: 8 },
    searchInput: {
      flex: 1,
      minHeight: 46,
      borderWidth: 1,
      borderColor: theme.border,
      borderRadius: 12,
      paddingHorizontal: 12,
      color: theme.primaryText,
      backgroundColor: theme.surface,
    },
    searchButton: {
      backgroundColor: theme.primaryAccent,
      borderRadius: 12,
      minWidth: 76,
      alignItems: "center",
      justifyContent: "center",
      paddingHorizontal: 12,
    },
    searchButtonText: { color: "#fff", fontWeight: "700" },
    resultsList: { gap: 10 },
    resultsGrid: {
      flexDirection: "row",
      flexWrap: "wrap",
      gap: 10,
    },
    resultCard: {
      borderWidth: 1,
      borderColor: theme.borderSoft,
      borderRadius: 16,
      padding: 10,
      flexDirection: "row",
      gap: 12,
      backgroundColor: theme.surface,
    },
    resultCardGrid: {
      flexDirection: "column",
      width: "48%",
      flexGrow: 1,
      maxWidth: "49%",
      gap: 8,
      padding: 8,
    },
    resultCardSelected: {
      borderColor: theme.primaryAccent,
      backgroundColor: theme.secondarySurface,
    },
    mockVisual: {
      width: 76,
      height: 76,
      borderRadius: 12,
      alignItems: "center",
      justifyContent: "center",
      gap: 1,
    },
    mockVisualGrid: {
      width: "100%",
      height: 86,
      borderRadius: 12,
    },
    mockVisualLarge: { width: "100%", height: 220, borderRadius: 18 },
    mockEmoji: { fontSize: 31 },
    mockEmojiLarge: { fontSize: 76 },
    mockLabel: {
      fontSize: 8,
      color: "#5D4D63",
      fontWeight: "800",
      letterSpacing: 0.5,
    },
    resultCopy: { flex: 1, justifyContent: "center", gap: 4 },
    resultTitle: { color: theme.primaryText, fontSize: 14, fontWeight: "700" },
    resultActions: { flexDirection: "row", gap: 8, marginTop: 4 },
    smallAction: {
      paddingVertical: 6,
      paddingHorizontal: 10,
      borderRadius: 999,
      borderWidth: 1,
      borderColor: theme.border,
    },
    smallActionText: {
      color: theme.primaryAccent,
      fontWeight: "600",
      fontSize: 12,
    },
    selectAction: {
      backgroundColor: theme.primaryAccent,
      borderColor: theme.primaryAccent,
    },
    selectActionText: { color: "#fff", fontWeight: "700", fontSize: 12 },
    selectedCard: {
      borderWidth: 1,
      borderColor: theme.primaryAccent,
      borderRadius: 16,
      padding: 10,
      flexDirection: "row",
      gap: 10,
      alignItems: "center",
      backgroundColor: theme.secondarySurface,
    },
    selectedCopy: { flex: 1, gap: 4 },
    selectedTitle: { color: theme.primaryAccent, fontWeight: "700" },
    removeButton: { paddingHorizontal: 8, paddingVertical: 7 },
    removeText: {
      color: theme.status.error.text,
      fontSize: 12,
      fontWeight: "700",
    },
    exploreMoreSection: {
      gap: 6,
      marginTop: 4,
    },
    galleryToggleTile: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      paddingVertical: 10,
      paddingHorizontal: 12,
      borderRadius: 14,
      backgroundColor: theme.secondarySurface,
      gap: 10,
    },
    galleryToggleLeft: {
      flex: 1,
      gap: 6,
    },
    galleryToggleAction: {
      color: theme.primaryAccent,
      fontSize: 12,
      fontWeight: "700",
    },
    thumbStrip: {
      flexDirection: "row",
      gap: 6,
    },
    thumbWrap: {
      width: 32,
      height: 32,
      borderRadius: 8,
      overflow: "hidden",
    },
    thumbVisual: {
      width: 32,
      height: 32,
      borderRadius: 8,
      alignItems: "center",
      justifyContent: "center",
    },
    thumbEmoji: { fontSize: 16 },
    thumbLabel: { display: "none" },
    exploreMoreHint: {
      color: theme.secondaryText,
      fontSize: 13,
      textAlign: "center",
    },
    modalScrim: {
      flex: 1,
      backgroundColor: "rgba(28, 18, 33, 0.62)",
      justifyContent: "center",
      padding: 20,
    },
    modalCard: {
      width: "100%",
      maxWidth: 440,
      alignSelf: "center",
      backgroundColor: theme.surface,
      padding: 18,
      borderRadius: 22,
      gap: 12,
    },
    modalOverline: {
      color: theme.mutedText,
      fontSize: 10,
      fontWeight: "800",
      letterSpacing: 0.7,
    },
    modalTitle: { color: theme.primaryText, fontSize: 19, fontWeight: "700" },
    modalActions: {
      flexDirection: "row",
      justifyContent: "flex-end",
      gap: 10,
      marginTop: 6,
    },
    modalSecondary: {
      borderRadius: 999,
      borderWidth: 1,
      borderColor: theme.border,
      paddingVertical: 10,
      paddingHorizontal: 16,
    },
    modalSecondaryText: { color: theme.primaryAccent, fontWeight: "700" },
    modalPrimary: {
      borderRadius: 999,
      backgroundColor: theme.primaryAccent,
      paddingVertical: 10,
      paddingHorizontal: 16,
    },
    modalPrimaryText: { color: "#fff", fontWeight: "700" },
  });
};
