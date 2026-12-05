import {
  CouplyHeader,
  CouplyPrimaryButton,
  CouplyQuietButton,
  CouplySectionCard,
} from "@/components/CouplyUI";
import { getThemedTokens } from "@/components/couply-tokens";
import { MockVisual } from "@/components/GifRecommendationPanel";
import {
  useChallengePreview,
  type ChallengeInvitationPreview,
} from "@/context/ChallengePreviewContext";
import { useTheme, type ThemeColors } from "@/context/ThemeContext";
import { useUserIdentity } from "@/context/UserIdentityContext";
import {
  assessGifDiscoverySafety,
  createLocalGifSearch,
  GENERAL_DISCOVERY,
  MOCK_GIFS,
  searchLocalMockGifs,
  type MockGif,
} from "@/lib/gif-discovery";
import {
  buildPseudonymousCustomerId,
  fetchKlipyTrendingGifs,
  getGifProviderMode,
  searchKlipyGifs,
  type KlipyGifItem,
} from "@/lib/klipy-provider";
import { useRouter } from "expo-router";
import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  useWindowDimensions,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

type SelectableGif = MockGif | NonNullable<ChallengeInvitationPreview["gif"]>;

export default function GifDiscoveryScreen() {
  const router = useRouter();
  const { theme } = useTheme();
  const { userId } = useUserIdentity();
  const { width } = useWindowDimensions();
  const isTwoColumn = width >= 350;
  const styles = useMemo(() => createStyles(theme), [theme]);
  const themedTokens = useMemo(() => getThemedTokens(theme), [theme]);

  const { gifDiscoveryDraft, setSelectedGif } = useChallengePreview();
  const expression = gifDiscoveryDraft?.expression || "";
  const initialQuery = gifDiscoveryDraft?.initialSearchQuery || "";
  const providerMode = useMemo(() => getGifProviderMode(), []);
  const customerId = useMemo(() => buildPseudonymousCustomerId(userId), [userId]);

  const safety = useMemo(
    () => (expression ? assessGifDiscoverySafety(expression) : { eligible: true, reason: null }),
    [expression],
  );

  const [query, setQuery] = useState(initialQuery);
  const [items, setItems] = useState<SelectableGif[]>([]);
  const [hasSearched, setHasSearched] = useState(false);
  const [page, setPage] = useState(1);
  const [hasNext, setHasNext] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [previewGif, setPreviewGif] = useState<SelectableGif | null>(null);

  const requestSeqRef = useRef(0);
  const abortRef = useRef<AbortController | null>(null);

  function toSelectableKlipy(item: KlipyGifItem, searchQuery?: string): NonNullable<ChallengeInvitationPreview["gif"]> {
    return {
      id: item.id,
      slug: item.slug,
      title: item.title,
      emoji: "🎞️",
      caption: "",
      color: "#EADCF2",
      mediaUrl: item.mediaUrl,
      previewUrl: item.previewUrl,
      source: "klipy",
      searchQuery,
    };
  }

  async function loadPage(searchText: string, targetPage: number, append: boolean) {
    if (!safety.eligible) return;
    const trimmed = searchText.trim();
    setHasSearched(true);

    if (providerMode === "mock") {
      const pool = trimmed
        ? searchLocalMockGifs(trimmed, [...MOCK_GIFS, ...GENERAL_DISCOVERY])
        : [...MOCK_GIFS, ...GENERAL_DISCOVERY];
      const pageSize = 8;
      const start = (targetPage - 1) * pageSize;
      const slice = pool.slice(start, start + pageSize);
      setItems((prev) => (append ? [...prev, ...slice] : slice));
      setPage(targetPage);
      setHasNext(start + pageSize < pool.length);
      setError(null);
      return;
    }

    const seq = ++requestSeqRef.current;
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setIsLoading(true);
    setError(null);

    const res = trimmed
      ? await searchKlipyGifs(trimmed, {
          page: targetPage,
          perPage: 12,
          isManual: true,
          customerId,
          signal: controller.signal,
        })
      : await fetchKlipyTrendingGifs({
          page: targetPage,
          perPage: 12,
          isManual: true,
          customerId,
          signal: controller.signal,
        });

    if (requestSeqRef.current !== seq) return;
    setIsLoading(false);
    if (res.error) {
      setError(res.error);
      if (!append) setItems([]);
      return;
    }
    const mapped = res.items.map((item) => toSelectableKlipy(item, trimmed || "trending"));
    setItems((prev) => (append ? [...prev, ...mapped] : mapped));
    setPage(targetPage);
    setHasNext(Boolean(res.hasNext));
  }

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
    };
  }, []);

  function handleSelectAndContinue(gif: SelectableGif) {
    setSelectedGif(gif);
    setPreviewGif(null);
    const idea = gifDiscoveryDraft?.challengeIdea || "Take a small pause together";
    router.push({
      pathname: "/make-challenge-preview",
      params: {
        idea,
        participant: "partner",
        source: "gif-discovery",
        origin: "gif-discovery",
        topicKey: gifDiscoveryDraft?.topicKey || "other",
        customTopicLabel: gifDiscoveryDraft?.customTopicLabel,
      },
    } as any);
  }

  return (
    <SafeAreaView style={styles.safeArea} edges={["top", "left", "right"]}>
      <ScrollView
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.column}>
          <CouplyHeader
            title="Explore more GIFs"
            subtitle="Search directly or browse more options for your challenge."
            onBack={() => router.back()}
            backLabel="‹ Back"
          />

          {!safety.eligible ? (
            <CouplySectionCard variant="muted" style={styles.section}>
              <Text style={styles.sectionTitle}>Keep this moment private</Text>
              <Text style={styles.body}>{safety.reason}</Text>
              <CouplyPrimaryButton
                label="Return to private reflection"
                onPress={() => router.back()}
              />
            </CouplySectionCard>
          ) : (
            <CouplySectionCard style={styles.section}>
              <View style={styles.searchRow}>
                <View style={styles.searchInputWrap}>
                  <TextInput
                    value={query}
                    onChangeText={setQuery}
                    onSubmitEditing={() => void loadPage(query, 1, false)}
                    returnKeyType="search"
                    placeholder={
                      providerMode === "klipy"
                        ? "Search KLIPY"
                        : "Search the local mock collection"
                    }
                    placeholderTextColor={themedTokens.colors.textMuted}
                    style={styles.searchInput}
                    accessibilityLabel="Manual GIF search"
                  />
                  {query.length > 0 && (
                    <Pressable
                      onPress={() => {
                        abortRef.current?.abort();
                        setQuery("");
                        setItems([]);
                        setHasSearched(false);
                        setHasNext(false);
                        setError(null);
                      }}
                      style={styles.clearButton}
                      accessibilityRole="button"
                      accessibilityLabel="Clear search input"
                    >
                      <Text style={styles.clearButtonText}>✕</Text>
                    </Pressable>
                  )}
                </View>
                <Pressable
                  style={styles.searchButton}
                  onPress={() => void loadPage(query, 1, false)}
                  accessibilityRole="button"
                >
                  <Text style={styles.searchButtonText}>Search</Text>
                </Pressable>
              </View>

              <Text style={styles.privacyNote}>
                {providerMode === "klipy"
                  ? "GIF searches use KLIPY. Only your search terms are sent, never your private reflection."
                  : "Local mock discovery mode. No external requests are sent."}
              </Text>

              {isLoading && items.length === 0 && (
                <View style={styles.loadingWrapper}>
                  <ActivityIndicator size="small" color={themedTokens.colors.plum} />
                  <Text style={styles.loadingText}>Loading GIFs…</Text>
                </View>
              )}

              {error && <Text style={styles.emptyInline}>{error}</Text>}

              {!isLoading && !error && hasSearched && items.length === 0 && (
                <Text style={styles.emptyInline}>
                  No matching GIFs yet. Try another search or go back to continue without one.
                </Text>
              )}

              <View style={isTwoColumn ? styles.resultsGrid : styles.resultsList}>
                {items.map((gif) => (
                  <View
                    key={gif.id}
                    style={[
                      styles.resultCard,
                      isTwoColumn && styles.resultCardGrid,
                    ]}
                  >
                    <Pressable
                      onPress={() => setPreviewGif(gif)}
                      accessibilityRole="button"
                      accessibilityLabel={`Preview ${gif.title}`}
                    >
                      <MockVisual gif={gif} styles={styles} grid={isTwoColumn} />
                    </Pressable>
                    <Pressable
                      onPress={() => handleSelectAndContinue(gif)}
                      style={styles.selectButton}
                      accessibilityRole="button"
                      accessibilityLabel={`Select ${gif.title}`}
                    >
                      <Text style={styles.selectButtonText}>Select</Text>
                    </Pressable>
                  </View>
                ))}
              </View>

              {hasNext && !isLoading && (
                <CouplyQuietButton
                  label="Load more"
                  variant="soft"
                  onPress={() => void loadPage(query, page + 1, true)}
                />
              )}

              {isLoading && items.length > 0 && (
                <ActivityIndicator size="small" color={themedTokens.colors.plum} />
              )}
            </CouplySectionCard>
          )}
        </View>
      </ScrollView>

      <Modal
        visible={Boolean(previewGif)}
        transparent
        animationType="fade"
        onRequestClose={() => setPreviewGif(null)}
      >
        {previewGif && (
          <View style={styles.modalScrim}>
            <View style={styles.modalCard}>
              <Text style={styles.modalOverline}>
                {providerMode === "klipy" ? "KLIPY PREVIEW" : "LOCAL MOCK PREVIEW"}
              </Text>
              <MockVisual gif={previewGif} styles={styles} large />
              <Text style={styles.modalTitle}>{previewGif.title}</Text>
              <View style={styles.modalActions}>
                <Pressable
                  onPress={() => setPreviewGif(null)}
                  style={styles.modalSecondary}
                  accessibilityRole="button"
                >
                  <Text style={styles.modalSecondaryText}>Close</Text>
                </Pressable>
                <Pressable
                  onPress={() => handleSelectAndContinue(previewGif)}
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
    </SafeAreaView>
  );
}

