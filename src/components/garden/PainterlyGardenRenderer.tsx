/**
 * Purple Garden - Production Living Garden Renderer
 *
 * Unified production renderer component that respects:
 * - Local typed feature flag: "procedural" | "painterly_when_eligible"
 * - Decoupled GardenRenderPlan:
 *   - environmentRenderer: "painterly_backplate" (woodland backplate across all stages)
 *     or "procedural"
 *   - structureRenderer: "painterly_asset" (mature oak strictly for garden_in_bloom)
 *     or "procedural" (honest younger structural fallback for branching_out and earlier stages)
 * - Standard React Native Image layers inside camera-transformed parent View
 *   (guaranteed Expo Web and Native safety without native asset resolution method crashes).
 * - Deterministic Couple DNA: archetype, woodland tint, bounded transforms, and fauna variants.
 * - Restrained ambient living behavior: pauses on reduced motion, resting, or app backgrounding.
 * - Continuous exploration viewport cover without detached rectangular margin blocks.
 */

import React, { useEffect, useId, useMemo, useRef, useState } from "react";
import {
  AccessibilityInfo,
  Animated,
  AppState,
  AppStateStatus,
  Image as RNImage,
  StyleProp,
  StyleSheet,
  View,
  ViewStyle,
} from "react-native";
import { useTheme } from "@/context/ThemeContext";
import Svg, {
  Circle,
  Defs,
  Ellipse,
  G,
  Path,
  RadialGradient,
  Stop,
} from "react-native-svg";
import {
  type GardenCareEvent,
  type GardenCareSignals,
  type GeneratedGardenSVGScene,
  generateGardenSVGScene,
  getCareFeatureId,
  createOakLobedLeafD,
  createLeafVeinD,
} from "@/lib/garden-generator";
import {
  type Camera2D,
  type GardenCameraState,
  type GardenRendererMode,
  type GardenRenderPlan,
  type GardenWorld,
  type Viewport,
  type GardenAtmosphereTone,
  type GardenStructuralPresentation,
  CANONICAL_SCENE_BOUNDS,
  adaptCanonicalAnchorToPainterly,
  deriveAmbientLifeContract,
  derivePainterlyCoupleDNA,
  getGardenRendererMode,
  getGardenStructuralPresentation,
  isCanonicalBranchingAssetKey,
  isCanonicalMatureAssetKey,
  resolveCanonicalStageKey,
  resolveFeatureBoundsFromScene,
  resolveGardenRenderPlan,
  resolveStructuralOakPresentationGeometry,
  resolveTreePresentationTransform,
  resolveFeaturePresentationGeometry,
  isMatchingFeatureId,
  type TreeCompositionPresetName,
} from "@/lib/garden";
import {
  ProceduralGardenRenderer,
  type ProceduralGardenRendererProps,
} from "./ProceduralGardenRenderer";
import { PainterlyTreeStructure } from "./PainterlyTreeStructure";
import {
  buildBotanicalMemoryClusters,
  resolveParallelEcologicalDevelopment,
  resolveVisualLifecycleStage,
  resolveMvpFoundationMemoryMarkers,
  resolveMvpFoundationPresentation,
  resolveMvpFoundationUnits,
} from "@/lib/garden/stage-contracts";

// Production bundled painterly raster assets
const BACKPLATE_ASSET = require("../../../assets/garden/painterly/woodland-backplate-light-v1.png");

// Authentic woodland oak palette and tender spring reconnection flush tones
const OAK_FOLIAGE_PALETTE = {
  mutedWoodlandPrimary: "#56723D",
  mutedWoodlandTender: "#6A864D",
  mutedWoodlandDeep: "#435B2E",
  springFlushPrimary: "#7E9F45",
  springFlushTender: "#92B555",
  springFlushYoung: "#6B8B38",
};

/**
 * Generates curved lateral veins fanning toward oak leaf lobes alongside the midrib.
 */
function createOakSecondaryVeinsD(bx: number, by: number, tx: number, ty: number): string {
  const dx = tx - bx;
  const dy = ty - by;
  const dist = Math.hypot(dx, dy);
  if (dist < 4) return "";
  const ux = dx / dist;
  const uy = dy / dist;
  const px = -uy;
  const py = ux;
  const steps = [
    { t: 0.36, w: dist * 0.19 },
    { t: 0.58, w: dist * 0.25 },
    { t: 0.78, w: dist * 0.17 },
  ];
  return steps
    .map(({ t, w }) => {
      const mx = bx + dx * t;
      const my = by + dy * t;
      const lX = mx + (px * 0.72 + ux * 0.52) * w;
      const lY = my + (py * 0.72 + uy * 0.52) * w;
      const rX = mx + (-px * 0.72 + ux * 0.52) * w;
      const rY = my + (-py * 0.72 + uy * 0.52) * w;
      return `M ${mx.toFixed(1)},${my.toFixed(1)} L ${lX.toFixed(1)},${lY.toFixed(1)} M ${mx.toFixed(1)},${my.toFixed(1)} L ${rX.toFixed(1)},${rY.toFixed(1)}`;
    })
    .join(" ");
}

/**
 * Builds an undulating multi-lobe bryophyte moss cushion silhouette + textured tufts
 * (replaces flat overlapping circles with irregular organic botanical growth).
 */
function buildOrganicMossPaths(cx: number, cy: number, rx: number, ry: number) {
  const basePath = [
    `M ${(cx - rx * 0.96).toFixed(1)},${(cy + ry * 0.28).toFixed(1)}`,
    `C ${(cx - rx * 1.04).toFixed(1)},${(cy - ry * 0.18).toFixed(1)} ${(cx - rx * 0.78).toFixed(1)},${(cy - ry * 0.62).toFixed(1)} ${(cx - rx * 0.52).toFixed(1)},${(cy - ry * 0.56).toFixed(1)}`,
    `C ${(cx - rx * 0.36).toFixed(1)},${(cy - ry * 0.98).toFixed(1)} ${(cx - rx * 0.04).toFixed(1)},${(cy - ry * 1.02).toFixed(1)} ${(cx + rx * 0.14).toFixed(1)},${(cy - ry * 0.78).toFixed(1)}`,
    `C ${(cx + rx * 0.38).toFixed(1)},${(cy - ry * 0.94).toFixed(1)} ${(cx + rx * 0.72).toFixed(1)},${(cy - ry * 0.66).toFixed(1)} ${(cx + rx * 0.88).toFixed(1)},${(cy - ry * 0.24).toFixed(1)}`,
    `C ${(cx + rx * 1.04).toFixed(1)},${(cy + ry * 0.08).toFixed(1)} ${(cx + rx * 0.86).toFixed(1)},${(cy + ry * 0.54).toFixed(1)} ${(cx + rx * 0.42).toFixed(1)},${(cy + ry * 0.56).toFixed(1)}`,
    `Q ${cx.toFixed(1)},${(cy + ry * 0.72).toFixed(1)} ${(cx - rx * 0.48).toFixed(1)},${(cy + ry * 0.54).toFixed(1)}`,
    `Q ${(cx - rx * 0.84).toFixed(1)},${(cy + ry * 0.52).toFixed(1)} ${(cx - rx * 0.96).toFixed(1)},${(cy + ry * 0.28).toFixed(1)} Z`,
  ].join(" ");

  const midTuftPath = [
    `M ${(cx - rx * 0.64).toFixed(1)},${(cy + ry * 0.12).toFixed(1)}`,
    `C ${(cx - rx * 0.68).toFixed(1)},${(cy - ry * 0.34).toFixed(1)} ${(cx - rx * 0.34).toFixed(1)},${(cy - ry * 0.72).toFixed(1)} ${(cx - rx * 0.08).toFixed(1)},${(cy - ry * 0.56).toFixed(1)}`,
    `C ${(cx + rx * 0.14).toFixed(1)},${(cy - ry * 0.84).toFixed(1)} ${(cx + rx * 0.56).toFixed(1)},${(cy - ry * 0.52).toFixed(1)} ${(cx + rx * 0.66).toFixed(1)},${(cy - ry * 0.08).toFixed(1)}`,
    `Q ${(cx + rx * 0.42).toFixed(1)},${(cy + ry * 0.36).toFixed(1)} ${(cx - rx * 0.04).toFixed(1)},${(cy + ry * 0.30).toFixed(1)}`,
    `Q ${(cx - rx * 0.46).toFixed(1)},${(cy + ry * 0.34).toFixed(1)} ${(cx - rx * 0.64).toFixed(1)},${(cy + ry * 0.12).toFixed(1)} Z`,
  ].join(" ");

  const crownHighlightPath = [
    `M ${(cx - rx * 0.32).toFixed(1)},${(cy - ry * 0.20).toFixed(1)}`,
    `C ${(cx - rx * 0.22).toFixed(1)},${(cy - ry * 0.64).toFixed(1)} ${(cx + rx * 0.12).toFixed(1)},${(cy - ry * 0.68).toFixed(1)} ${(cx + rx * 0.28).toFixed(1)},${(cy - ry * 0.32).toFixed(1)}`,
    `Q ${(cx + rx * 0.06).toFixed(1)},${(cy - ry * 0.10).toFixed(1)} ${(cx - rx * 0.32).toFixed(1)},${(cy - ry * 0.20).toFixed(1)} Z`,
  ].join(" ");

  const crestSprigsPath = [
    `M ${(cx - rx * 0.26).toFixed(1)},${(cy - ry * 0.44).toFixed(1)} l -0.6,-1.1`,
    `M ${(cx - rx * 0.05).toFixed(1)},${(cy - ry * 0.56).toFixed(1)} l 0.2,-1.3`,
    `M ${(cx + rx * 0.16).toFixed(1)},${(cy - ry * 0.48).toFixed(1)} l 0.7,-1.1`,
    `M ${(cx + rx * 0.38).toFixed(1)},${(cy - ry * 0.30).toFixed(1)} l 0.8,-0.9`,
  ].join(" ");

  return { basePath, midTuftPath, crownHighlightPath, crestSprigsPath };
}

export interface PainterlyGardenRendererProps
  extends ProceduralGardenRendererProps {
  rendererMode?: GardenRendererMode;
  atmosphereTone?: GardenAtmosphereTone;
  presentation?: GardenStructuralPresentation;
  hideOverlays?: boolean;
  showWoodland?: boolean;
  cropPreset?: TreeCompositionPresetName;
  showGuides?: boolean;
  showFoliageProof?: boolean;
  highlightVariant?: "selection" | "new_growth";
  calibrationTransform?: {
    x?: number;
    y?: number;
    scale?: number;
    rotation?: number;
  };
}

