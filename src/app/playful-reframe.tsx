import {
  CouplyHeader,
  CouplyPrimaryButton,
  CouplyQuietButton,
  CouplySectionCard,
} from "@/components/CouplyUI";
import { getThemedTokens } from "@/components/couply-tokens";
import { GifRecommendationPanel, MockVisual } from "@/components/GifRecommendationPanel";
import { useChallengePreview } from "@/context/ChallengePreviewContext";
import { ThemeColors, useTheme } from "@/context/ThemeContext";
import { setDraftPrivateReflectionNote } from "@/lib/draft-reflection-store";
import { assessGifDiscoverySafety } from "@/lib/gif-discovery";
import { useRouter } from "expo-router";
import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

type SampleKey = "coffee_mug" | "socks" | "directions";
type ConsentChoice = "try" | "not_today";

interface IrritationPreset {
  key: SampleKey;
  label: string;
  emoji: string;
  canonicalText: string;
}

const SAMPLE_IRRITATIONS: IrritationPreset[] = [
  {
    key: "coffee_mug",
    label: "The unwashed coffee mug",
    emoji: "☕",
    canonicalText: "The unwashed coffee mug left on the table",
  },
  {
    key: "socks",
    label: "The disappearing socks",
    emoji: "🧦",
    canonicalText: "The disappearing socks missing their pair",
  },
  {
    key: "directions",
    label: "The direction debate",
    emoji: "🧭",
    canonicalText: "The direction debate and taking scenic routes",
  },
];