const createStyles = (theme: ThemeColors) =>
  StyleSheet.create({
    safeArea: { flex: 1, backgroundColor: theme.pageBackground },
    content: { padding: 16, paddingBottom: 42, flexGrow: 1 },
    column: { width: "100%", maxWidth: 560, alignSelf: "center", gap: 14 },
    section: { gap: 12 },
    sectionTitle: { color: theme.primaryText, fontSize: 17, fontWeight: "700" },
    body: { color: theme.secondaryText, fontSize: 13, lineHeight: 19 },
    privacyNote: { color: theme.mutedText, fontSize: 12, lineHeight: 16 },
    searchRow: { flexDirection: "row", gap: 8, alignItems: "center" },
    searchInputWrap: {
      flex: 1,
      flexDirection: "row",
      alignItems: "center",
      minHeight: 46,
      borderWidth: 1,
      borderColor: theme.border,
      borderRadius: 12,
      backgroundColor: theme.surface,
      paddingRight: 6,
    },
    searchInput: {
      flex: 1,
      minHeight: 44,
      paddingHorizontal: 12,
      color: theme.primaryText,
    },
    clearButton: {
      paddingHorizontal: 8,
      paddingVertical: 6,
    },
    clearButtonText: { color: theme.mutedText, fontSize: 14, fontWeight: "700" },
    searchButton: {
      backgroundColor: theme.primaryAccent,
      borderRadius: 12,
      minHeight: 46,
      minWidth: 76,
      alignItems: "center",
      justifyContent: "center",
      paddingHorizontal: 12,
    },
    searchButtonText: { color: "#fff", fontWeight: "700" },
    loadingWrapper: {
      paddingVertical: 20,
      alignItems: "center",
      justifyContent: "center",
      gap: 8,
    },
    loadingText: { color: theme.primaryAccent, fontSize: 13, fontWeight: "600" },
    emptyInline: { color: theme.secondaryText, fontSize: 13, lineHeight: 19, paddingVertical: 6 },
    resultsList: { gap: 10 },
    resultsGrid: { flexDirection: "row", flexWrap: "wrap", gap: 10 },
    resultCard: {
      borderRadius: 14,
      padding: 6,
      gap: 8,
      backgroundColor: theme.secondarySurface,
    },
    resultCardGrid: {
      width: "48%",
      flexGrow: 1,
      maxWidth: "49%",
    },
    mockVisual: {
      width: 76,
      height: 76,
      borderRadius: 12,
      alignItems: "center",
      justifyContent: "center",
      gap: 1,
    },
    mockVisualGrid: { width: "100%", height: 96, borderRadius: 12 },
    mockVisualLarge: { width: "100%", height: 220, borderRadius: 18 },
    mockEmoji: { fontSize: 31 },
    mockEmojiLarge: { fontSize: 76 },
    mockLabel: { fontSize: 8, color: "#5D4D63", fontWeight: "800", letterSpacing: 0.5 },
    selectButton: {
      backgroundColor: theme.primaryAccent,
      borderRadius: 999,
      paddingVertical: 7,
      alignItems: "center",
    },
    selectButtonText: { color: "#fff", fontWeight: "700", fontSize: 12 },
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
    modalOverline: { color: theme.mutedText, fontSize: 10, fontWeight: "800", letterSpacing: 0.7 },
    modalTitle: { color: theme.primaryText, fontSize: 18, fontWeight: "700" },
    modalActions: { flexDirection: "row", justifyContent: "flex-end", gap: 10, marginTop: 6 },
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