export function PainterlyGardenRenderer({
  totalGrowthUnits,
  careGrowthUnits,
  timeGrowthUnits,
  seedString,
  isResting = false,
  compact = false,
  careSignals,
  careEvents,
  style,
  children,
  highlightFeatureId,
  world: worldProp,
  camera,
  viewport: viewportProp,
  exploreMode = false,
  rendererMode: modeProp,
  atmosphereTone: toneProp,
  presentation: presentationProp,
  hideOverlays = false,
  showWoodland = true,
  cropPreset = "middle_distance",
  showGuides = false,
  showFoliageProof,
  highlightVariant = "selection",
  calibrationTransform,
}: PainterlyGardenRendererProps) {
  const sceneId = useId().replace(/:/g, "_");
  const { effectiveTheme } = useTheme();

  // 1. Accessibility & App Lifecycle State
  const [isReduceMotion, setIsReduceMotion] = useState(false);
  const [isBackgrounded, setIsBackgrounded] = useState(false);
  const [containerViewport, setContainerViewport] = useState<Viewport>({
    width: compact ? 360 : 800,
    height: compact ? 188 : 500,
  });

  useEffect(() => {
    AccessibilityInfo.isReduceMotionEnabled()
      .then((enabled) => setIsReduceMotion(Boolean(enabled)))
      .catch(() => setIsReduceMotion(false));
    const subMotion = AccessibilityInfo.addEventListener(
      "reduceMotionChanged",
      (enabled) => setIsReduceMotion(Boolean(enabled))
    );
    const subAppState = AppState.addEventListener(
      "change",
      (state: AppStateStatus) => {
        setIsBackgrounded(state !== "active");
      }
    );
    return () => {
      if (typeof subMotion?.remove === "function") subMotion.remove();
      if (typeof subAppState?.remove === "function") subAppState.remove();
    };
  }, []);

  const visualLifecycle = useMemo(
    () => resolveVisualLifecycleStage(totalGrowthUnits),
    [totalGrowthUnits]
  );
  const lifecycleStage = visualLifecycle.visualStage;
  const parallelEcology = useMemo(
    () => resolveParallelEcologicalDevelopment(totalGrowthUnits, seedString),
    [totalGrowthUnits, seedString]
  );

  // 2. Stage Resolution & Production Render Plan
  const stageKey = useMemo(() => {
    if (totalGrowthUnits >= 100) {
      return lifecycleStage.canonicalStageKey;
    }
    return resolveCanonicalStageKey(totalGrowthUnits, careEvents?.length ?? 0);
  }, [totalGrowthUnits, careEvents, lifecycleStage.canonicalStageKey]);

  const mvpFoundationPresentation = useMemo(() => {
    const base = resolveMvpFoundationPresentation(
      typeof totalGrowthUnits === "number"
        ? totalGrowthUnits
        : careEvents && careEvents.length > 0
        ? careEvents
        : 0,
      careGrowthUnits,
      timeGrowthUnits
    );
    if (totalGrowthUnits >= 100) {
      return {
        ...base,
        subphaseKey: lifecycleStage.subphaseKey as any,
        levelProgress: lifecycleStage.stageProgress,
      };
    }
    return base;
  }, [totalGrowthUnits, careGrowthUnits, timeGrowthUnits, careEvents, lifecycleStage]);
  const mvpFoundationUnits = useMemo(
    () =>
      resolveMvpFoundationUnits(
        typeof totalGrowthUnits === "number"
          ? totalGrowthUnits
          : careEvents && careEvents.length > 0
          ? careEvents
          : 0,
        careGrowthUnits,
        timeGrowthUnits
      ),
    [totalGrowthUnits, careGrowthUnits, timeGrowthUnits, careEvents]
  );
  // Future canopy, habitat and mature-tree layers remain implemented but are
  // intentionally withheld from the bounded three-frame MVP journey.
  const showFutureCanopyLayers = false;
  const effectiveMarkerUnits =
    totalGrowthUnits > 100 ? totalGrowthUnits : mvpFoundationUnits;
  const foundationMemoryMarkers = useMemo(
    () =>
      resolveMvpFoundationMemoryMarkers(
        careEvents ?? [],
        seedString,
        effectiveMarkerUnits,
        totalGrowthUnits >= 100
          ? { stagePhase: lifecycleStage.visualAssetStage }
          : undefined
      ),
    [careEvents, seedString, effectiveMarkerUnits, totalGrowthUnits, lifecycleStage.visualAssetStage]
  );
  const botanicalClusters = useMemo(
    () =>
      foundationMemoryMarkers.length >= 25
        ? buildBotanicalMemoryClusters(foundationMemoryMarkers, { clusterRadiusPx: 24 })
        : [],
    [foundationMemoryMarkers]
  );

  const activeMode = modeProp ?? getGardenRendererMode();
  const isDev =
    typeof __DEV__ !== "undefined"
      ? Boolean(__DEV__)
      : process.env.NODE_ENV !== "production";

  const renderPlan: GardenRenderPlan = useMemo(() => {
    return resolveGardenRenderPlan({
      stageKey,
      rendererMode: activeMode,
      allowDevelopmentPreview: isDev,
      availableAssets: [
        "painterly-oak-mature-v1",
        "painterly-oak-structure-mature-v1",
        "painterly-oak-branching-v1",
      ],
    });
  }, [stageKey, activeMode, isDev]);

  // Calm living presentation tone resolution
  const presentation = useMemo(() => {
    if (presentationProp) return presentationProp;
    return getGardenStructuralPresentation(
      toneProp || "calm_light",
      stageKey,
      effectiveTheme
    );
  }, [presentationProp, toneProp, stageKey, effectiveTheme]);

  // --------------------------------------------------------------------------
  // PAINTERLY RENDERER HOOKS (always called unconditionally before any return)
  // --------------------------------------------------------------------------

  // 4. Deterministic Couple DNA & Ambient Life Contracts
  const coupleDNA = useMemo(
    () => derivePainterlyCoupleDNA(seedString),
    [seedString]
  );

  const ambientLife = useMemo(
    () =>
      deriveAmbientLifeContract({
        isResting,
        isReduceMotion,
        isBackgrounded,
        hasStream: false,
      }),
    [isResting, isReduceMotion, isBackgrounded]
  );

  // Subtle ambient canopy breathing loop
  const breathAnim = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (!ambientLife.motionAllowed) {
      breathAnim.setValue(0);
      return;
    }
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(breathAnim, {
          toValue: 1,
          duration: ambientLife.canopyBreathingPeriodMs / 2,
          useNativeDriver: true,
        }),
        Animated.timing(breathAnim, {
          toValue: 0,
          duration: ambientLife.canopyBreathingPeriodMs / 2,
          useNativeDriver: true,
        }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [ambientLife.motionAllowed, ambientLife.canopyBreathingPeriodMs]);

  // Interpolated gentle scale (0.996 to 1.004)
  const canopyBreathScale = breathAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [1.0, 1.0 + ambientLife.breathingAmplitudeScale],
  });

  // 5. Scene Generation for Botanical Parity
  const scene: GeneratedGardenSVGScene = useMemo(() => {
    return generateGardenSVGScene(
      seedString,
      totalGrowthUnits,
      careGrowthUnits,
      isResting,
      careSignals,
      effectiveTheme,
      careEvents
    );
  }, [
    seedString,
    totalGrowthUnits,
    careGrowthUnits,
    isResting,
    careSignals,
    effectiveTheme,
    careEvents,
  ]);

  // 5B. Unified Tree Presentation Transform
  const presentationTransform = useMemo(() => {
    return resolveTreePresentationTransform({
      cropPreset,
      calibrationTransform,
      coupleDNA,
    });
  }, [cropPreset, calibrationTransform, coupleDNA]);

  const highlightCoord = useMemo(() => {
    if (!highlightFeatureId) return null;
    const foundationMarker = foundationMemoryMarkers.find(
      (marker) =>
        marker.sourceId === highlightFeatureId ||
        marker.semanticKey === highlightFeatureId ||
        `earned:${marker.semanticKey}` === highlightFeatureId ||
        isMatchingFeatureId(
          highlightFeatureId,
          getCareFeatureId(marker.kind, marker.sourceId)
        )
    );
    if (foundationMarker) {
      let kind: "oak_leaf" | "acorn" | "moss" | "flower" | "light_mote" | "generic" = "generic";
      if (foundationMarker.visualKind === "sapling_leaf" || foundationMarker.visualKind === "woodland_leaf") {
        kind = "oak_leaf";
      } else if (foundationMarker.visualKind === "acorn") {
        kind = "acorn";
      } else if (foundationMarker.visualKind === "moss") {
        kind = "moss";
      } else if (foundationMarker.visualKind === "light_mote") {
        kind = "light_mote";
      }
      return {
        cx: foundationMarker.x,
        cy: foundationMarker.y,
        r: Math.min(7.0, Math.max(3.5, 3.8 * foundationMarker.scale)),
        kind,
        visualKind: foundationMarker.visualKind,
        rotation: foundationMarker.rotation,
        scale: foundationMarker.scale,
      };
    }

    if (
      highlightFeatureId === "tree-trunk" ||
      highlightFeatureId === "tree-root" ||
      highlightFeatureId === "planted_acorn"
    ) {
      const structuralGeom = resolveStructuralOakPresentationGeometry({
        stageKey,
        structuralAssetKey: renderPlan.structureAssetKey,
        subphaseKey: mvpFoundationPresentation.subphaseKey,
        foundationLevelProgress: mvpFoundationPresentation.levelProgress,
        mvpFoundationMemories: true,
        totalGrowthUnits,
        careGrowthUnits,
        timeGrowthUnits,
        careEvents,
        cropPreset,
        calibrationTransform,
        coupleDNA,
      });
      if (structuralGeom) {
        const anchor =
          highlightFeatureId === "tree-root"
            ? structuralGeom.worldRootAnchor
            : structuralGeom.worldAnchor;
        const bounds =
          highlightFeatureId === "tree-root"
            ? structuralGeom.worldRootBounds
            : structuralGeom.worldBounds;
        const radius = Math.max(
          4.0,
          Math.min(7.0, Math.max(bounds.width, bounds.height) * 0.55)
        );
        return {
          cx: anchor.x,
          cy: anchor.y,
          r: radius,
          kind:
            structuralGeom.subphaseKey === "planted_acorn"
              ? ("acorn" as const)
              : ("generic" as const),
          scale: Math.max(0.85, Math.min(1.25, bounds.width / 8)),
        };
      }
    }

    const baseBounds = resolveFeatureBoundsFromScene(scene, highlightFeatureId);
    if (!baseBounds) return null;

    // Resolve presentation geometry derived from semantic feature type
    let role = "blossom";
    let attachmentTarget: "canopy" | "root" | "terrain" | undefined;
    let variant: string | undefined;
    let kind: "oak_leaf" | "acorn" | "moss" | "flower" | "light_mote" | "generic" = "generic";

    const blossomMatch = scene.blossoms?.find((b) => isMatchingFeatureId(b.id, highlightFeatureId));
    const canopyMatch = scene.canopyDetails?.find((c) => isMatchingFeatureId(c.id, highlightFeatureId));
    const groundMatch = scene.groundDetails?.find((g) => isMatchingFeatureId(g.id, highlightFeatureId));
    const habitatMatch = scene.habitatDetails?.find((h) => isMatchingFeatureId(h.id, highlightFeatureId));

    if (blossomMatch) {
      role = "blossom";
      attachmentTarget = "canopy";
      kind = "flower";
    } else if (canopyMatch) {
      role = "foliage_shoot";
      attachmentTarget = "canopy";
      variant = (canopyMatch as any).variant;
      kind = "oak_leaf";
    } else if (groundMatch) {
      if (groundMatch.type === "moss") {
        role = "root_flora";
        attachmentTarget = "root";
        variant = "moss_cushion";
        kind = "moss";
      } else {
        role = "ground_flora";
        attachmentTarget = "terrain";
        variant = (groundMatch as any).variant;
        kind = "flower";
      }
    } else if (habitatMatch) {
      if (habitatMatch.kind === "bird-perch" || habitatMatch.kind === "nest-material") {
        role = "creature";
        attachmentTarget = "canopy";
      } else {
        role = "creature";
        attachmentTarget =
          (habitatMatch as any).attachmentTarget ??
          (habitatMatch.cy < 260 ? "canopy" : "terrain");
      }
      kind = "generic";
    } else if (highlightFeatureId.includes("leaf") || highlightFeatureId.includes("shoot")) {
      kind = "oak_leaf";
    } else if (highlightFeatureId.includes("moss")) {
      kind = "moss";
    } else if (highlightFeatureId.includes("stone") || highlightFeatureId.includes("acorn")) {
      kind = "acorn";
    }

    const geom = resolveFeaturePresentationGeometry({
      canonicalPoint: { x: baseBounds.cx, y: baseBounds.cy },
      role,
      stageKey,
      structuralAssetKey: renderPlan.structureAssetKey,
      cropPreset,
      calibrationTransform,
      coupleDNA,
      attachmentTarget,
      variant,
    });

    return {
      cx: geom.x,
      cy: geom.y,
      r: Math.min(7.0, Math.max(3.5, baseBounds.r * geom.scale)),
      kind,
      scale: geom.scale,
    };
  }, [
    scene,
    highlightFeatureId,
    stageKey,
    renderPlan.structureAssetKey,
    cropPreset,
    calibrationTransform,
    coupleDNA,
    foundationMemoryMarkers,
    mvpFoundationPresentation.subphaseKey,
    mvpFoundationPresentation.levelProgress,
    totalGrowthUnits,
    careGrowthUnits,
    timeGrowthUnits,
    careEvents,
  ]);

  // 6. Viewport and Camera Transformations
  const isExplore = Boolean(exploreMode && camera && (viewportProp || containerViewport));
  const activeViewport = viewportProp || containerViewport;

  // Compute camera matrix or fit transform
  let transformMatrix: any[];
  if (isExplore && camera) {
    const camX = "targetX" in camera ? camera.targetX : camera.target.x;
    const camY = "targetY" in camera ? camera.targetY : camera.target.y;
    transformMatrix = [
      { translateX: activeViewport.width / 2 },
      { translateY: activeViewport.height / 2 },
      { scale: camera.zoom },
      { translateX: -camX },
      { translateY: -camY },
    ];
  } else {
    // Both full tile and compact card share the canonical [0, 800] x [0, 500] coordinate space.
    // In compact mode, centering on (400, 210) provides perfectly balanced top/bottom margins (46px each)
    // so the entire crown and roots are visible without clipping.
    const scale = Math.max(
      activeViewport.width / 800,
      activeViewport.height / 500
    );
    const targetY = compact ? 210 : 250;
    transformMatrix = [
      { translateX: activeViewport.width / 2 },
      { translateY: activeViewport.height / 2 },
      { scale },
      { translateX: -400 },
      { translateY: -targetY },
    ];
  }

  // 7. Ground and Canopy Flora details
  const groundFlora = useMemo(() => {
    const earnedFeatureIds = (careEvents ?? []).map((event) =>
      getCareFeatureId(event.kind, event.id)
    );
    return scene.groundDetails.filter((item) => {
      if (compact && item.compact === false) return false;
      if (earnedFeatureIds.some((id) => isMatchingFeatureId(item.id, id))) {
        return false;
      }
      return (
        item.type === "moss" ||
        item.type === "grass" ||
        item.type === "ground-cover" ||
        item.type === "flower" ||
        item.type === "bud" ||
        item.type === "fern" ||
        item.type === "clover" ||
        item.type === "seed-head" ||
        item.type === "sprout" ||
        item.type === "meadow-flower" ||
        item.type === "flowering-herb"
      );
    });
  }, [scene.groundDetails, compact, careEvents]);

  const canopyAccents = useMemo(() => {
    return (scene.canopyDetails || []).filter(
      (item) => !(compact && item.compact === false)
    );
  }, [scene.canopyDetails, compact]);

  const habitats = useMemo(() => {
    return (scene.habitatDetails || []).filter(
      (item) => !(compact && item.compact === false)
    );
  }, [scene.habitatDetails, compact]);

  const { canopyHabitats, groundHabitats } = useMemo(() => {
    const canopy: typeof habitats = [];
    const ground: typeof habitats = [];
    for (const hab of habitats) {
      const isCanopy =
        hab.attachmentTarget === "canopy" ||
        hab.kind === "bird-perch" ||
        hab.kind === "nest-material" ||
        hab.cy < 260;
      if (isCanopy) {
        canopy.push(hab);
      } else {
        ground.push(hab);
      }
    }
    return { canopyHabitats: canopy, groundHabitats: ground };
  }, [habitats]);

  // Fallback: If environmentRenderer is procedural (pure procedural mode requested),
  // mount ProceduralGardenRenderer after all hooks have run unconditionally.
  if (renderPlan.environmentRenderer === "procedural") {
    return (
      <ProceduralGardenRenderer
        totalGrowthUnits={totalGrowthUnits}
        careGrowthUnits={careGrowthUnits}
        timeGrowthUnits={timeGrowthUnits}
        seedString={seedString}
        isResting={isResting}
        compact={compact}
        careSignals={careSignals}
        careEvents={careEvents}
        style={style}
        highlightFeatureId={highlightFeatureId}
        world={worldProp}
        camera={camera}
        viewport={viewportProp}
        exploreMode={exploreMode}
      >
        {children}
      </ProceduralGardenRenderer>
    );
  }

  // Theme overlay tint for twilight/night harmony
  const themeDarkOverlay =
    effectiveTheme === "dark"
      ? "rgba(10, 15, 29, 0.45)"
      : effectiveTheme === "dim"
      ? "rgba(24, 20, 32, 0.22)"
      : isResting
      ? "rgba(30, 25, 45, 0.15)"
      : null;

  const isMatureOakStructure =
    renderPlan.structureRenderer === "painterly_asset" &&
    isCanonicalMatureAssetKey(renderPlan.structureAssetKey);
  const isBranchingOakStructure =
    renderPlan.structureRenderer === "painterly_asset" &&
    isCanonicalBranchingAssetKey(renderPlan.structureAssetKey);

  const effectiveShowFoliageProof =
    showFoliageProof !== undefined
      ? showFoliageProof
      : false;

  return (
    <View
      style={[
        compact
          ? styles.compactContainer
          : isExplore
          ? styles.exploreContainer
          : styles.fullContainer,
        style,
      ]}
      onLayout={(e) => {
        const { width, height } = e.nativeEvent.layout;
        if (width > 0 && height > 0) {
          setContainerViewport({ width, height });
        }
      }}
      accessible={true}
      accessibilityRole="image"
      accessibilityLabel={scene.accessibilityDescription}
    >
      <View
        style={styles.innerWrapper}
        accessibilityElementsHidden={true}
        importantForAccessibility="no"
      >
        {/* Camera-transformed world coordinate parent View */}
        <View
          style={{
            position: "absolute",
            left: 0,
            top: 0,
            width: 0,
            height: 0,
            overflow: "visible",
            transform: transformMatrix,
          }}
        >
          {/* LAYER 1: Painterly Woodland Backplate (Standard RN Image) */}
          {showWoodland && (
            <RNImage
              source={BACKPLATE_ASSET}
              style={{
                position: "absolute",
                left: 0,
                top: 0,
                width: 800,
                height: 500,
                opacity: coupleDNA.atmosphere.backplateOpacity,
              }}
              resizeMode="stretch"
            />
          )}

          {/* LAYER 1B: Couple DNA Atmosphere Tint */}
          {showWoodland && (
            <View
              style={{
                position: "absolute",
                left: 0,
                top: 0,
                width: 800,
                height: 500,
                backgroundColor: coupleDNA.atmosphere.woodlandTintOverlay,
                pointerEvents: "none",
              }}
            />
          )}

          {/* LAYER 1C: Night/Resting Theme Overlay */}
          {showWoodland && themeDarkOverlay && (
            <View
              style={{
                position: "absolute",
                left: 0,
                top: 0,
                width: 800,
                height: 500,
                backgroundColor: themeDarkOverlay,
                pointerEvents: "none",
              }}
            />
          )}

          {/* LAYERS 2 through 6: Painterly Tree Structure & Natural Ground Integration */}
          <PainterlyTreeStructure
            structuralAssetKey={renderPlan.structureAssetKey}
            stageKey={stageKey}
            totalGrowthUnits={totalGrowthUnits}
            subphaseKey={mvpFoundationPresentation.subphaseKey}
            foundationLevelProgress={mvpFoundationPresentation.levelProgress}
            worldBounds={CANONICAL_SCENE_BOUNDS}
            cropPreset={cropPreset}
            showGuides={showGuides}
            showFoliageProof={effectiveShowFoliageProof}
            calibrationTransform={calibrationTransform}
            coupleDNA={coupleDNA}
            presentation={presentation}
            theme={effectiveTheme}
            atmosphereTone={toneProp}
            scene={scene}
            presentationMode={compact ? "compact" : isExplore ? "explore" : "full"}
          />

          {/* LAYERS 7 through 9: SVG Overlays (Aligned 1:1 in 800x500 canonical space) */}
          {!hideOverlays && (
            <Svg
              style={{
                position: "absolute",
                left: 0,
                top: 0,
                width: 800,
                height: 500,
                pointerEvents: "none",
              }}
              viewBox="0 0 800 500"
            >
              <Defs>
                <RadialGradient
                  id={`painterlyGlow_${sceneId}`}
                  cx="50%"
                  cy="50%"
                  r="50%"
                >
                  <Stop offset="0%" stopColor="#FDE68A" stopOpacity={0.8} />
                  <Stop offset="100%" stopColor="#F59E0B" stopOpacity={0.0} />
                </RadialGradient>
                <RadialGradient
                  id={`painterlyMoteGlow_${sceneId}`}
                  cx="50%"
                  cy="50%"
                  r="50%"
                >
                  <Stop offset="0%" stopColor="#FFFBE6" stopOpacity={0.92} />
                  <Stop offset="32%" stopColor="#FBE69A" stopOpacity={0.55} />
                  <Stop offset="68%" stopColor="#E6C670" stopOpacity={0.18} />
                  <Stop offset="100%" stopColor="#D4A94A" stopOpacity={0.0} />
                </RadialGradient>
                <RadialGradient
                  id={`coupleSunbeam_${sceneId}`}
                  cx="50%"
                  cy="32%"
                  rx="50%"
                  ry="66%"
                >
                  <Stop offset="0%" stopColor="#FFF5D6" stopOpacity={Math.min(0.22, coupleDNA.atmosphere.lightShaftIntensity * 1.9)} />
                  <Stop offset="48%" stopColor="#F8E4AC" stopOpacity={coupleDNA.atmosphere.lightShaftIntensity * 0.72} />
                  <Stop offset="100%" stopColor="#E6D298" stopOpacity={0.0} />
                </RadialGradient>
                <RadialGradient
                  id={`coupleMist_${sceneId}`}
                  cx="50%"
                  cy="50%"
                  rx="50%"
                  ry="50%"
                >
                  <Stop offset="0%" stopColor="#DCE8E2" stopOpacity={coupleDNA.atmosphere.mistDensity * 0.65} />
                  <Stop offset="62%" stopColor="#DCE8E2" stopOpacity={coupleDNA.atmosphere.mistDensity * 0.28} />
                  <Stop offset="100%" stopColor="#DCE8E2" stopOpacity={0.0} />
                </RadialGradient>
              </Defs>

              {/* Couple-unique atmospheric sunbeam shafts & clearing mist (visible across all oak stages) */}
              {showWoodland && (
                <G id="couple-atmosphere-lightshafts">
                  <Ellipse
                    cx={390}
                    cy={255}
                    rx={210}
                    ry={68}
                    fill={`url(#coupleMist_${sceneId})`}
                  />
                  <G transform={`rotate(${coupleDNA.atmosphere.sunbeamAngleDeg} 395 160)`}>
                    <Ellipse
                      cx={340 + coupleDNA.atmosphere.sunbeamAngleDeg * 2.2}
                      cy={165}
                      rx={72}
                      ry={240}
                      fill={`url(#coupleSunbeam_${sceneId})`}
                    />
                    <Ellipse
                      cx={475 + coupleDNA.atmosphere.sunbeamAngleDeg * 2.2}
                      cy={150}
                      rx={54}
                      ry={215}
                      fill={`url(#coupleSunbeam_${sceneId})`}
                      opacity={0.75}
                    />
                  </G>
                </G>
              )}

              {/* 3A. Ground flora, meadow flowers, and root moss */}
              <G id="ground-flora-layer">
              {groundFlora.map((item) => {
                if (item.type === "fern" && item.stemPath) {
                  return (
                    <G key={item.id}>
                      {item.leafPaths?.map((lp) => (
                        <Path
                          key={lp.id}
                          d={lp.d}
                          fill={lp.color}
                          opacity={0.92}
                        />
                      ))}
                      <Path
                        d={item.stemPath}
                        stroke={item.accentColor || "#4B6043"}
                        strokeWidth={1.3}
                        fill="none"
                      />
                    </G>
                  );
                }
                if (item.type === "clover" && item.leafPaths) {
                  return (
                    <G key={item.id}>
                      {item.leafPaths.map((lp) => (
                        <Path
                          key={lp.id}
                          d={lp.d}
                          fill={lp.color}
                          opacity={0.9}
                        />
                      ))}
                    </G>
                  );
                }
                if (
                  (item.type === "meadow-flower" ||
                    item.type === "flowering-herb") &&
                  item.stemPath
                ) {
                  return (
                    <G key={item.id}>
                      <Path
                        d={item.stemPath}
                        stroke={item.accentColor || "#4B6043"}
                        strokeWidth={1.2}
                        fill="none"
                      />
                      {item.florets?.map((fl, fIdx) => {
                        const petalCount = 5;
                        const pr = Math.max(1.3, fl.r * 0.62);
                        return (
                          <G key={`${item.id}-f-${fIdx}`}>
                            {Array.from({ length: petalCount }).map((_, pIdx) => {
                              const angle = (pIdx * 2 * Math.PI) / petalCount - Math.PI / 2;
                              const px = fl.cx + Math.cos(angle) * (fl.r * 0.52);
                              const py = fl.cy + Math.sin(angle) * (fl.r * 0.52);
                              return (
                                <Circle
                                  key={`p-${pIdx}`}
                                  cx={px}
                                  cy={py}
                                  r={pr}
                                  fill={fl.petalColor}
                                  opacity={0.94}
                                />
                              );
                            })}
                            <Circle
                              cx={fl.cx}
                              cy={fl.cy}
                              r={Math.max(0.7, fl.r * 0.32)}
                              fill="#FDE68A"
                              opacity={0.96}
                            />
                          </G>
                        );
                      })}
                    </G>
                  );
                }
                if (item.type === "moss" && item.cx && item.cy) {
                  const mRx = item.rx || 7.5;
                  const mRy = item.ry || 3.2;
                  const mossPaths = buildOrganicMossPaths(item.cx, item.cy, mRx, mRy);
                  return (
                    <G key={item.id}>
                      <Path d={mossPaths.basePath} fill="#365734" opacity={0.42} />
                      <Path d={mossPaths.midTuftPath} fill="#4D7442" opacity={0.5} />
                      <Path d={mossPaths.crownHighlightPath} fill="#6F9A58" opacity={0.42} />
                    </G>
                  );
                }
                if (
                  (item.type === "ground-cover" || item.type === "clover") &&
                  item.cx &&
                  item.cy
                ) {
                  return (
                    <G key={item.id} opacity={0.55}>
                      <Ellipse
                        cx={item.cx - 2.6}
                        cy={item.cy - 0.8}
                        rx={2.5}
                        ry={1.5}
                        fill="#4F7040"
                      />
                      <Ellipse
                        cx={item.cx + 2.4}
                        cy={item.cy - 1.0}
                        rx={2.3}
                        ry={1.4}
                        fill="#5E824B"
                      />
                      <Ellipse
                        cx={item.cx}
                        cy={item.cy - 2.2}
                        rx={2.2}
                        ry={1.5}
                        fill="#6F9456"
                      />
                    </G>
                  );
                }
                if (
                  (item.type === "flower" || item.type === "bud") &&
                  item.cx &&
                  item.cy &&
                  item.color
                ) {
                  // Perspective-aware botanical scale for woodland wildflowers across clearing
                  // (recognizable at default Explore zoom while proportionate to oak & moss)
                  const depthScale = Math.min(
                    1.08,
                    Math.max(0.76, 0.76 + (item.cy - 324) * (0.32 / 86))
                  );
                  const stemH = 10.5 * depthScale;
                  const stemBaseX = item.cx;
                  const stemBaseY = item.cy + stemH;
                  const stemPath = `M ${stemBaseX.toFixed(1)},${stemBaseY.toFixed(1)} Q ${(item.cx + 1.4 * depthScale).toFixed(1)},${(item.cy + stemH * 0.52).toFixed(1)} ${item.cx.toFixed(1)},${item.cy.toFixed(1)}`;
                  const fr = (item.rx || 5.2) * depthScale;
                  const petalRx = Math.max(2.0, fr * 0.56);
                  const petalRy = Math.max(1.4, fr * 0.38);
                  const petalCount = 5;
                  const basalW = 4.2 * depthScale;
                  const basalH = 1.6 * depthScale;
                  return (
                    <G key={item.id}>
                      {/* Subtle ground contact shadow */}
                      <Ellipse
                        cx={stemBaseX}
                        cy={stemBaseY + 0.6}
                        rx={5.2 * depthScale}
                        ry={1.8 * depthScale}
                        fill="#1F2E1A"
                        opacity={0.22}
                      />
                      {/* Rooted meadow stem into soil */}
                      <Path
                        d={stemPath}
                        stroke="#3F582E"
                        strokeWidth={Math.max(1.1, 1.4 * depthScale)}
                        strokeLinecap="round"
                        fill="none"
                      />
                      {/* Organic basal woodland leaflets */}
                      <Path
                        d={`M ${(stemBaseX - 0.5).toFixed(1)},${(stemBaseY - 0.4).toFixed(1)} Q ${(stemBaseX - basalW * 1.45).toFixed(1)},${(stemBaseY - basalH * 2.4).toFixed(1)} ${(stemBaseX - basalW * 1.1).toFixed(1)},${(stemBaseY - basalH * 0.2).toFixed(1)} Z`}
                        fill="#54733B"
                        opacity={0.94}
                      />
                      <Path
                        d={`M ${(stemBaseX + 0.5).toFixed(1)},${(stemBaseY - 0.5).toFixed(1)} Q ${(stemBaseX + basalW * 1.55).toFixed(1)},${(stemBaseY - basalH * 2.2).toFixed(1)} ${(stemBaseX + basalW * 1.15).toFixed(1)},${(stemBaseY - basalH * 0.2).toFixed(1)} Z`}
                        fill="#456130"
                        opacity={0.94}
                      />
                      {/* Sculpted 5-petal woodland wildflower */}
                      {Array.from({ length: petalCount }).map((_, pIdx) => {
                        const deg = (pIdx * 360) / petalCount - 90;
                        const rad = (deg * Math.PI) / 180;
                        const px = item.cx! + Math.cos(rad) * (fr * 0.54);
                        const py = item.cy! + Math.sin(rad) * (fr * 0.54);
                        return (
                          <Ellipse
                            key={`p-${pIdx}`}
                            cx={px}
                            cy={py}
                            rx={petalRx}
                            ry={petalRy}
                            transform={`rotate(${deg} ${px.toFixed(1)} ${py.toFixed(1)})`}
                            fill={item.color}
                            stroke="#5C4466"
                            strokeWidth={0.45}
                            strokeOpacity={0.32}
                            opacity={0.96}
                          />
                        );
                      })}
                      {/* Warm golden stamen center */}
                      <Circle
                        cx={item.cx}
                        cy={item.cy}
                        r={Math.max(1.3, fr * 0.31)}
                        fill="#FDE68A"
                        opacity={0.98}
                      />
                      <Circle
                        cx={item.cx}
                        cy={item.cy}
                        r={Math.max(0.65, fr * 0.14)}
                        fill="#D97706"
                        opacity={0.78}
                      />
                    </G>
                  );
                }
                return null;
              })}
              {/* Ground habitats (butterflies, meadow pollinators) */}
              {groundHabitats.map((hab) => {
                const habDepth = Math.min(
                  1.0,
                  Math.max(0.68, 0.68 + (hab.cy - 316) * (0.32 / 114))
                );
                const s = (hab.scale || 1.0) * habDepth;
                const dir = hab.flip ? -1 : 1;
                return (
                  <G key={hab.id}>
                    <Ellipse
                      cx={hab.cx}
                      cy={hab.cy}
                      rx={2.8 * s}
                      ry={1.8 * s}
                      fill={hab.primaryColor}
                    />
                    <Circle
                      cx={hab.cx - dir * 2.5 * s}
                      cy={hab.cy - 1.5 * s}
                      r={1.0 * s}
                      fill={hab.secondaryColor}
                    />
                  </G>
                );
              })}
            </G>

            {/* Couple-unique decorative ecology (sourceEvent = null, bounded by subprogress) */}
            {coupleDNA?.ecologicalComposition && (
              <G id="mvp-couple-ecological-groundcover">
                {/* Seeded organic bryophyte moss cushions */}
                {coupleDNA.ecologicalComposition.mossCushions
                  .filter((m) => mvpFoundationUnits >= m.minUnitsToReveal)
                  .map((m) => {
                    const rx = m.rx * m.scale * 1.15;
                    const ry = m.ry * m.scale * 1.15;
                    const moss = buildOrganicMossPaths(m.x, m.y, rx, ry);
                    return (
                      <G key={m.id} transform={`rotate(${m.rotation} ${m.x} ${m.y})`}>
                        <Ellipse
                          cx={m.x}
                          cy={m.y + ry * 0.45}
                          rx={rx * 1.05}
                          ry={ry * 0.48}
                          fill="#1F2E1E"
                          opacity={0.28}
                        />
                        <Path d={moss.basePath} fill="#4A6634" opacity={0.94} />
                        <Path d={moss.midTuftPath} fill="#628343" opacity={0.95} />
                        <Path d={moss.crownHighlightPath} fill="#83A357" opacity={0.9} />
                        <Path
                          d={moss.crestSprigsPath}
                          stroke="#A5BF74"
                          strokeWidth={0.45}
                          strokeLinecap="round"
                          fill="none"
                          opacity={0.78}
                        />
                      </G>
                    );
                  })}

                {/* Seeded small stones */}
                {coupleDNA.ecologicalComposition.smallStones
                  .filter((s) => mvpFoundationUnits >= s.minUnitsToReveal)
                  .map((s) => (
                    <G key={s.id} transform={`rotate(${s.rotation} ${s.x} ${s.y})`}>
                      <Ellipse
                        cx={s.x}
                        cy={s.y + 0.8}
                        rx={s.rx * 1.1}
                        ry={s.ry * 0.8}
                        fill="#1C241B"
                        opacity={0.35}
                      />
                      <Ellipse
                        cx={s.x}
                        cy={s.y}
                        rx={s.rx}
                        ry={s.ry}
                        fill="#767268"
                        stroke="#8A867B"
                        strokeWidth={0.3}
                      />
                    </G>
                  ))}

                {/* Seeded oak leaf litter fragments */}
                {coupleDNA.ecologicalComposition.leafLitter
                  .filter((l) => mvpFoundationUnits >= l.minUnitsToReveal)
                  .map((l) => {
                    const shadeFill =
                      l.shade === "russet"
                        ? "#7D4A2B"
                        : l.shade === "golden_amber"
                        ? "#9E7B3A"
                        : "#6E5437";
                    const baseY = l.y + 2.2 * l.scale;
                    const tipY = l.y - 2.6 * l.scale;
                    return (
                      <G key={l.id} transform={`rotate(${l.rotation} ${l.x} ${l.y})`}>
                        <Path
                          d={createOakLobedLeafD(l.x, baseY, l.x, tipY, 0.36)}
                          fill={shadeFill}
                          opacity={0.86}
                        />
                        <Path
                          d={createLeafVeinD(l.x, baseY, l.x, tipY, 0.2, 0, false)}
                          stroke="#4C3822"
                          strokeWidth={0.28}
                          fill="none"
                          opacity={0.75}
                        />
                      </G>
                    );
                  })}

                {/* Seeded botanical groundcover clusters (trifoliate woodland sorrel / clover) */}
                {coupleDNA.ecologicalComposition.groundcoverClusters
                  .filter((gc) => mvpFoundationUnits >= gc.minUnitsToReveal)
                  .map((gc) => {
                    const s = gc.scale;
                    return (
                      <G key={gc.id} transform={`rotate(${gc.rotation} ${gc.x} ${gc.y})`}>
                        <Path
                          d={`M ${gc.x},${gc.y} Q ${gc.x - 0.5 * s},${gc.y - 2.0 * s} ${gc.x},${gc.y - 3.6 * s}`}
                          stroke="#455B31"
                          strokeWidth={0.45}
                          strokeLinecap="round"
                          fill="none"
                        />
                        <Path
                          d={`M ${gc.x - 0.4 * s},${gc.y - 1.6 * s} C ${gc.x - 2.4 * s},${gc.y - 1.0 * s} ${gc.x - 3.2 * s},${gc.y - 2.6 * s} ${gc.x - 1.5 * s},${gc.y - 3.2 * s} C ${gc.x - 0.8 * s},${gc.y - 2.8 * s} ${gc.x - 0.4 * s},${gc.y - 2.2 * s} ${gc.x - 0.4 * s},${gc.y - 1.6 * s} Z`}
                          fill="#5B7A41"
                        />
                        <Path
                          d={`M ${gc.x + 0.4 * s},${gc.y - 1.6 * s} C ${gc.x + 2.4 * s},${gc.y - 1.0 * s} ${gc.x + 3.2 * s},${gc.y - 2.6 * s} ${gc.x + 1.5 * s},${gc.y - 3.2 * s} C ${gc.x + 0.8 * s},${gc.y - 2.8 * s} ${gc.x + 0.4 * s},${gc.y - 2.2 * s} ${gc.x + 0.4 * s},${gc.y - 1.6 * s} Z`}
                          fill="#6B8C4D"
                        />
                        <Path
                          d={`M ${gc.x},${gc.y - 2.4 * s} C ${gc.x - 1.4 * s},${gc.y - 3.6 * s} ${gc.x - 0.9 * s},${gc.y - 5.0 * s} ${gc.x},${gc.y - 4.5 * s} C ${gc.x + 0.9 * s},${gc.y - 5.0 * s} ${gc.x + 1.4 * s},${gc.y - 3.6 * s} ${gc.x},${gc.y - 2.4 * s} Z`}
                          fill="#7D9F5B"
                        />
                      </G>
                    );
                  })}

                {/* Seeded light motes */}
                {coupleDNA.ecologicalComposition.woodlandLightMotes
                  .filter((lm) => mvpFoundationUnits >= lm.minUnitsToReveal)
                  .map((lm) => (
                    <G key={lm.id}>
                      <Circle
                        cx={lm.x}
                        cy={lm.y}
                        r={lm.r * 2.2}
                        fill={`url(#painterlyMoteGlow_${sceneId})`}
                        opacity={0.7 * lm.intensity}
                      />
                    </G>
                  ))}
              </G>
            )}

            {/* MVP event history: one deterministic memory marker per authorized event. */}
            <G id="mvp-foundation-memory-markers">
              {/* G.5f.5 Parallel Ecological Development — Decorative surrounding flora & ambient motes (sourceEvent = null) */}
              <G id="parallel-ecological-development" opacity={0.9}>
                {parallelEcology.decorativeFlora.map((accent) => (
                  <G
                    key={accent.id}
                    transform={`translate(${accent.x}, ${accent.y}) rotate(${accent.rotation}) scale(${accent.scale})`}
                    opacity={accent.opacity}
                  >
                    {accent.kind === "moss_drift" ? (
                      <Ellipse cx={0} cy={0} rx={9} ry={3.8} fill="#5C7D47" />
                    ) : accent.kind === "clover_tuft" ? (
                      <G>
                        <Circle cx={-2.5} cy={-1.5} r={2.3} fill="#62864B" />
                        <Circle cx={2.5} cy={-1.5} r={2.3} fill="#6E9454" />
                        <Circle cx={0} cy={-4} r={2.3} fill="#7AA15D" />
                      </G>
                    ) : accent.kind === "fern" ? (
                      <Path
                        d="M 0 2 Q -4 -5 -9 -9 M 0 2 Q 0 -7 1 -12 M 0 2 Q 5 -5 10 -8"
                        stroke="#4E7340"
                        strokeWidth={1.6}
                        strokeLinecap="round"
                        fill="none"
                      />
                    ) : accent.kind === "stream_reed" ? (
                      <Path
                        d="M -2 3 Q -3 -4 -4 -10 M 2 3 Q 3 -5 5 -11"
                        stroke="#4B6E4A"
                        strokeWidth={1.4}
                        strokeLinecap="round"
                        fill="none"
                      />
                    ) : (
                      <G>
                        <Path d="M 0 3 Q 0 -2 0 -7" stroke="#537544" strokeWidth={1.1} fill="none" />
                        <Circle cx={0} cy={-7.5} r={2.4} fill="#F4EFE6" />
                        <Circle cx={0} cy={-7.5} r={1.0} fill="#E2C46D" />
                      </G>
                    )}
                  </G>
                ))}
                {parallelEcology.atmosphere.ambientMotes.map((mote) => (
                  <Circle
                    key={mote.id}
                    cx={mote.x}
                    cy={mote.y}
                    r={mote.r}
                    fill="#FFF6D6"
                    opacity={mote.opacity}
                  />
                ))}
              </G>

              {botanicalClusters.length > 0 &&
                botanicalClusters
                  .filter((cluster) => cluster.isGrouped && cluster.memberCount >= 2)
                  .map((cluster) => (
                    <Circle
                      key={cluster.clusterId}
                      cx={cluster.centerX}
                      cy={cluster.centerY}
                      r={Math.min(20, 8 + Math.sqrt(cluster.memberCount) * 2.2)}
                      fill="rgba(255, 250, 236, 0.14)"
                      stroke="rgba(255, 248, 224, 0.45)"
                      strokeWidth={0.9}
                      strokeDasharray="3 2.5"
                    />
                  ))}
              {foundationMemoryMarkers.map((marker) => {
                if (marker.visualKind === "acorn") {
                  // Realistic English oak acorn (Quercus robur): woody cross-hatched cupule,
                  // elongated chestnut nut with warm striation, apical tip, and soft ground shadow.
                  const u = 1.65 * marker.scale;
                  const mx = marker.x;
                  const my = marker.y;
                  return (
                    <G
                      key={marker.semanticKey}
                      transform={`rotate(${marker.rotation} ${mx} ${my})`}
                    >
                      <Ellipse
                        cx={mx}
                        cy={my + 1.25 * u}
                        rx={2.15 * u}
                        ry={0.78 * u}
                        fill="#1A2219"
                        opacity={0.32}
                      />
                      {/* Short woody peduncle stem */}
                      <Path
                        d={`M ${(mx - 1.65 * u).toFixed(2)},${(my - 0.35 * u).toFixed(2)} Q ${(mx - 2.25 * u).toFixed(2)},${(my - 0.72 * u).toFixed(2)} ${(mx - 2.55 * u).toFixed(2)},${(my - 0.55 * u).toFixed(2)}`}
                        stroke="#443020"
                        strokeWidth={Math.max(0.55, 0.38 * u)}
                        strokeLinecap="round"
                        fill="none"
                      />
                      {/* Woody acorn cupule (cap) */}
                      <Path
                        d={`M ${(mx - 1.78 * u).toFixed(2)},${(my - 0.15 * u).toFixed(2)} C ${(mx - 1.98 * u).toFixed(2)},${(my - 1.15 * u).toFixed(2)} ${(mx - 0.92 * u).toFixed(2)},${(my - 1.55 * u).toFixed(2)} ${(mx - 0.25 * u).toFixed(2)},${(my - 1.38 * u).toFixed(2)} C ${(mx - 0.08 * u).toFixed(2)},${(my - 0.55 * u).toFixed(2)} ${(mx - 0.18 * u).toFixed(2)},${(my + 0.55 * u).toFixed(2)} ${(mx - 0.58 * u).toFixed(2)},${(my + 1.18 * u).toFixed(2)} C ${(mx - 1.25 * u).toFixed(2)},${(my + 1.12 * u).toFixed(2)} ${(mx - 1.72 * u).toFixed(2)},${(my + 0.62 * u).toFixed(2)} ${(mx - 1.78 * u).toFixed(2)},${(my - 0.15 * u).toFixed(2)} Z`}
                        fill="#4F3722"
                        stroke="#362415"
                        strokeWidth={0.35}
                      />
                      {/* Cupule imbricated scale texture */}
                      <Path
                        d={`M ${(mx - 1.45 * u).toFixed(2)},${(my - 0.65 * u).toFixed(2)} Q ${(mx - 1.0 * u).toFixed(2)},${(my - 0.35 * u).toFixed(2)} ${(mx - 0.65 * u).toFixed(2)},${(my - 0.78 * u).toFixed(2)} M ${(mx - 1.38 * u).toFixed(2)},${(my + 0.15 * u).toFixed(2)} Q ${(mx - 0.95 * u).toFixed(2)},${(my + 0.35 * u).toFixed(2)} ${(mx - 0.62 * u).toFixed(2)},${(my + 0.02 * u).toFixed(2)} M ${(mx - 1.05 * u).toFixed(2)},${(my + 0.68 * u).toFixed(2)} Q ${(mx - 0.78 * u).toFixed(2)},${(my + 0.88 * u).toFixed(2)} ${(mx - 0.48 * u).toFixed(2)},${(my + 0.62 * u).toFixed(2)}`}
                        stroke="#2E1D10"
                        strokeWidth={0.42}
                        strokeLinecap="round"
                        fill="none"
                        opacity={0.78}
                      />
                      {/* Smooth oval English oak nut body */}
                      <Path
                        d={`M ${(mx - 0.36 * u).toFixed(2)},${(my - 1.24 * u).toFixed(2)} C ${(mx + 0.85 * u).toFixed(2)},${(my - 1.28 * u).toFixed(2)} ${(mx + 1.88 * u).toFixed(2)},${(my - 0.65 * u).toFixed(2)} ${(mx + 2.02 * u).toFixed(2)},${(my + 0.05 * u).toFixed(2)} C ${(mx + 1.90 * u).toFixed(2)},${(my + 0.78 * u).toFixed(2)} ${(mx + 0.78 * u).toFixed(2)},${(my + 1.24 * u).toFixed(2)} ${(mx - 0.50 * u).toFixed(2)},${(my + 1.06 * u).toFixed(2)} C ${(mx - 0.25 * u).toFixed(2)},${(my + 0.38 * u).toFixed(2)} ${(mx - 0.20 * u).toFixed(2)},${(my - 0.45 * u).toFixed(2)} ${(mx - 0.36 * u).toFixed(2)},${(my - 1.24 * u).toFixed(2)} Z`}
                        fill="#8A5C30"
                        stroke="#5C3B1C"
                        strokeWidth={0.35}
                      />
                      {/* Gloss highlight & natural longitudinal wood striation */}
                      <Path
                        d={`M ${(mx + 0.02 * u).toFixed(2)},${(my - 0.86 * u).toFixed(2)} C ${(mx + 0.78 * u).toFixed(2)},${(my - 0.88 * u).toFixed(2)} ${(mx + 1.38 * u).toFixed(2)},${(my - 0.48 * u).toFixed(2)} ${(mx + 1.54 * u).toFixed(2)},${(my - 0.08 * u).toFixed(2)}`}
                        stroke="#C59356"
                        strokeWidth={Math.max(0.5, 0.36 * u)}
                        strokeLinecap="round"
                        fill="none"
                        opacity={0.78}
                      />
                      <Path
                        d={`M ${(mx - 0.05 * u).toFixed(2)},${(my + 0.22 * u).toFixed(2)} Q ${(mx + 0.72 * u).toFixed(2)},${(my + 0.35 * u).toFixed(2)} ${(mx + 1.48 * u).toFixed(2)},${(my + 0.14 * u).toFixed(2)}`}
                        stroke="#6A4420"
                        strokeWidth={0.35}
                        strokeLinecap="round"
                        fill="none"
                        opacity={0.58}
                      />
                      {/* Apical stylopodium tip */}
                      <Circle cx={mx + 2.04 * u} cy={my + 0.05 * u} r={Math.max(0.45, 0.24 * u)} fill="#3B2614" />
                    </G>
                  );
                }

                if (marker.visualKind === "sapling_leaf") {
                  const leafPalette = [
                    { fill: "#6D9445", stroke: "#45632A", vein: "#395221", highlight: "#91B561" },
                    { fill: "#77A04E", stroke: "#4D6D31", vein: "#3F5B26", highlight: "#9DC26D" },
                    { fill: "#63883D", stroke: "#3F5B24", vein: "#32491B", highlight: "#85A856" },
                    { fill: "#7EA854", stroke: "#527435", vein: "#436029", highlight: "#A6C976" },
                  ];
                  const tone = leafPalette[Math.abs(Math.round(marker.scale * 100)) % leafPalette.length];
                  const mx = marker.x;
                  const my = marker.y;
                  const tipY = my - 5.6 * marker.scale;
                  const leafD = createOakLobedLeafD(mx, my, mx, tipY, 0.37);
                  const veinD = createOakSecondaryVeinsD(mx, my, mx, tipY);

                  return (
                    <G
                      key={marker.semanticKey}
                      transform={`rotate(${marker.rotation} ${mx} ${my})`}
                    >
                      {/* Short woody petiole connecting twig node to leaf blade base */}
                      <Path
                        d={`M ${mx},${my} L ${mx},${my - 1.0 * marker.scale}`}
                        stroke="#4B3A26"
                        strokeWidth={0.42}
                        strokeLinecap="round"
                      />
                      {/* Authentic juvenile English oak lobed leaf silhouette */}
                      <Path
                        d={leafD}
                        fill={tone.fill}
                        stroke={tone.stroke}
                        strokeWidth={0.32}
                      />
                      {/* Curved midrib and lateral veins radiating to lobes */}
                      <Path
                        d={`M ${mx},${my} Q ${(mx + 0.2 * marker.scale).toFixed(1)},${((my + tipY) / 2).toFixed(1)} ${mx},${tipY.toFixed(1)}`}
                        stroke={tone.vein}
                        strokeWidth={0.34}
                        strokeLinecap="round"
                        fill="none"
                        opacity={0.85}
                      />
                      <Path
                        d={veinD}
                        stroke={tone.highlight}
                        strokeWidth={0.26}
                        strokeLinecap="round"
                        fill="none"
                        opacity={0.72}
                      />
                    </G>
                  );
                }

                if (marker.visualKind === "moss") {
                  const rx = 5.4 * marker.scale;
                  const ry = 3.1 * marker.scale;
                  const moss = buildOrganicMossPaths(marker.x, marker.y, rx, ry);
                  return (
                    <G
                      key={marker.semanticKey}
                      transform={`rotate(${(marker.rotation * 0.45).toFixed(1)} ${marker.x} ${marker.y})`}
                    >
                      <Ellipse
                        cx={marker.x}
                        cy={marker.y + ry * 0.48}
                        rx={rx * 1.06}
                        ry={ry * 0.46}
                        fill="#1E2D1D"
                        opacity={0.3}
                      />
                      <Path d={moss.basePath} fill="#4E6D37" stroke="#3B5428" strokeWidth={0.28} />
                      <Path d={moss.midTuftPath} fill="#668946" />
                      <Path d={moss.crownHighlightPath} fill="#88A95C" />
                      <Path
                        d={moss.crestSprigsPath}
                        stroke="#AEC87C"
                        strokeWidth={0.42}
                        strokeLinecap="round"
                        fill="none"
                        opacity={0.82}
                      />
                    </G>
                  );
                }

                if (marker.visualKind === "light_mote") {
                  return (
                    <G key={marker.semanticKey}>
                      <Circle
                        cx={marker.x}
                        cy={marker.y}
                        r={4.5 * marker.scale}
                        fill={`url(#painterlyMoteGlow_${sceneId})`}
                        opacity={0.9}
                      />
                      <Circle
                        cx={marker.x}
                        cy={marker.y}
                        r={1.35 * marker.scale}
                        fill="#FFF8D2"
                        opacity={0.92}
                      />
                    </G>
                  );
                }

                if (marker.visualKind === "woodland_leaf") {
                  const autumnOakPalette = [
                    { fill: "#947442", stroke: "#5F4927", vein: "#6E5530", accent: "#B89558" },
                    { fill: "#876139", stroke: "#573B20", vein: "#654626", accent: "#AC8152" },
                    { fill: "#7C7441", stroke: "#4F4B28", vein: "#5C562E", accent: "#A3995B" },
                  ];
                  const leafTone = autumnOakPalette[Math.abs(Math.round(marker.scale * 100 + marker.rotation)) % autumnOakPalette.length];
                  const mx = marker.x;
                  const my = marker.y;
                  // Center the fallen English oak leaf around (mx, my) so rotated bounds & highlights align 1:1
                  const baseY = my + 2.7 * marker.scale;
                  const tipY = my - 2.9 * marker.scale;
                  const leafD = createOakLobedLeafD(mx, baseY, mx, tipY, 0.37);
                  const lateralVeinsD = createOakSecondaryVeinsD(mx, baseY, mx, tipY);

                  return (
                    <G
                      key={marker.semanticKey}
                      transform={`rotate(${marker.rotation} ${mx} ${my})`}
                    >
                      {/* Soft clearing contact shadow */}
                      <Ellipse
                        cx={mx}
                        cy={my + 1.0 * marker.scale}
                        rx={2.5 * marker.scale}
                        ry={1.3 * marker.scale}
                        fill="#1D261A"
                        opacity={0.24}
                      />
                      {/* Short woody petiole */}
                      <Path
                        d={`M ${mx},${baseY.toFixed(1)} L ${mx},${(baseY - 0.9 * marker.scale).toFixed(1)}`}
                        stroke="#4C3823"
                        strokeWidth={0.4}
                        strokeLinecap="round"
                      />
                      {/* Authentic fallen English oak leaf with undulating rounded lobes */}
                      <Path
                        d={leafD}
                        fill={leafTone.fill}
                        stroke={leafTone.stroke}
                        strokeWidth={0.32}
                      />
                      {/* Gently curved central midrib & secondary lobe veins */}
                      <Path
                        d={`M ${mx},${baseY.toFixed(1)} Q ${(mx + 0.25 * marker.scale).toFixed(1)},${my.toFixed(1)} ${mx},${tipY.toFixed(1)}`}
                        stroke={leafTone.vein}
                        strokeWidth={0.32}
                        strokeLinecap="round"
                        fill="none"
                        opacity={0.85}
                      />
                      <Path
                        d={lateralVeinsD}
                        stroke={leafTone.accent}
                        strokeWidth={0.26}
                        strokeLinecap="round"
                        fill="none"
                        opacity={0.78}
                      />
                    </G>
                  );
                }

                return null;
              })}
            </G>

            {/* 3B-E. Unified Canopy Presentation Group */}
            {/* Scales and translates in lockstep with the tree structure */}
            {showFutureCanopyLayers && <G
              id="canopy-presentation-group"
              transform={`translate(${presentationTransform.offsetX.toFixed(2)}, ${presentationTransform.offsetY.toFixed(2)}) scale(${presentationTransform.totalScale.toFixed(4)})`}
            >
              {/* 3B. Earned Reconnection Shoots (Fresh spring oak leaf flush) */}
              <G id="blossoms-layer">
              {scene.blossoms.map((blossom) => {
                let adapted = { x: blossom.cx, y: blossom.cy };
                if (isMatureOakStructure || isBranchingOakStructure) {
                  adapted = adaptCanonicalAnchorToPainterly({
                    assetKey: renderPlan.structureAssetKey || (isBranchingOakStructure ? "painterly-oak-branching-v1" : "painterly-oak-mature-v1"),
                    stageKey,
                    canonicalAnchor: { x: blossom.cx, y: blossom.cy },
                    role: "blossom",
                  });
                }
                const dx = adapted.x - blossom.cx;
                const dy = adapted.y - blossom.cy;

                // When foliage proof is displayed, suppress placeholder SVG at branch-scaffold-right-upper (554.4, 103.8)
                if (
                  effectiveShowFoliageProof &&
                  Math.hypot(adapted.x - 554.4, adapted.y - 103.8) < 14
                ) {
                  return null;
                }

                const bx = blossom.cx;
                const by = blossom.cy;
                const r = blossom.r;

                // Shoot emerges directly from branch wood surface
                const dir = bx >= 400 ? 1 : -1;
                const shootHeadX = bx + dir * 3.5;
                const shootHeadY = by - 7.5;
                const twigPath = `M ${bx.toFixed(1)},${by.toFixed(1)} Q ${(bx + dir * 1.5).toFixed(1)},${(by - 4).toFixed(1)} ${shootHeadX.toFixed(1)},${shootHeadY.toFixed(1)}`;

                // Tender spring leaf flush: 3 young lobed oak leaves in authentic muted woodland greens
                // #56723D, #6A864D, #435B2E
                // Leaf 1: Main upright shoot leaf (#56723D)
                const l1Tx = shootHeadX + dir * 3;
                const l1Ty = shootHeadY - Math.max(13, r * 1.7);
                const leaf1D = createOakLobedLeafD(shootHeadX, shootHeadY, l1Tx, l1Ty, 0.35);
                const vein1D = createLeafVeinD(shootHeadX, shootHeadY, l1Tx, l1Ty, dir * 1, -1, false);

                // Leaf 2: Lateral leaf (#6A864D)
                const l2Tx = shootHeadX - dir * Math.max(10, r * 1.3);
                const l2Ty = shootHeadY - Math.max(7, r * 0.9);
                const leaf2D = createOakLobedLeafD(shootHeadX, shootHeadY, l2Tx, l2Ty, 0.35);
                const vein2D = createLeafVeinD(shootHeadX, shootHeadY, l2Tx, l2Ty, -dir * 1, -1, false);

                // Leaf 3: Opposite spreading leaf (#435B2E)
                const l3Tx = shootHeadX + dir * Math.max(12, r * 1.5);
                const l3Ty = shootHeadY - Math.max(4, r * 0.6);
                const leaf3D = createOakLobedLeafD(shootHeadX, shootHeadY, l3Tx, l3Ty, 0.32);
                const vein3D = createLeafVeinD(shootHeadX, shootHeadY, l3Tx, l3Ty, dir * 1, 0, false);

                return (
                  <G
                    key={blossom.id}
                    transform={
                      dx !== 0 || dy !== 0
                        ? `translate(${dx.toFixed(2)}, ${dy.toFixed(2)})`
                        : undefined
                    }
                  >
                    {/* Woody support twig connecting directly out from branch wood */}
                    <Path
                      d={twigPath}
                      stroke={scene.palette.trunk || "#4E3629"}
                      strokeWidth={1.8}
                      strokeLinecap="round"
                      fill="none"
                    />

                    {/* Vegetative terminal bud scale / bark collar embedded on branch wood surface */}
                    <Ellipse
                      cx={bx}
                      cy={by}
                      rx={2.2}
                      ry={1.5}
                      fill="#3D2817"
                      opacity={0.95}
                    />

                    {/* Leaf 2 (Lateral leaf #6A864D) */}
                    <Path
                      d={leaf2D}
                      fill="#6A864D"
                      opacity={0.92}
                    />
                    <Path
                      d={vein2D}
                      stroke="#384B24"
                      strokeWidth={0.6}
                      strokeLinecap="round"
                      fill="none"
                      opacity={0.8}
                    />

                    {/* Leaf 3 (Lateral leaf #435B2E) */}
                    <Path
                      d={leaf3D}
                      fill="#435B2E"
                      opacity={0.92}
                    />
                    <Path
                      d={vein3D}
                      stroke="#2C3D1E"
                      strokeWidth={0.6}
                      strokeLinecap="round"
                      fill="none"
                      opacity={0.8}
                    />

                    {/* Leaf 1 (Main upright shoot leaf #56723D) */}
                    <Path
                      d={leaf1D}
                      fill="#56723D"
                      opacity={0.96}
                    />
                    <Path
                      d={vein1D}
                      stroke="#384B24"
                      strokeWidth={0.6}
                      strokeLinecap="round"
                      fill="none"
                      opacity={0.85}
                    />
                  </G>
                );
              })}
            </G>

            {/* 3C. Positive Moment Canopy Accents */}
            <G id="canopy-accents-layer">
              {canopyAccents.map((detail) => {
                let dx = 0;
                let dy = 0;
                let adaptedX = 0;
                let adaptedY = 0;
                if (isMatureOakStructure || isBranchingOakStructure) {
                  const firstPt = detail.buds?.[0] || detail.berries?.[0];
                  if (firstPt) {
                    const adapted = adaptCanonicalAnchorToPainterly({
                      assetKey: renderPlan.structureAssetKey || (isBranchingOakStructure ? "painterly-oak-branching-v1" : "painterly-oak-mature-v1"),
                      stageKey,
                      canonicalAnchor: { x: firstPt.cx, y: firstPt.cy },
                      role: "foliage_shoot",
                    });
                    dx = adapted.x - firstPt.cx;
                    dy = adapted.y - firstPt.cy;
                    adaptedX = adapted.x;
                    adaptedY = adapted.y;
                  }
                }

                // When foliage proof is displayed, suppress placeholder SVG at branch-scaffold-right-upper (554.4, 103.8)
                if (
                  effectiveShowFoliageProof &&
                  adaptedX > 0 &&
                  Math.hypot(adaptedX - 554.4, adaptedY - 103.8) < 14
                ) {
                  return null;
                }

                return (
                  <G
                    key={detail.id}
                    transform={
                      dx !== 0 || dy !== 0
                        ? `translate(${dx.toFixed(2)}, ${dy.toFixed(2)})`
                        : undefined
                    }
                  >
                    {detail.stemPath && (
                      <Path
                        d={detail.stemPath}
                        stroke={detail.stemColor || scene.palette.trunk}
                        strokeWidth={detail.stemWidth ?? 1.5}
                        strokeLinecap="round"
                        fill="none"
                      />
                    )}
                    {detail.leaves?.map((lf) => (
                      <G key={lf.id}>
                        <Path
                          d={lf.d}
                          fill={lf.color}
                          opacity={0.94}
                        />
                        {lf.veinD && (
                          <Path
                            d={lf.veinD}
                            stroke={lf.veinColor || "#384E25"}
                            strokeWidth={0.8}
                            strokeLinecap="round"
                            fill="none"
                            opacity={0.85}
                          />
                        )}
                      </G>
                    ))}
                    {detail.buds?.map((bd) => {
                      const budBase = bd.cy + bd.ry * 0.4;
                      const budTip = bd.cy - bd.ry * 1.1;
                      const budLeft = bd.cx - bd.rx;
                      const budRight = bd.cx + bd.rx;
                      const budPath = `M ${budLeft.toFixed(1)},${budBase.toFixed(1)} Q ${bd.cx.toFixed(1)},${bd.cy.toFixed(1)} ${budLeft.toFixed(1)},${budTip.toFixed(1)} Q ${bd.cx.toFixed(1)},${(budTip - 1).toFixed(1)} ${budRight.toFixed(1)},${budTip.toFixed(1)} Q ${bd.cx.toFixed(1)},${bd.cy.toFixed(1)} ${budRight.toFixed(1)},${budBase.toFixed(1)} Z`;
                      return (
                        <G key={bd.id}>
                          <Ellipse
                            cx={bd.cx}
                            cy={budBase}
                            rx={bd.rx * 0.9}
                            ry={bd.ry * 0.45}
                            fill="#3B281B"
                            opacity={0.9}
                          />
                          <Path
                            d={budPath}
                            fill={bd.budColor || "#5C4A32"}
                            opacity={0.95}
                          />
                          <Path
                            d={`M ${(bd.cx - bd.rx * 0.4).toFixed(1)},${bd.cy.toFixed(1)} Q ${bd.cx.toFixed(1)},${(bd.cy - bd.ry * 0.5).toFixed(1)} ${(bd.cx + bd.rx * 0.4).toFixed(1)},${bd.cy.toFixed(1)}`}
                            stroke="#7D6646"
                            strokeWidth={0.6}
                            fill="none"
                            opacity={0.7}
                          />
                        </G>
                      );
                    })}
                    {detail.berries?.map((br) => {
                      const r = br.rx || 2.5;
                      const cupuleW = r * 1.25;
                      const cupuleH = r * 0.8;
                      const nutH = r * 1.5;
                      return (
                        <G key={br.id}>
                          <Path
                            d={`M ${(br.cx - r).toFixed(1)},${br.cy.toFixed(1)} C ${(br.cx - r).toFixed(1)},${(br.cy + nutH * 0.7).toFixed(1)} ${(br.cx - r * 0.3).toFixed(1)},${(br.cy + nutH).toFixed(1)} ${br.cx.toFixed(1)},${(br.cy + nutH).toFixed(1)} C ${(br.cx + r * 0.3).toFixed(1)},${(br.cy + nutH).toFixed(1)} ${(br.cx + r).toFixed(1)},${(br.cy + nutH * 0.7).toFixed(1)} ${(br.cx + r).toFixed(1)},${br.cy.toFixed(1)} Z`}
                            fill={br.color || "#685038"}
                            opacity={0.95}
                          />
                          <Path
                            d={`M ${(br.cx - cupuleW).toFixed(1)},${br.cy.toFixed(1)} C ${(br.cx - cupuleW).toFixed(1)},${(br.cy - cupuleH).toFixed(1)} ${(br.cx + cupuleW).toFixed(1)},${(br.cy - cupuleH).toFixed(1)} ${(br.cx + cupuleW).toFixed(1)},${br.cy.toFixed(1)} Z`}
                            fill="#463525"
                            opacity={0.95}
                          />
                          <Path
                            d={`M ${(br.cx - cupuleW * 0.7).toFixed(1)},${(br.cy - cupuleH * 0.3).toFixed(1)} Q ${br.cx.toFixed(1)},${(br.cy - cupuleH * 0.6).toFixed(1)} ${(br.cx + cupuleW * 0.7).toFixed(1)},${(br.cy - cupuleH * 0.3).toFixed(1)}`}
                            stroke="#2C1F16"
                            strokeWidth={0.6}
                            fill="none"
                            opacity={0.8}
                          />
                        </G>
                      );
                    })}
                  </G>
                );
              })}
            </G>

            {/* 3D. Seed Pods and Fruit in Mature Stages */}
            {scene.seedPods && scene.seedPods.length > 0 && (
              <G id="seed-pods-layer">
                {scene.seedPods.map((pod) => (
                  <G key={pod.id}>
                    <Path
                      d={`M ${pod.cx},${pod.cy - pod.ry} Q ${pod.cx + 2},${pod.cy - pod.ry - 6} ${pod.cx + 4},${pod.cy - pod.ry - 10}`}
                      stroke={pod.stemColor || "#5C4033"}
                      strokeWidth={1.5}
                      strokeLinecap="round"
                      fill="none"
                    />
                    <Ellipse
                      cx={pod.cx}
                      cy={pod.cy}
                      rx={pod.rx}
                      ry={pod.ry}
                      fill={pod.color}
                      opacity={0.92}
                    />
                  </G>
                ))}
              </G>
            )}

            {/* 3E. Canopy Living Habitats & Perched Wildlife */}
            {canopyHabitats.length > 0 && (
              <G id="habitats-fauna-layer">
                {canopyHabitats.map((hab) => {
                  const s = hab.scale || 1.0;
                  const dir = hab.flip ? -1 : 1;
                  if (hab.kind === "bird-perch") {
                    return (
                      <G key={hab.id}>
                        {hab.stemPath && (
                          <Path
                            d={hab.stemPath}
                            stroke={hab.accentColor || scene.palette.trunk}
                            strokeWidth={1.4}
                            strokeLinecap="round"
                            fill="none"
                          />
                        )}
                        <Ellipse
                          cx={hab.cx}
                          cy={hab.cy}
                          rx={3.5 * s}
                          ry={2.2 * s}
                          fill={hab.primaryColor}
                        />
                        <Circle
                          cx={hab.cx - dir * 2.5 * s}
                          cy={hab.cy - 1.5 * s}
                          r={1.8 * s}
                          fill={hab.secondaryColor}
                        />
                      </G>
                    );
                  }
                  if (hab.kind === "butterfly" || hab.kind === "pollinator") {
                    return (
                      <G key={hab.id}>
                        <Ellipse
                          cx={hab.cx}
                          cy={hab.cy}
                          rx={2.8 * s}
                          ry={1.8 * s}
                          fill={hab.primaryColor}
                        />
                        <Circle
                          cx={hab.cx}
                          cy={hab.cy - 1.5 * s}
                          r={1.0 * s}
                          fill={hab.secondaryColor}
                        />
                      </G>
                    );
                  }
                  return (
                    <G key={hab.id}>
                      <Ellipse
                        cx={hab.cx}
                        cy={hab.cy}
                        rx={4.0 * s}
                        ry={2.0 * s}
                        fill={hab.primaryColor}
                      />
                    </G>
                  );
                })}
              </G>
            )}
            </G>}

            {/* 3G. Feature-Specific Tightly Fitted Selection / New-Growth Botanical Contour */}
            {highlightCoord && (() => {
              const isNewGrowth = highlightVariant === "new_growth";
              const glowStrokeOpacity = isNewGrowth
                ? isReduceMotion || isResting
                  ? 0.34
                  : 0.42
                : 0;
              return (
              <G id="painterly-story-reveal-halo">
                {highlightCoord.kind === "oak_leaf" ? (() => {
                  const s = highlightCoord.scale ?? 1.0;
                  const isCenteredFallenLeaf = (highlightCoord as any).visualKind === "woodland_leaf";
                  const baseY = isCenteredFallenLeaf ? highlightCoord.cy + 2.9 * s : highlightCoord.cy;
                  const tipY = isCenteredFallenLeaf ? highlightCoord.cy - 3.2 * s : highlightCoord.cy - 6.2 * s;
                  const leafD = createOakLobedLeafD(
                    highlightCoord.cx,
                    baseY,
                    highlightCoord.cx,
                    tipY,
                    0.42
                  );
                  return (
                    <G transform={highlightCoord.rotation !== undefined ? `rotate(${highlightCoord.rotation} ${highlightCoord.cx} ${highlightCoord.cy})` : undefined}>
                      {isNewGrowth && (
                        <Path
                          d={leafD}
                          stroke="#FFE899"
                          strokeWidth={3.2}
                          fill="#FFF5CC"
                          fillOpacity={0.14}
                          opacity={glowStrokeOpacity}
                        />
                      )}
                      {/* Subtle outline tightly fitted to leaf blade */}
                      <Path
                        d={leafD}
                        stroke={isNewGrowth ? "#F5D061" : "#E6C875"}
                        strokeWidth={isNewGrowth ? 1.15 : 0.8}
                        strokeDasharray={isNewGrowth ? undefined : "2,2"}
                        fill="none"
                        opacity={isNewGrowth ? 0.94 : 0.85}
                      />
                      {/* Golden central vein accent */}
                      <Path
                        d={`M ${highlightCoord.cx},${baseY.toFixed(1)} L ${highlightCoord.cx},${tipY.toFixed(1)}`}
                        stroke="#FFE899"
                        strokeWidth={isNewGrowth ? 0.85 : 0.6}
                        strokeLinecap="round"
                        fill="none"
                        opacity={0.92}
                      />
                    </G>
                  );
                })() : highlightCoord.kind === "acorn" ? (
                  /* Tight botanical contour for acorn matching scaled & rotated geometry */
                  <G transform={highlightCoord.rotation !== undefined ? `rotate(${highlightCoord.rotation} ${highlightCoord.cx} ${highlightCoord.cy})` : undefined}>
                    {isNewGrowth && (
                      <Ellipse
                        cx={highlightCoord.cx}
                        cy={highlightCoord.cy}
                        rx={Math.min(11.5, 5.2 * (highlightCoord.scale ?? 1.0))}
                        ry={Math.min(8.6, 3.8 * (highlightCoord.scale ?? 1.0))}
                        stroke="#FFE899"
                        strokeWidth={2.8}
                        fill="#FFF5CC"
                        fillOpacity={0.12}
                        opacity={glowStrokeOpacity}
                      />
                    )}
                    <Ellipse
                      cx={highlightCoord.cx}
                      cy={highlightCoord.cy}
                      rx={Math.min(9.5, 4.2 * (highlightCoord.scale ?? 1.0))}
                      ry={Math.min(7.0, 2.9 * (highlightCoord.scale ?? 1.0))}
                      stroke={isNewGrowth ? "#F5D061" : "#E6C875"}
                      strokeWidth={isNewGrowth ? 1.1 : 0.8}
                      strokeDasharray={isNewGrowth ? undefined : "2,2"}
                      fill="#FFFFFF"
                      fillOpacity={0.03}
                      opacity={isNewGrowth ? 0.95 : 0.85}
                    />
                  </G>
                ) : highlightCoord.kind === "moss" ? (
                  /* Subtle edge/cushion contour following organic moss cushion */
                  <G transform={highlightCoord.rotation !== undefined ? `rotate(${highlightCoord.rotation} ${highlightCoord.cx} ${highlightCoord.cy})` : undefined}>
                    {isNewGrowth && (
                      <Ellipse
                        cx={highlightCoord.cx}
                        cy={highlightCoord.cy - 0.3 * (highlightCoord.scale ?? 1.0)}
                        rx={Math.min(15.5, 7.2 * (highlightCoord.scale ?? 1.0))}
                        ry={Math.min(10.0, 4.7 * (highlightCoord.scale ?? 1.0))}
                        stroke="#E3F2A8"
                        strokeWidth={3.0}
                        fill="#F2FACC"
                        fillOpacity={0.12}
                        opacity={glowStrokeOpacity}
                      />
                    )}
                    <Ellipse
                      cx={highlightCoord.cx}
                      cy={highlightCoord.cy - 0.3 * (highlightCoord.scale ?? 1.0)}
                      rx={Math.min(13.5, 6.2 * (highlightCoord.scale ?? 1.0))}
                      ry={Math.min(8.5, 3.8 * (highlightCoord.scale ?? 1.0))}
                      stroke={isNewGrowth ? "#DCF096" : "#C4D882"}
                      strokeWidth={isNewGrowth ? 1.1 : 0.8}
                      strokeDasharray={isNewGrowth ? undefined : "2,2"}
                      fill="#FFFFFF"
                      fillOpacity={0.03}
                      opacity={isNewGrowth ? 0.94 : 0.85}
                    />
                  </G>
                ) : highlightCoord.kind === "flower" ? (
                  /* Restrained glow following flower head (aligned with G.5a.1 wildflower petals) */
                  <G>
                    {isNewGrowth && (
                      <Circle
                        cx={highlightCoord.cx}
                        cy={highlightCoord.cy}
                        r={Math.min(12.5, Math.max(7.0, highlightCoord.r * 1.25))}
                        stroke="#FFE899"
                        strokeWidth={2.6}
                        fill="#FFF5CC"
                        fillOpacity={0.1}
                        opacity={glowStrokeOpacity}
                      />
                    )}
                    <Circle
                      cx={highlightCoord.cx}
                      cy={highlightCoord.cy}
                      r={Math.min(10.5, Math.max(5.5, highlightCoord.r))}
                      stroke="#F5D061"
                      strokeWidth={isNewGrowth ? 1.1 : 0.8}
                      strokeDasharray={isNewGrowth ? undefined : "2,2"}
                      fill="#FFFFFF"
                      fillOpacity={0.03}
                      opacity={isNewGrowth ? 0.94 : 0.85}
                    />
                  </G>
                ) : highlightCoord.kind === "light_mote" ? (
                  /* Soft luminous halo around woodland light mote */
                  <G>
                    {isNewGrowth && (
                      <Circle
                        cx={highlightCoord.cx}
                        cy={highlightCoord.cy}
                        r={Math.min(9.2, 6.0 * (highlightCoord.scale ?? 1.0))}
                        stroke="#FFF3B8"
                        strokeWidth={2.4}
                        fill="#FFF8D6"
                        fillOpacity={0.18}
                        opacity={glowStrokeOpacity}
                      />
                    )}
                    <Circle
                      cx={highlightCoord.cx}
                      cy={highlightCoord.cy}
                      r={Math.min(5.2, 3.6 * (highlightCoord.scale ?? 1.0))}
                      stroke="#FFF8D6"
                      strokeWidth={isNewGrowth ? 1.1 : 0.8}
                      fill="#FFF8D6"
                      fillOpacity={0.04}
                      opacity={0.95}
                    />
                  </G>
                ) : (
                  /* Generic Fallback Indicator:
                     - Centred on exact rendered feature
                     - Maximum radius 7 screen pixels (max diameter 14px)
                     - Fill opacity <= 0.04
                     - Thin stroke <= 1px
                  */
                  <Circle
                    cx={highlightCoord.cx}
                    cy={highlightCoord.cy}
                    r={Math.min(7.0, Math.max(3.5, highlightCoord.r))}
                    stroke={scene.palette.blossomCenter || "#E6C875"}
                    strokeWidth={0.8}
                    strokeDasharray="2,2"
                    fill={scene.palette.blossomSecondary || "#FFFFFF"}
                    fillOpacity={0.03}
                    opacity={0.85}
                  />
                )}
              </G>
              );
            })()}
          </Svg>
          )}

          {/* LAYER 4: Calm Edge Vignette Framing (Intimate, peaceful clearing) */}
          {presentation.edgeVignetteOpacity > 0 && (
            <View
              style={{
                position: "absolute",
                left: 0,
                top: 0,
                width: 800,
                height: 500,
                borderWidth: 16,
                borderColor: "rgba(18, 22, 18, 0.06)",
                opacity: presentation.edgeVignetteOpacity,
                pointerEvents: "none",
              }}
            />
          )}
        </View>
      </View>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  compactContainer: {
    width: "100%",
    height: 188,
    overflow: "hidden",
    position: "relative",
  },
  fullContainer: {
    width: "100%",
    aspectRatio: 16 / 10,
    minHeight: 280,
    overflow: "hidden",
    position: "relative",
    borderRadius: 24,
  },
  exploreContainer: {
    width: "100%",
    height: "100%",
    overflow: "hidden",
    position: "relative",
  },
  innerWrapper: {
    width: "100%",
    height: "100%",
    position: "relative",
    overflow: "hidden",
  },
});