export default function PlayfulReframeScreen() {
  const router = useRouter();
  const { theme } = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const themedTokens = useMemo(() => getThemedTokens(theme), [theme]);
  const { setGifDiscoveryDraft, selectedGif, setSelectedGif } = useChallengePreview();

  const [selectedSampleKey, setSelectedSampleKey] =
    useState<SampleKey | null>(null);
  const [customText, setCustomText] = useState("");
  const [submittedExpression, setSubmittedExpression] = useState<string>("");
  const [consentChoice, setConsentChoice] = useState<ConsentChoice>("try");
  const [isLoadingGifs, setIsLoadingGifs] = useState(false);

  const scrollViewRef = useRef<ScrollView>(null);
  const textInputRef = useRef<TextInput>(null);
  const loadingTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    setSelectedGif(null);
    return () => {
      if (loadingTimerRef.current) clearTimeout(loadingTimerRef.current);
    };
  }, [setSelectedGif]);

  const isCustomActive = customText.trim().length > 0;
  const currentPreset = selectedSampleKey
    ? SAMPLE_IRRITATIONS.find((item) => item.key === selectedSampleKey) ?? null
    : null;

  const activeInputText = isCustomActive
    ? customText.trim()
    : currentPreset?.canonicalText ?? "";

  const hasSubmitted = submittedExpression.length > 0;
  const isStale = hasSubmitted && submittedExpression !== activeInputText;
  const stage2Safety = useMemo(
    () =>
      hasSubmitted
        ? assessGifDiscoverySafety(submittedExpression)
        : { eligible: true, reason: null },
    [hasSubmitted, submittedExpression],
  );

  function triggerGifRefresh(nextExpression: string) {
    if (loadingTimerRef.current) clearTimeout(loadingTimerRef.current);
    setSelectedGif(null);
    setConsentChoice("try");
    setSubmittedExpression(nextExpression);
    setIsLoadingGifs(true);
    loadingTimerRef.current = setTimeout(() => {
      setIsLoadingGifs(false);
    }, 60);
  }

  function handleFocusAndEditDescription() {
    setSelectedGif(null);
    if (!isCustomActive && currentPreset?.canonicalText) {
      setCustomText(currentPreset.canonicalText);
    }
    setTimeout(() => {
      scrollViewRef.current?.scrollTo({ y: 180, animated: true });
      textInputRef.current?.focus();
    }, 100);
  }

  function handleProceedToGifRecommendations() {
    if (!activeInputText) return;
    triggerGifRefresh(activeInputText);
  }

  function getStarterIdea(): string {
    if (isCustomActive) {
      return "Take a five-minute quiet pause together";
    }
    switch (selectedSampleKey) {
      case "coffee_mug":
        return "Have a tea or coffee together";
      case "socks":
        return "Find one matching pair together";
      case "directions":
        return "Take a five-minute walking reset";
      default:
        return "Take a five-minute quiet pause together";
    }
  }

  function handleContinueToChallenge(withGif: boolean) {
    if (!withGif) setSelectedGif(null);
    const idea = getStarterIdea();
    setGifDiscoveryDraft({
      expression: submittedExpression,
      challengeIdea: idea,
      topicKey: isCustomActive ? "other" : (selectedSampleKey ?? "other"),
      customTopicLabel: isCustomActive ? customText.trim().slice(0, 60) : undefined,
    });
    router.push({
      pathname: "/make-challenge-preview",
      params: {
        idea,
        participant: "partner",
        source: "gif-discovery",
        origin: "playful-reframe",
        topicKey: isCustomActive ? "other" : (selectedSampleKey ?? "other"),
        customTopicLabel: isCustomActive ? customText.trim().slice(0, 60) : undefined,
      },
    } as any);
  }

  function handleReturnToRhythm() {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace("/home");
    }
  }

  function handleRecordFrictionMoment() {
    const note = isCustomActive
      ? customText.trim()
      : currentPreset?.canonicalText ?? "";
    setDraftPrivateReflectionNote(note || null);
    router.push({
      pathname: "/record-moment",
      params: {
        type: "friction",
        visibility: "mine",
      },
    });
  }

  return (
    <SafeAreaView style={styles.safeArea} edges={["top", "left", "right"]}>
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        style={{ flex: 1 }}
      >
        <ScrollView
          ref={scrollViewRef}
          contentContainerStyle={[
            styles.scrollContent,
            { flexGrow: 1, paddingBottom: 110 },
          ]}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.column}>
            <CouplyHeader
              title="Playful reframe"
              subtitle="A lighthearted way to look at a small everyday irritation."
              onBack={handleReturnToRhythm}
              backLabel="‹ Back"
            />

            <CouplySectionCard variant="muted" style={styles.privacyCard}>
              <View style={styles.privacyRow}>
                <Text style={styles.privacyIcon}>🔒</Text>
                <View style={styles.privacyTextGroup}>
                  <Text style={styles.privacyHeading}>Private space</Text>
                  <Text style={styles.privacyBody}>
                    This starts privately. Nothing is saved or shared unless you
                    choose to share a tiny challenge.
                  </Text>
                </View>
              </View>
            </CouplySectionCard>

            {/* STAGE 1: Describe it your way */}
            <CouplySectionCard style={styles.stageCard}>
              <Text style={styles.stageNumber}>STAGE 1 OF 3</Text>
              <Text style={styles.stageTitle}>Describe it your way</Text>
              <Text style={styles.stageSubtitle}>
                Pick a classic everyday scenario or describe your own in words.
              </Text>

              <View style={styles.presetOptionsGrid}>
                {SAMPLE_IRRITATIONS.map((preset) => {
                  const isSelected =
                    !isCustomActive && selectedSampleKey === preset.key;
                  return (
                    <Pressable
                      key={preset.key}
                      style={[
                        styles.presetChip,
                        isSelected && styles.presetChipSelected,
                      ]}
                      onPress={() => {
                        setCustomText("");
                        setSelectedSampleKey(preset.key);
                        setSelectedGif(null);
                      }}
                      accessibilityRole="button"
                      accessibilityState={{ selected: isSelected }}
                      accessibilityLabel={preset.label}
                    >
                      <Text style={styles.presetChipEmoji}>{preset.emoji}</Text>
                      <Text
                        style={[
                          styles.presetChipText,
                          isSelected && styles.presetChipTextSelected,
                        ]}
                        numberOfLines={1}
                      >
                        {preset.label}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>

              <View style={styles.customTextWrapper}>
                <Text style={styles.customTextLabel}>
                  Or describe it your way
                </Text>
                <TextInput
                  ref={textInputRef}
                  style={styles.textInput}
                  value={customText}
                  onChangeText={(text) => {
                    setCustomText(text);
                    setSelectedGif(null);
                  }}
                  placeholder="What happened? (e.g. shoes left in the hallway)"
                  placeholderTextColor={themedTokens.colors.textMuted}
                  multiline
                />
                <Text style={styles.customHelperText}>
                  Preview only — this raw text is never shared.
                </Text>
              </View>

              <View style={styles.stage1ContinueWrapper}>
                <CouplyPrimaryButton
                  label={
                    isLoadingGifs
                      ? "Finding matching GIFs…"
                      : !hasSubmitted || isStale
                      ? "Find matching GIFs"
                      : "See GIF recommendations"
                  }
                  onPress={handleProceedToGifRecommendations}
                  disabled={isLoadingGifs || activeInputText.length === 0}
                  style={styles.stage1ContinueButton}
                />
              </View>
            </CouplySectionCard>

            {/* STAGE 2: Find a lighter angle */}
            {hasSubmitted && (
            <CouplySectionCard style={styles.stageCard}>
              <Text style={styles.stageNumber}>STAGE 2 OF 3</Text>
              <Text style={styles.stageTitle}>
                {!isStale && !stage2Safety.eligible
                  ? "A safe, respectful pause"
                  : "Find a lighter angle"}
              </Text>
              <Text style={styles.stageSubtitle}>
                {!isStale && !stage2Safety.eligible
                  ? "Some moments deserve quiet reflection rather than humor."
                  : "Tap a suggested keyword, search KLIPY, or pick a GIF below."}
              </Text>
              {!isStale && (
                <View style={styles.expressionReminder}>
                  <Text style={styles.expressionReminderText} numberOfLines={2}>
                    “{submittedExpression}”
                  </Text>
                </View>
              )}

              {consentChoice === "not_today" ? (
                <View style={styles.notTodayWrapper}>
                  <Text style={styles.notTodayTitle}>
                    That is completely okay. You can keep this thought to
                    yourself.
                  </Text>
                  <Text style={styles.notTodayBody}>
                    Not every moment needs a lighter visual. Giving yourself
                    space and honoring your feeling is always valid.
                  </Text>
                  <View style={styles.notTodayActionsRow}>
                    <CouplyQuietButton
                      label="That is enough for now"
                      onPress={handleReturnToRhythm}
                      variant="soft"
                      style={styles.notTodayButton}
                    />
                    <CouplyQuietButton
                      label="Back to GIF recommendations"
                      onPress={() => setConsentChoice("try")}
                      variant="soft"
                      style={styles.notTodayButton}
                    />
                  </View>
                </View>
              ) : isStale ? (
                <View style={styles.staleNoticeCard}>
                  <Text style={styles.staleNoticeText}>
                    Tap “Find matching GIFs” above to load fresh recommendations
                    for your updated description.
                  </Text>
                </View>
              ) : (
                <>
                  <GifRecommendationPanel
                    expression={submittedExpression}
                    selectedGif={selectedGif}
                    onSelectGif={setSelectedGif}
                    isLoading={isLoadingGifs}
                    onEditReflection={handleFocusAndEditDescription}
                    onRecordFrictionMoment={handleRecordFrictionMoment}
                    onExploreMore={(activeQuery) => {
                      setGifDiscoveryDraft({
                        expression: submittedExpression,
                        challengeIdea: getStarterIdea(),
                        topicKey: isCustomActive ? "other" : (selectedSampleKey ?? "other"),
                        customTopicLabel: isCustomActive
                          ? customText.trim().slice(0, 60)
                          : undefined,
                        initialSearchQuery: activeQuery,
                      });
                      router.push("/gif-discovery" as any);
                    }}
                  />

                  <View style={styles.careDividerBlock}>
                    <View style={styles.careDividerLine} />
                    <Text style={styles.careDividerCaption}>
                      Or choose a different kind of care
                    </Text>
                    <View style={styles.careDividerLine} />
                  </View>

                  <Pressable
                    style={({ pressed }) => [
                      styles.alternativeCard,
                      pressed && styles.alternativeCardPressed,
                    ]}
                    onPress={handleRecordFrictionMoment}
                    accessibilityRole="button"
                    accessibilityLabel="Record this as a friction moment instead"
                  >
                    <Text style={styles.alternativeOverline}>
                      A DIFFERENT NEXT STEP
                    </Text>
                    <Text style={styles.alternativeHeading}>
                      This feels bigger than a reframe
                    </Text>
                    <Text style={styles.alternativeBody}>
                      Record what happened privately, then decide yourself whether
                      it belongs in Our Space.
                    </Text>
                    <View style={styles.alternativeActionRow}>
                      <View style={styles.alternativeQuietButton}>
                        <Text style={styles.alternativeQuietButtonText}>
                          Record a friction moment
                        </Text>
                      </View>
                    </View>
                  </Pressable>

                  <CouplyQuietButton
                    label="Not today"
                    onPress={() => {
                      setConsentChoice("not_today");
                      setSelectedGif(null);
                    }}
                    variant="soft"
                    style={styles.notTodayConsentButton}
                  />
                </>
              )}
            </CouplySectionCard>
            )}

            {/* STAGE 3: Continue to tiny challenge */}
            {hasSubmitted &&
              consentChoice === "try" &&
              !isStale &&
              !isLoadingGifs &&
              stage2Safety.eligible && (
                <CouplySectionCard variant="lilac" style={styles.stageCard}>
                  <Text style={styles.stageNumberLilac}>STAGE 3 OF 3</Text>
                  <Text style={styles.stageTitle}>What would help next?</Text>

                  {selectedGif && (
                    <View style={styles.selectedGifPreviewCard}>
                      <MockVisual gif={selectedGif} styles={styles} />
                      <View style={styles.selectedGifPreviewCopy}>
                        <Text style={styles.selectedGifPreviewHeading}>
                          Selected GIF
                        </Text>
                        <Text style={styles.selectedGifPreviewTitle}>
                          {selectedGif.title}
                        </Text>
                        <Text style={styles.selectedGifPreviewCaption}>
                          {selectedGif.caption}
                        </Text>
                      </View>
                      <Pressable
                        onPress={() => setSelectedGif(null)}
                        accessibilityRole="button"
                        accessibilityLabel="Remove selected GIF"
                        style={styles.removeGifButton}
                      >
                        <Text style={styles.removeGifText}>Remove</Text>
                      </Pressable>
                    </View>
                  )}

                  <View style={styles.cautionNotice}>
                    <Text style={styles.cautionNoticeText}>
                      GIFs are optional. Your tiny challenge can be previewed,
                      shared, accepted, or completed with or without one.
                    </Text>
                  </View>

                  <View style={styles.outcomeActions}>
                    <CouplyPrimaryButton
                      label={
                        selectedGif
                          ? "Continue with this GIF"
                          : "Continue without a GIF"
                      }
                      onPress={() =>
                        handleContinueToChallenge(Boolean(selectedGif))
                      }
                      style={styles.primaryActionButton}
                    />
                    {selectedGif && (
                      <CouplyQuietButton
                        label="Continue without a GIF"
                        onPress={() => handleContinueToChallenge(false)}
                        variant="soft"
                        style={styles.quietActionButton}
                      />
                    )}
                    <CouplyQuietButton
                      label="That is enough for now"
                      onPress={handleReturnToRhythm}
                      variant="soft"
                      style={styles.quietActionButton}
                    />
                  </View>
                </CouplySectionCard>
              )}
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const createStyles = (theme: ThemeColors) => {
  const tokens = getThemedTokens(theme);
  return StyleSheet.create({
    safeArea: {
      flex: 1,
      backgroundColor: tokens.colors.pageBackground,
    },
    scrollContent: {
      paddingTop: tokens.spacing.md,
      paddingBottom: 48,
    },
    column: {
      maxWidth: tokens.layout.appShell,
      width: "100%",
      alignSelf: "center",
      gap: tokens.spacing.lg,
    },
    privacyCard: {
      paddingVertical: tokens.spacing.md,
      paddingHorizontal: tokens.spacing.lg,
    },
    privacyRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: tokens.spacing.md,
    },
    privacyIcon: {
      fontSize: 22,
    },
    privacyTextGroup: {
      flex: 1,
    },
    privacyHeading: {
      fontSize: tokens.typeScale.bodyLarge,
      fontWeight: "600",
      color: tokens.colors.text,
    },
    privacyBody: {
      fontSize: tokens.typeScale.body,
      color: tokens.colors.textSecondary,
      lineHeight: 18,
      marginTop: 2,
    },
    stageCard: {
      gap: tokens.spacing.md,
    },
    stageNumber: {
      fontSize: tokens.typeScale.overline,
      fontWeight: "700",
      letterSpacing: 0.6,
      color: tokens.colors.textMuted,
      textTransform: "uppercase",
    },
    stageNumberLilac: {
      fontSize: tokens.typeScale.overline,
      fontWeight: "700",
      letterSpacing: 0.6,
      color: tokens.colors.plum,
      textTransform: "uppercase",
    },
    stageTitle: {
      fontSize: tokens.typeScale.screenTitle - 10,
      fontWeight: "600",
      color: tokens.colors.text,
    },
    stageSubtitle: {
      fontSize: tokens.typeScale.bodyLarge,
      color: tokens.colors.textSecondary,
      lineHeight: 20,
    },
    presetOptionsGrid: {
      flexDirection: "row",
      flexWrap: "wrap",
      gap: tokens.spacing.sm,
      marginTop: 4,
    },
    presetChip: {
      flexDirection: "row",
      alignItems: "center",
      gap: 6,
      minHeight: 44,
      paddingVertical: tokens.spacing.sm,
      paddingHorizontal: tokens.spacing.md,
      borderRadius: tokens.radii.pill,
      borderWidth: 1,
      borderColor: tokens.colors.border,
      backgroundColor: tokens.colors.surface,
    },
    presetChipSelected: {
      borderColor: tokens.colors.plum,
      backgroundColor: tokens.colors.surfaceLilac,
    },
    presetChipEmoji: {
      fontSize: 16,
    },
    presetChipText: {
      fontSize: tokens.typeScale.body,
      color: tokens.colors.text,
    },
    presetChipTextSelected: {
      fontWeight: "600",
      color: tokens.colors.plum,
    },
    customTextWrapper: {
      marginTop: 8,
      gap: 6,
    },
    customTextLabel: {
      fontSize: tokens.typeScale.body,
      fontWeight: "500",
      color: tokens.colors.textSecondary,
    },
    textInput: {
      borderWidth: 1,
      borderColor: tokens.colors.border,
      borderRadius: tokens.radii.card,
      backgroundColor: tokens.colors.surface,
      paddingHorizontal: tokens.spacing.md,
      paddingVertical: 10,
      fontSize: tokens.typeScale.bodyLarge,
      color: tokens.colors.text,
      minHeight: 56,
      textAlignVertical: "top",
    },
    customHelperText: {
      fontSize: tokens.typeScale.caption,
      color: tokens.colors.textMuted,
    },
    stage1ContinueWrapper: {
      marginTop: 4,
    },
    stage1ContinueButton: {
      width: "100%",
    },
    expressionReminder: {
      backgroundColor: tokens.colors.surfaceMuted,
      borderRadius: tokens.radii.small,
      paddingHorizontal: tokens.spacing.md,
      paddingVertical: tokens.spacing.sm,
    },
    expressionReminderText: {
      fontSize: tokens.typeScale.body,
      fontStyle: "italic",
      color: tokens.colors.textSecondary,
      lineHeight: 18,
    },
    staleNoticeCard: {
      backgroundColor: tokens.colors.surfaceMuted,
      borderRadius: tokens.radii.card,
      padding: tokens.spacing.md,
      borderWidth: 1,
      borderColor: tokens.colors.borderSoft,
    },
    staleNoticeText: {
      fontSize: tokens.typeScale.body,
      color: tokens.colors.textSecondary,
      lineHeight: 19,
    },
    notTodayWrapper: {
      padding: 14,
      borderRadius: tokens.radii.card,
      backgroundColor: tokens.colors.surfaceMuted,
      gap: 8,
      marginTop: 6,
    },
    notTodayTitle: {
      fontSize: tokens.typeScale.bodyLarge,
      fontWeight: "600",
      color: tokens.colors.text,
    },
    notTodayBody: {
      fontSize: tokens.typeScale.body,
      color: tokens.colors.textSecondary,
      lineHeight: 18,
    },
    notTodayButton: {
      marginTop: 4,
      alignSelf: "flex-start",
    },
    notTodayConsentButton: {
      width: "100%",
      marginTop: 2,
    },
    notTodayActionsRow: {
      flexDirection: "row",
      flexWrap: "wrap",
      gap: 8,
      marginTop: 4,
    },
    careDividerBlock: {
      flexDirection: "row",
      alignItems: "center",
      gap: tokens.spacing.sm,
      marginVertical: tokens.spacing.xs,
    },
    careDividerLine: {
      flex: 1,
      height: 1,
      backgroundColor: tokens.colors.borderSoft,
    },
    careDividerCaption: {
      fontSize: tokens.typeScale.caption,
      fontWeight: "500",
      color: tokens.colors.textSecondary,
    },
    alternativeCard: {
      backgroundColor: tokens.colors.surfaceMuted,
      borderRadius: tokens.radii.card,
      borderWidth: 1,
      borderColor: tokens.colors.borderSoft,
      padding: tokens.spacing.md,
      gap: 6,
    },
    alternativeCardPressed: {
      backgroundColor: tokens.colors.surfaceLilac,
      borderColor: tokens.colors.border,
    },
    alternativeOverline: {
      fontSize: tokens.typeScale.overline,
      fontWeight: "700",
      letterSpacing: 0.6,
      color: tokens.colors.textMuted,
      textTransform: "uppercase",
    },
    alternativeHeading: {
      fontSize: tokens.typeScale.bodyLarge,
      fontWeight: "600",
      color: tokens.colors.text,
    },
    alternativeBody: {
      fontSize: tokens.typeScale.caption,
      color: tokens.colors.textSecondary,
      lineHeight: 18,
    },
    alternativeActionRow: {
      marginTop: 8,
      flexDirection: "row",
      gap: 8,
      alignItems: "stretch",
    },
    alternativeQuietButton: {
      flex: 1,
      minHeight: 44,
      justifyContent: "center",
      alignItems: "center",
      backgroundColor: tokens.colors.surface,
      borderWidth: 1,
      borderColor: tokens.colors.borderSoft,
      borderRadius: tokens.radii.small,
      paddingVertical: 8,
      paddingHorizontal: 12,
    },
    alternativeQuietButtonText: {
      fontSize: tokens.typeScale.body,
      fontWeight: "600",
      color: tokens.colors.plum,
      textAlign: "center",
    },
    selectedGifPreviewCard: {
      backgroundColor: tokens.colors.surface,
      borderRadius: tokens.radii.card,
      padding: tokens.spacing.md,
      borderWidth: 1,
      borderColor: tokens.colors.plum,
      flexDirection: "row",
      alignItems: "center",
      gap: 12,
    },
    mockVisual: {
      width: 64,
      height: 64,
      borderRadius: 12,
      alignItems: "center",
      justifyContent: "center",
      gap: 1,
    },
    mockEmoji: {
      fontSize: 28,
    },
    mockLabel: {
      fontSize: 7,
      color: "#5D4D63",
      fontWeight: "800",
      letterSpacing: 0.5,
    },
    selectedGifPreviewCopy: {
      flex: 1,
      gap: 2,
    },
    selectedGifPreviewHeading: {
      fontSize: tokens.typeScale.overline,
      fontWeight: "700",
      color: tokens.colors.plum,
      textTransform: "uppercase",
      letterSpacing: 0.5,
    },
    selectedGifPreviewTitle: {
      fontSize: tokens.typeScale.bodyLarge,
      fontWeight: "700",
      color: tokens.colors.text,
    },
    selectedGifPreviewCaption: {
      fontSize: tokens.typeScale.caption,
      color: tokens.colors.textSecondary,
    },
    removeGifButton: {
      paddingHorizontal: 8,
      paddingVertical: 6,
    },
    removeGifText: {
      fontSize: tokens.typeScale.caption,
      fontWeight: "700",
      color: tokens.colors.dangerText,
    },
    cautionNotice: {
      backgroundColor: tokens.colors.surfaceMuted,
      padding: 10,
      borderRadius: tokens.radii.small,
      borderLeftWidth: 3,
      borderLeftColor: tokens.colors.plum,
    },
    cautionNoticeText: {
      fontSize: tokens.typeScale.caption,
      color: tokens.colors.textSecondary,
      lineHeight: 17,
    },
    outcomeActions: {
      gap: 10,
      marginTop: 4,
    },
    primaryActionButton: {
      width: "100%",
    },
    quietActionButton: {
      width: "100%",
    },
  });
};
