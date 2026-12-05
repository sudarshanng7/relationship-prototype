/**
 * Purple Garden - Production Renderer Configuration & Feature Flag Contract
 *
 * Provides a local, typed feature flag contract for painterly rendering:
 * - "procedural": forces classic procedural SVG rendering across all stages
 * - "painterly_when_eligible": permits verified painterly assets when eligible
 *   (i.e. woodland backplate across all stages, with painterly-oak-structure-mature-v1
 *   strictly for garden_in_bloom) and falls back safely to honest procedural tree
 *   structure for earlier stages or missing assets.
 *
 * Invariants:
 * - Default mode is "painterly_when_eligible".
 * - Never substitutes a later-stage painterly structure for an earlier stage.
 * - Never throws or shows an empty garden if an asset is unavailable.
 */

import {
  type CanonicalStageKeyOrBeginning,
  type EarlyLifeSubphaseKey,
  EARLY_LIFE_PLANT_BOUNDS,
  getEligiblePainterlyAssetForStage,
  isPainterlyAvailableForStage,
  resolveCanonicalStageKey,
  resolveVisualLifecycleStage,
  resolveMvpMarkerBoundsSpec,
  resolveMvpFoundationMemoryMarkers,
  resolveMvpFoundationPresentation,
  resolveMvpFoundationUnits,
} from "./stage-contracts";
import type { GardenCareEvent } from "../garden-generator";
import type {
  BotanicalAttachmentTarget,
  BoundingBox2D,
  EarnedFeatureGroup,
  GardenAtmosphereTone,
  GardenNode,
  GardenStructuralPresentation,
  GardenWorld,
  Point2D,
  GardenRendererMode,
  ResolveTreeStructurePlanInput,
  TreeStructurePlan,
  TreeCompositionPresetName,
} from "./world-types";
import {
  EARLY_LIFE_PREVIEW_TARGET_SLOTS,
  STAGE_STRUCTURAL_ASSET_SLOTS,
  TREE_COMPOSITION_PRESETS,
  adaptCanonicalAnchorToPainterly,
  isCanonicalBranchingAssetKey,
  isCanonicalMatureAssetKey,
  isCanonicalSaplingAssetKey,
} from "./asset-manifest";
import type { PainterlyCoupleDNA } from "./couple-dna";


export const DEFAULT_GARDEN_RENDERER_MODE: GardenRendererMode =
  "painterly_when_eligible";

let activeRendererMode: GardenRendererMode = DEFAULT_GARDEN_RENDERER_MODE;

export function getGardenRendererMode(): GardenRendererMode {
  return activeRendererMode;
}

export function setGardenRendererMode(mode: GardenRendererMode): void {
  activeRendererMode = mode;
}

export function resetGardenRendererMode(): void {
  activeRendererMode = DEFAULT_GARDEN_RENDERER_MODE;
}

export interface GardenRenderPlan {
  mode: GardenRendererMode;
  stageKey: CanonicalStageKeyOrBeginning;
  environmentRenderer: "procedural" | "painterly_backplate";
  structureRenderer: "procedural" | "painterly_asset";
  environmentAssetKey: string | null;
  structureAssetKey: string | null;
  fallbackReason: string | null;
  supportsExplore: boolean;
  supportsCompact: boolean;
  supportsStory: boolean;
}

export interface ResolveActiveRendererInput {
  stageKey: CanonicalStageKeyOrBeginning;
  rendererMode?: GardenRendererMode;
  availableAssets?: readonly string[];
  allowDevelopmentPreview?: boolean;
}

export interface ActiveRendererDecision {
  renderer: "painterly" | "procedural";
  assetKey: string | null;
  reason: string;
  isFallback: boolean;
}

/**
 * Pure structural plan resolver:
 * - Selected asset or null
 * - Painterly asset or procedural fallback
 * - Fallback reason (e.g. dedicated_branching_out_painterly_structure_unavailable)
 * - Crop preset
 * - Soil baseline (441.0)
 * - Calibration transform
 * - Supported full/compact/Explore/Story modes
 *
 * Strict Invariants:
 * 1. Only select an asset when fileExists === true, status === "approved", and exact stage is eligible.
 * 2. Never silently substitute a later-stage asset.
 * 3. Never alters growth units, Garden stage, event qualification, event IDs, source mappings, or Story order.
 */
export function resolveTreeStructurePlan(
  input: ResolveTreeStructurePlanInput
): TreeStructurePlan {
  const stageKey = input.stageKey;
  const rendererMode = input.rendererMode ?? getGardenRendererMode();
  const presentationMode = input.presentationMode ?? "full";
  const registry = input.assetRegistry ?? STAGE_STRUCTURAL_ASSET_SLOTS;
  const slot = registry[stageKey];

  // Pure crop preset selection based on presentation mode (canonical default is middle_distance)
  const cropPreset: TreeCompositionPresetName =
    input.cropPreset ?? "middle_distance";

  const soilBaseline = slot?.soilBaseline ?? 441.0;

  const calibrationTransform = {
    scale: 1.0,
    translateX: 0,
    translateY: 0,
    rotation: 0,
  };

  const supportedModes = {
    full: true,
    compact: true,
    explore: true,
    story: true,
  };

  if (rendererMode === "procedural") {
    return {
      stageKey,
      selectedAssetKey: null,
      selectedAsset: null,
      structureRenderer: "procedural",
      isFallback: true,
      fallbackReason: "procedural_mode_requested",
      cropPreset,
      soilBaseline,
      baselineY: soilBaseline,
      calibrationTransform,
      supportedModes,
    };
  }

  const isDev =
    input.allowDevelopmentPreview ??
    (typeof __DEV__ !== "undefined" ? Boolean(__DEV__) : false);

  // Check if availableAssets manifest explicitly excludes the asset
  const isAvailableInManifest =
    !input.availableAssets ||
    (slot &&
      (input.availableAssets.includes(slot.assetKey) ||
        (slot.assetKey === "painterly-oak-structure-mature-v1" &&
          input.availableAssets.includes("painterly-oak-mature-v1")) ||
        (slot.assetKey === "painterly-oak-branching-v1" &&
          (input.availableAssets.includes("painterly-oak-branching-v1") ||
            input.availableAssets.includes("painterly-oak-structure-branching-v1")))));

  if (slot && !isAvailableInManifest) {
    return {
      stageKey,
      selectedAssetKey: null,
      selectedAsset: null,
      structureRenderer: "procedural",
      isFallback: true,
      fallbackReason:
        stageKey === "garden_in_bloom"
          ? "mature_structure_asset_missing"
          : `dedicated_${stageKey}_painterly_structure_unavailable`,
      cropPreset,
      soilBaseline,
      baselineY: soilBaseline,
      calibrationTransform,
      supportedModes,
    };
  }

  // Strict approval & eligibility check:
  // Must satisfy:
  // - file exists (fileExists === true and filePath !== null)
  // - status is approved (status === "approved" || approvalStatus === "approved")
  //   OR in development preview mode (status === "development_preview" || approvalStatus === "development_preview")
  // - exact stage is eligible (slot.eligibleStage === stageKey)
  // NEVER silently substitute a later-stage asset!
  const isApproved =
    slot && (slot.status === "approved" || slot.approvalStatus === "approved");
  const isDevPreview =
    slot &&
    isDev &&
    (slot.status === "development_preview" ||
      slot.approvalStatus === "development_preview");

  const isEligible =
    slot &&
    slot.fileExists === true &&
    slot.filePath !== null &&
    (isApproved || isDevPreview) &&
    slot.eligibleStage === stageKey;

  if (isEligible) {
    return {
      stageKey,
      selectedAssetKey: slot.assetKey,
      selectedAsset: slot,
      structureRenderer: "painterly_asset",
      isFallback: false,
      fallbackReason: null,
      cropPreset,
      soilBaseline,
      baselineY: soilBaseline,
      calibrationTransform: slot.calibrationTransform
        ? {
            scale: slot.calibrationTransform.scale,
            translateX: slot.calibrationTransform.translateX,
            translateY: slot.calibrationTransform.translateY,
            rotation: slot.calibrationTransform.rotation ?? 0,
          }
        : calibrationTransform,
      supportedModes,
    };
  }

  // Fallback reason for unapproved/missing assets
  const fallbackReason =
    stageKey === "branching_out"
      ? "dedicated_branching_out_painterly_structure_unavailable"
      : `dedicated_${stageKey}_painterly_structure_unavailable`;

  return {
    stageKey,
    selectedAssetKey: null,
    selectedAsset: null,
    structureRenderer: "procedural",
    isFallback: true,
    fallbackReason,
    cropPreset,
    soilBaseline,
    baselineY: soilBaseline,
    calibrationTransform,
    supportedModes,
  };
}

/**
 * Deterministically resolves the comprehensive 2-layer GardenRenderPlan:
 * - environmentRenderer: "painterly_backplate" (woodland backplate) or "procedural"
 * - structureRenderer: "painterly_asset" (mature oak) or "procedural" (honest young structure)
 */
export function resolveGardenRenderPlan(input: {
  stageKey: CanonicalStageKeyOrBeginning;
  rendererMode?: GardenRendererMode;
  availableAssets?: readonly string[];
  presentationMode?: "full" | "compact" | "explore" | "story";
  assetRegistry?: Record<CanonicalStageKeyOrBeginning, any>;
  allowDevelopmentPreview?: boolean;
}): GardenRenderPlan {
  const treePlan = resolveTreeStructurePlan({
    stageKey: input.stageKey,
    rendererMode: input.rendererMode,
    availableAssets: input.availableAssets,
    presentationMode: input.presentationMode,
    assetRegistry: input.assetRegistry,
    allowDevelopmentPreview: input.allowDevelopmentPreview,
  });

  const mode = input.rendererMode ?? getGardenRendererMode();
  const environmentRenderer =
    mode === "procedural" ? "procedural" : "painterly_backplate";
  const environmentAssetKey =
    mode === "procedural" ? null : "woodland-backplate-light-v1";

  return {
    mode,
    stageKey: input.stageKey,
    environmentRenderer,
    structureRenderer: treePlan.structureRenderer,
    environmentAssetKey,
    structureAssetKey: treePlan.selectedAssetKey,
    fallbackReason: treePlan.fallbackReason,
    supportsExplore: treePlan.supportedModes.explore,
    supportsCompact: treePlan.supportedModes.compact,
    supportsStory: treePlan.supportedModes.story,
  };
}

/**
 * Backward-compatible resolver reflecting structure eligibility.
 */
export function resolveActiveRenderer(
  input: ResolveActiveRendererInput
): ActiveRendererDecision {
  const plan = resolveGardenRenderPlan({
    stageKey: input.stageKey,
    rendererMode: input.rendererMode,
    availableAssets: input.availableAssets,
  });

  return {
    renderer: plan.structureRenderer === "painterly_asset" ? "painterly" : "procedural",
    assetKey: plan.structureAssetKey,
    reason: plan.fallbackReason ?? "Verified painterly asset available",
    isFallback: plan.structureRenderer === "procedural" && plan.mode !== "procedural",
  };
}

export interface TreePresentationTransform {
  scale: number;
  finalScale: number;
  totalScale: number;
  offsetX: number;
  offsetY: number;
  rotation: number;
  pivotX: number;
  pivotY: number;
  dnaVerticalShift: number;
  dnaScaleMultiplier: number;
}

export function resolveTreePresentationTransform(options?: {
  cropPreset?: TreeCompositionPresetName;
  calibrationTransform?: {
    x?: number;
    y?: number;
    scale?: number;
    rotation?: number;
  };
  coupleDNA?: PainterlyCoupleDNA;
}): TreePresentationTransform {
  const activePreset =
    TREE_COMPOSITION_PRESETS[options?.cropPreset || "middle_distance"] ||
    TREE_COMPOSITION_PRESETS.middle_distance;

  const baseScale = activePreset.scale;
  const userScale = options?.calibrationTransform?.scale ?? 1.0;
  const finalScale = baseScale * userScale;

  const pivotX = activePreset.centerOrigin.x; // 390.4
  const pivotY = activePreset.centerOrigin.y; // 441.0

  const dnaScaleMultiplier =
    options?.coupleDNA?.structuralVariation?.scaleMultiplier ?? 1.0;
  const dnaVerticalShift =
    options?.coupleDNA?.structuralVariation?.verticalShiftPx ?? 0;
  const totalScale = finalScale * dnaScaleMultiplier;

  const offsetX =
    (options?.calibrationTransform?.x ?? 0) + (1 - finalScale) * pivotX;
  const offsetY =
    (options?.calibrationTransform?.y ?? 0) +
    (1 - finalScale) * pivotY +
    dnaVerticalShift;
  const rotation = options?.calibrationTransform?.rotation ?? 0;

  return {
    scale: baseScale,
    finalScale,
    totalScale,
    offsetX,
    offsetY,
    rotation,
    pivotX,
    pivotY,
    dnaVerticalShift,
    dnaScaleMultiplier,
  };
}

export interface ResolvedFeaturePresentation {
  x: number;
  y: number;
  scale: number;
  dx: number;
  dy: number;
  isCanopyAttached: boolean;
  isGroundAttached: boolean;
  isRootAttached: boolean;
}

export interface ResolveFeaturePresentationGeometryInput {
  canonicalPoint: Point2D;
  role:
    | "blossom"
    | "foliage_shoot"
    | "landmark"
    | "creature"
    | "ground_flora"
    | "root_flora"
    | string;
  stageKey: CanonicalStageKeyOrBeginning;
  structuralAssetKey?: string | null;
  cropPreset?: TreeCompositionPresetName;
  calibrationTransform?: {
    x?: number;
    y?: number;
    scale?: number;
    rotation?: number;
  };
  coupleDNA?: PainterlyCoupleDNA;
  attachmentTarget?: BotanicalAttachmentTarget;
  variant?: string | null;
  scenicRegion?: string | null;
}

export function resolveFeaturePresentationGeometry(
  input: ResolveFeaturePresentationGeometryInput
): ResolvedFeaturePresentation {
  const {
    canonicalPoint,
    role,
    stageKey,
    structuralAssetKey,
    cropPreset,
    calibrationTransform,
    coupleDNA,
    attachmentTarget,
    variant,
    scenicRegion,
  } = input;
  const transform = resolveTreePresentationTransform({
    cropPreset,
    calibrationTransform,
    coupleDNA,
  });

  // 1. Explicit semantic classification deriving attachment from botanical metadata
  let target: BotanicalAttachmentTarget = "canopy";

  if (attachmentTarget) {
    target = attachmentTarget;
  } else if (variant === "moss_cushion" || role === "root" || role === "root_flora") {
    target = "root";
  } else if (
    role === "landmark" ||
    role === "ground_flora" ||
    role === "terrain_region" ||
    (variant &&
      [
        "fern_frond",
        "meadow_flower",
        "clover_cover",
        "seed_head",
        "sprout",
        "flowering_herb",
      ].includes(variant))
  ) {
    target = "terrain";
  } else if (
    role === "blossom" ||
    role === "bud_blossom_fruit" ||
    role === "foliage_shoot" ||
    role === "foliage" ||
    role === "branch" ||
    role === "trunk" ||
    (variant &&
      [
        "single_leaf",
        "paired_leaf_shoot",
        "twig_shoot",
        "upward_shoot",
        "closed_bud",
        "paired_buds",
        "flowering_shoot",
        "berry_cluster",
        "fruit_bud",
        "restrained_pod",
        "bird_perch",
        "nest_material",
      ].includes(variant))
  ) {
    target = "canopy";
  } else if (scenicRegion === "root_grove") {
    target = "root";
  } else if (
    scenicRegion === "wildflower_meadow" ||
    scenicRegion === "stone_landmark_area" ||
    scenicRegion === "stream_edge"
  ) {
    target = "terrain";
  } else if (
    scenicRegion === "crown" ||
    scenicRegion === "left_canopy" ||
    scenicRegion === "right_canopy" ||
    scenicRegion === "trunk"
  ) {
    target = "canopy";
  } else {
    // Ultimate fallback for custom unknown roles with zero metadata
    target = canonicalPoint.y >= 435 ? "terrain" : "canopy";
  }

  // 2. Terrain geometry: sits in the clearing/meadow, unaffected by tree scaling
  if (target === "terrain") {
    return {
      x: canonicalPoint.x,
      y: canonicalPoint.y,
      scale: 1.0,
      dx: 0,
      dy: 0,
      isCanopyAttached: false,
      isGroundAttached: true,
      isRootAttached: false,
    };
  }

  // 3. Root geometry: nestles in buttress roots, tracks root origin & DNA vertical shift
  if (target === "root") {
    return {
      x: canonicalPoint.x,
      y: canonicalPoint.y + transform.dnaVerticalShift,
      scale: 1.0,
      dx: 0,
      dy: transform.dnaVerticalShift,
      isCanopyAttached: false,
      isGroundAttached: false,
      isRootAttached: true,
    };
  }

  // 4. Canopy geometry: attached to structural wood, scales and rotates in lockstep with tree
  let basePoint = { ...canonicalPoint };
  if (
    stageKey === "garden_in_bloom" &&
    (structuralAssetKey === "painterly-oak-mature-v1" ||
      structuralAssetKey === "painterly-oak-structure-mature-v1")
  ) {
    basePoint = adaptCanonicalAnchorToPainterly({
      assetKey: structuralAssetKey,
      stageKey: "garden_in_bloom",
      canonicalAnchor: canonicalPoint,
      role,
    });
  } else if (
    stageKey === "branching_out" &&
    (structuralAssetKey === "painterly-oak-branching-v1" ||
      structuralAssetKey === "painterly-oak-structure-branching-v1")
  ) {
    basePoint = adaptCanonicalAnchorToPainterly({
      assetKey: structuralAssetKey,
      stageKey: "branching_out",
      canonicalAnchor: canonicalPoint,
      role,
    });
  }

  // Apply active structural presentation transform
  const resolvedX =
    Math.round((transform.offsetX + basePoint.x * transform.totalScale) * 10) /
    10;
  const resolvedY =
    Math.round((transform.offsetY + basePoint.y * transform.totalScale) * 10) /
    10;

  return {
    x: resolvedX,
    y: resolvedY,
    scale: transform.totalScale,
    dx: resolvedX - canonicalPoint.x,
    dy: resolvedY - canonicalPoint.y,
    isCanopyAttached: true,
    isGroundAttached: false,
    isRootAttached: false,
  };
}

export interface EarlyLifeRasterRect {
  left: number;
  top: number;
  width: number;
  height: number;
  growthScale: number;
  meaningfulLocalBounds: BoundingBox2D;
}

/**
 * Resolves the exact local-space raster image rect and meaningful non-transparent
 * pixel bounds for early-life structural oak subphases, shared between
 * PainterlyTreeStructure and presentation-world geometry resolution.
 */
export function resolveEarlyLifeRasterRect(
  subphaseKey: EarlyLifeSubphaseKey | null | undefined,
  foundationLevelProgress?: number
): EarlyLifeRasterRect | null {
  if (!subphaseKey || subphaseKey === "small_sapling") {
    return null;
  }
  const slot = EARLY_LIFE_PREVIEW_TARGET_SLOTS[subphaseKey];
  const cal = slot?.calibrationTransform;
  if (!slot?.fileExists || slot.status !== "development_preview" || !cal) {
    return null;
  }

  const boundedProgress = Math.max(0, Math.min(1, foundationLevelProgress ?? 1));
  const growthScale =
    subphaseKey === "planted_acorn"
      ? 0.94 + boundedProgress * 0.06
      : subphaseKey === "emerging_shoot"
      ? 0.82 + boundedProgress * 0.18
      : 0.84 + boundedProgress * 0.16;

  const left = 390.4 - slot.sourceContactPoint.x * cal.scale * growthScale;
  const top = 441.0 - slot.sourceContactPoint.y * cal.scale * growthScale;
  const width = slot.sourceDimensions.width * cal.scale * growthScale;
  const height = slot.sourceDimensions.height * cal.scale * growthScale;

  const ab = slot.meaningfulAlphaBounds;
  const minX = 390.4 - (slot.sourceContactPoint.x - ab.minX) * cal.scale * growthScale;
  const maxX = 390.4 + (ab.maxX - slot.sourceContactPoint.x) * cal.scale * growthScale;
  const minY = 441.0 - (slot.sourceContactPoint.y - ab.minY) * cal.scale * growthScale;
  const maxY = 441.0 + (ab.maxY - slot.sourceContactPoint.y) * cal.scale * growthScale;

  return {
    left,
    top,
    width,
    height,
    growthScale,
    meaningfulLocalBounds: {
      minX,
      minY,
      maxX,
      maxY,
      width: Math.max(0.1, maxX - minX),
      height: Math.max(0.1, maxY - minY),
    },
  };
}

export interface ResolvedStructuralOakPresentation {
  subphaseKey: EarlyLifeSubphaseKey | null;
  localBounds: BoundingBox2D;
  localRootBounds: BoundingBox2D;
  worldBounds: BoundingBox2D;
  worldAnchor: Point2D;
  worldRootBounds: BoundingBox2D;
  worldRootAnchor: Point2D;
  transform: TreePresentationTransform;
}

function projectLocalBoundsByTreeTransform(
  bounds: BoundingBox2D,
  transform: TreePresentationTransform
): BoundingBox2D {
  const rad = ((transform.rotation || 0) * Math.PI) / 180;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);
  const corners: Point2D[] = [
    { x: bounds.minX, y: bounds.minY },
    { x: bounds.maxX, y: bounds.minY },
    { x: bounds.minX, y: bounds.maxY },
    { x: bounds.maxX, y: bounds.maxY },
  ].map((pt) => {
    const rx = rad !== 0 ? pt.x * cos - pt.y * sin : pt.x;
    const ry = rad !== 0 ? pt.x * sin + pt.y * cos : pt.y;
    return {
      x: transform.offsetX + rx * transform.totalScale,
      y: transform.offsetY + ry * transform.totalScale,
    };
  });

  const minX = Math.round(Math.min(...corners.map((c) => c.x)) * 10) / 10;
  const maxX = Math.round(Math.max(...corners.map((c) => c.x)) * 10) / 10;
  const minY = Math.round(Math.min(...corners.map((c) => c.y)) * 10) / 10;
  const maxY = Math.round(Math.max(...corners.map((c) => c.y)) * 10) / 10;

  return {
    minX,
    minY,
    maxX,
    maxY,
    width: Math.round((maxX - minX) * 10) / 10,
    height: Math.round((maxY - minY) * 10) / 10,
  };
}

/**
 * Resolves the exact structural oak geometry (bounds & center anchor) in both
 * local structure space and final presented world space so rendering, hit testing,
 * and selection highlighting operate on identical coordinates.
 */
export function resolveStructuralOakPresentationGeometry(options?: {
  stageKey?: CanonicalStageKeyOrBeginning;
  structuralAssetKey?: string | null;
  subphaseKey?: EarlyLifeSubphaseKey | null;
  foundationLevelProgress?: number;
  mvpFoundationMemories?: boolean;
  totalGrowthUnits?: number;
  careGrowthUnits?: number;
  timeGrowthUnits?: number;
  careEvents?: GardenCareEvent[];
  cropPreset?: TreeCompositionPresetName;
  calibrationTransform?: {
    x?: number;
    y?: number;
    scale?: number;
    rotation?: number;
  };
  coupleDNA?: PainterlyCoupleDNA;
}): ResolvedStructuralOakPresentation | null {
  const stageKey = options?.stageKey ?? "beginning";
  const foundation = options?.mvpFoundationMemories
    ? resolveMvpFoundationPresentation(
        typeof options?.totalGrowthUnits === "number"
          ? options.totalGrowthUnits
          : options?.careEvents && options.careEvents.length > 0
          ? options.careEvents
          : 0,
        options?.careGrowthUnits,
        options?.timeGrowthUnits
      )
    : null;

  const effectiveSubphase: EarlyLifeSubphaseKey | null =
    options?.subphaseKey ??
    foundation?.subphaseKey ??
    (stageKey === "beginning"
      ? "planted_acorn"
      : stageKey === "first_seedling"
      ? (options?.totalGrowthUnits ?? 0) <= 8
        ? "emerging_shoot"
        : "small_seedling"
      : stageKey === "tender_sapling"
      ? "small_sapling"
      : null);

  const effectiveProgress =
    options?.foundationLevelProgress ?? foundation?.levelProgress;

  let localBounds: BoundingBox2D | null = null;
  let localRootBounds: BoundingBox2D = {
    minX: 386.4,
    minY: 439.5,
    maxX: 394.4,
    maxY: 442.5,
    width: 8.0,
    height: 3.0,
  };

  if (
    !effectiveSubphase &&
    (stageKey === "garden_in_bloom" ||
      isCanonicalMatureAssetKey(options?.structuralAssetKey))
  ) {
    localBounds = STAGE_STRUCTURAL_ASSET_SLOTS.garden_in_bloom.structuralBounds;
    localRootBounds = STAGE_STRUCTURAL_ASSET_SLOTS.garden_in_bloom.rootBounds;
  } else if (
    !effectiveSubphase &&
    stageKey === "branching_out" &&
    isCanonicalBranchingAssetKey(options?.structuralAssetKey)
  ) {
    localBounds = STAGE_STRUCTURAL_ASSET_SLOTS.branching_out.structuralBounds;
    localRootBounds = STAGE_STRUCTURAL_ASSET_SLOTS.branching_out.rootBounds;
  } else if (
    effectiveSubphase === "small_sapling" ||
    isCanonicalSaplingAssetKey(options?.structuralAssetKey)
  ) {
    localBounds = STAGE_STRUCTURAL_ASSET_SLOTS.tender_sapling.structuralBounds;
    localRootBounds = STAGE_STRUCTURAL_ASSET_SLOTS.tender_sapling.rootBounds;
  } else if (effectiveSubphase) {
    const raster = resolveEarlyLifeRasterRect(effectiveSubphase, effectiveProgress);
    if (raster) {
      localBounds = raster.meaningfulLocalBounds;
    } else if (effectiveSubphase === "planted_acorn") {
      localBounds = {
        minX: 384.0,
        minY: 435.0,
        maxX: 396.5,
        maxY: 443.5,
        width: 12.5,
        height: 8.5,
      };
    } else if (effectiveSubphase === "emerging_shoot") {
      localBounds = {
        minX: 384.0,
        minY: 411.0,
        maxX: 396.5,
        maxY: 442.0,
        width: 12.5,
        height: 31.0,
      };
    } else {
      localBounds = EARLY_LIFE_PLANT_BOUNDS.small_seedling.localBounds;
    }
  }

  if (!localBounds) {
    return null;
  }

  const transform = resolveTreePresentationTransform({
    cropPreset: options?.cropPreset,
    calibrationTransform: options?.calibrationTransform,
    coupleDNA: options?.coupleDNA,
  });

  const worldBounds = projectLocalBoundsByTreeTransform(localBounds, transform);
  const worldRootBounds = projectLocalBoundsByTreeTransform(localRootBounds, transform);

  return {
    subphaseKey: effectiveSubphase,
    localBounds,
    localRootBounds,
    worldBounds,
    worldAnchor: {
      x: Math.round(((worldBounds.minX + worldBounds.maxX) / 2) * 10) / 10,
      y: Math.round(((worldBounds.minY + worldBounds.maxY) / 2) * 10) / 10,
    },
    worldRootBounds,
    worldRootAnchor: {
      x: Math.round(((worldRootBounds.minX + worldRootBounds.maxX) / 2) * 10) / 10,
      y: Math.round(((worldRootBounds.minY + worldRootBounds.maxY) / 2) * 10) / 10,
    },
    transform,
  };
}

/**
 * Resolves a GardenWorld by projecting every node's worldBounds and anchorPoint
 * into the resolved presentation geometry of the active structure.
 */
export function resolveGardenWorldPresentation(
  world: GardenWorld,
  options?: {
    cropPreset?: TreeCompositionPresetName;
    calibrationTransform?: {
      x?: number;
      y?: number;
      scale?: number;
      rotation?: number;
    };
    coupleDNA?: PainterlyCoupleDNA;
    stageKey?: CanonicalStageKeyOrBeginning;
    structuralAssetKey?: string | null;
    mvpFoundationMemories?: boolean;
    careEvents?: GardenCareEvent[];
    subphaseKey?: EarlyLifeSubphaseKey | null;
    foundationLevelProgress?: number;
    totalGrowthUnits?: number;
    careGrowthUnits?: number;
    timeGrowthUnits?: number;
  }
): GardenWorld {
  if (!world || !world.nodes) return world;

  const stageKey =
    options?.stageKey ||
    (world.totalGrowthUnits !== undefined
      ? resolveCanonicalStageKey(
          world.totalGrowthUnits,
          world.careGrowthUnits ?? 0
        )
      : "branching_out");

  const structuralOakGeom = resolveStructuralOakPresentationGeometry({
    stageKey,
    structuralAssetKey: options?.structuralAssetKey,
    subphaseKey: options?.subphaseKey,
    foundationLevelProgress: options?.foundationLevelProgress,
    mvpFoundationMemories: options?.mvpFoundationMemories,
    totalGrowthUnits: options?.totalGrowthUnits ?? world.totalGrowthUnits,
    careGrowthUnits: options?.careGrowthUnits ?? world.careGrowthUnits,
    timeGrowthUnits: options?.timeGrowthUnits ?? world.timeGrowthUnits,
    careEvents: options?.careEvents,
    cropPreset: options?.cropPreset,
    calibrationTransform: options?.calibrationTransform,
    coupleDNA: options?.coupleDNA,
  });

  const resolvedNodes: Record<string, GardenNode> = {};

  for (const [nodeId, node] of Object.entries(world.nodes)) {
    // In bounded MVP painterly presentation, PainterlyTreeStructure renders the unified
    // early-life/stage structure rather than legacy procedural bark/root/stem foliage strokes.
    if (
      options?.mvpFoundationMemories &&
      !node.isEarned &&
      (node.id.startsWith("tree-bark-texture-") ||
        node.id.startsWith("tree-root-") ||
        node.id.startsWith("tree-branch-") ||
        node.id.startsWith("canopy-shadow-") ||
        node.id.startsWith("canopy-highlight-") ||
        node.id.startsWith("structural:foliage:"))
    ) {
      continue;
    }

    if (structuralOakGeom && (node.id === "tree-trunk" || node.id === "tree-root")) {
      const targetBounds =
        node.id === "tree-root"
          ? structuralOakGeom.worldRootBounds
          : structuralOakGeom.worldBounds;
      const targetAnchor =
        node.id === "tree-root"
          ? structuralOakGeom.worldRootAnchor
          : structuralOakGeom.worldAnchor;

      resolvedNodes[nodeId] = {
        ...node,
        anchorPoint: targetAnchor,
        worldBounds: targetBounds,
        isCanopyAttached: true,
        isGroundAttached: false,
        isRootAttached: node.id === "tree-root",
      };
      continue;
    }

    const role =
      node.role === "bud_blossom_fruit"
        ? "blossom"
        : node.role === "foliage"
        ? "foliage_shoot"
        : node.role === "landmark"
        ? "landmark"
        : node.role === "ground_flora"
        ? "ground_flora"
        : node.role === "creature_node"
        ? "creature"
        : node.role;

    const anchor = node.anchorPoint || {
      x: (node.worldBounds.minX + node.worldBounds.maxX) / 2,
      y: (node.worldBounds.minY + node.worldBounds.maxY) / 2,
    };

    const geom = resolveFeaturePresentationGeometry({
      canonicalPoint: anchor,
      role,
      stageKey,
      structuralAssetKey: options?.structuralAssetKey,
      cropPreset: options?.cropPreset,
      calibrationTransform: options?.calibrationTransform,
      coupleDNA: options?.coupleDNA,
      variant: (node as any).variant,
      scenicRegion: node.scenicRegion,
      attachmentTarget: node.attachmentTarget,
    });

    if (geom.dx === 0 && geom.dy === 0 && geom.scale === 1.0) {
      resolvedNodes[nodeId] = {
        ...node,
        isCanopyAttached: geom.isCanopyAttached,
        isGroundAttached: geom.isGroundAttached,
        isRootAttached: geom.isRootAttached,
      };
      continue;
    }

    const relMinX = (node.worldBounds.minX - anchor.x) * geom.scale;
    const relMaxX = (node.worldBounds.maxX - anchor.x) * geom.scale;
    const relMinY = (node.worldBounds.minY - anchor.y) * geom.scale;
    const relMaxY = (node.worldBounds.maxY - anchor.y) * geom.scale;
    const minX = Math.round((geom.x + relMinX) * 10) / 10;
    const maxX = Math.round((geom.x + relMaxX) * 10) / 10;
    const minY = Math.round((geom.y + relMinY) * 10) / 10;
    const maxY = Math.round((geom.y + relMaxY) * 10) / 10;

    const updatedNode = {
      ...node,
      anchorPoint: { x: geom.x, y: geom.y },
      worldBounds: {
        minX,
        minY,
        maxX,
        maxY,
        width: Math.round((maxX - minX) * 10) / 10,
        height: Math.round((maxY - minY) * 10) / 10,
      },
      isCanopyAttached: geom.isCanopyAttached,
      isGroundAttached: geom.isGroundAttached,
      isRootAttached: geom.isRootAttached,
    } as any;

    if (node.role === "bud_blossom_fruit") {
      updatedNode.center = { x: geom.x, y: geom.y };
      if (node.radius) {
        updatedNode.radius = node.radius * geom.scale;
      }
    } else if (node.role === "creature_node") {
      updatedNode.restingAnchor = { x: geom.x, y: geom.y };
    }

    resolvedNodes[nodeId] = updatedNode as GardenNode;
  }

  const resolvedGroups: Record<string, EarnedFeatureGroup> = {};
  if (options?.mvpFoundationMemories && (options?.careEvents?.length || world.earnedFeatureGroups)) {
    const markerEvents: GardenCareEvent[] =
      options?.careEvents && options.careEvents.length > 0
        ? options.careEvents
        : Object.values(world.earnedFeatureGroups || {}).map((group) => ({
            id: group.sourceEvent.id,
            kind: group.sourceEvent.kind,
            occurredAt: group.sourceEvent.authoritativeTimestamp || "",
            createdAt: group.sourceEvent.authoritativeTimestamp || null,
          }));
    const effectiveGrowthUnits =
      typeof options?.totalGrowthUnits === "number"
        ? options.totalGrowthUnits
        : world.totalGrowthUnits;
    const markerUnits =
      effectiveGrowthUnits > 100
        ? effectiveGrowthUnits
        : resolveMvpFoundationUnits(
            world.totalGrowthUnits,
            world.careGrowthUnits,
            world.timeGrowthUnits
          );
    const markerStagePhase =
      markerUnits >= 100
        ? resolveVisualLifecycleStage(markerUnits).visualStage.visualAssetStage
        : undefined;
    const markers = resolveMvpFoundationMemoryMarkers(
      markerEvents,
      world.seedString,
      markerUnits,
      markerStagePhase ? { stagePhase: markerStagePhase } : undefined
    );

    for (const marker of markers) {
      const existingGroup = world.earnedFeatureGroups[marker.semanticKey];
      const primaryId = existingGroup?.nodeIds[0] || `earned:${marker.semanticKey}`;
      const existingNode = resolvedNodes[primaryId];

      const markerScale = marker.scale || 1;
      const spec = resolveMvpMarkerBoundsSpec(marker.visualKind, markerScale);
      const halfW = spec.width / 2;
      const halfH = spec.height / 2;
      const centerY = marker.y + spec.centerOffsetY;
      const worldBounds = {
        minX: Math.round((marker.x - halfW) * 10) / 10,
        minY: Math.round((centerY - halfH) * 10) / 10,
        maxX: Math.round((marker.x + halfW) * 10) / 10,
        maxY: Math.round((centerY + halfH) * 10) / 10,
        width: spec.width,
        height: spec.height,
      };

      if (existingGroup && existingNode) {
        resolvedNodes[primaryId] = {
          ...existingNode,
          anchorPoint: { x: marker.x, y: marker.y },
          worldBounds,
          depthLayer: Math.max(existingNode.depthLayer ?? 0, 50),
          attachmentTarget: marker.attachment === "tree" ? "canopy" : "terrain",
          scenicRegion: marker.attachment === "tree" ? "crown" : "root_grove",
          isCanopyAttached: marker.attachment === "tree",
          isGroundAttached: marker.attachment === "ground",
          isRootAttached: false,
          mvpMemoryVisualKind: marker.visualKind,
        };
      } else {
        const synthesizedSourceEvent = existingGroup?.sourceEvent ?? {
          id: marker.sourceId,
          kind: marker.kind,
          semanticKey: marker.semanticKey,
          authoritativeTimestamp: "",
          growthUnits: 1,
        };
        const synthesizedNode: any = {
          id: primaryId,
          role: marker.attachment === "tree" ? "blossom" : "moss",
          kind: marker.visualKind,
          isEarned: true,
          semanticKey: marker.semanticKey,
          legacyFeatureId: existingGroup?.nodeIds?.[0] ?? primaryId,
          anchorPoint: { x: marker.x, y: marker.y },
          worldBounds,
          depthLayer: 50,
          attachmentTarget: marker.attachment === "tree" ? "canopy" : "terrain",
          scenicRegion: marker.attachment === "tree" ? "crown" : "root_grove",
          isCanopyAttached: marker.attachment === "tree",
          isGroundAttached: marker.attachment === "ground",
          isRootAttached: false,
          mvpMemoryVisualKind: marker.visualKind,
          sourceEvent: synthesizedSourceEvent,
          sourceMemory: existingGroup?.sourceMemory,
        };
        resolvedNodes[primaryId] = synthesizedNode;
        resolvedGroups[marker.semanticKey] = {
          ...(existingGroup ?? {
            semanticKey: marker.semanticKey,
            sourceEvent: synthesizedSourceEvent,
            primaryFeatureId: primaryId,
            nodeIds: [primaryId],
          }),
          nodeIds: existingGroup?.nodeIds?.length ? existingGroup.nodeIds : [primaryId],
          anchor: { x: marker.x, y: marker.y },
          bounds: worldBounds,
        };
      }
    }
  }

  if (world.earnedFeatureGroups) {
    for (const [key, group] of Object.entries(world.earnedFeatureGroups)) {
      const primaryNode = resolvedNodes[group.nodeIds[0]];
      if (primaryNode) {
        resolvedGroups[key] = {
          ...group,
          anchor: { ...primaryNode.anchorPoint },
          bounds: { ...primaryNode.worldBounds },
        };
      } else {
        resolvedGroups[key] = group;
      }
    }
  }

  return {
    ...world,
    nodes: resolvedNodes,
    earnedFeatureGroups: resolvedGroups,
  };
}

export const DEFAULT_ATMOSPHERE_TONE: GardenAtmosphereTone = "calm_light";

/**
 * Resolves the typed calm visual presentation parameters for the living tree and atmosphere.
 * Pure visual transformation: strictly preserves world bounds, growth units, node IDs, and source mappings.
 */
export function getGardenStructuralPresentation(
  tone: GardenAtmosphereTone = "calm_light",
  stageKey: CanonicalStageKeyOrBeginning = "branching_out",
  effectiveTheme?: string
): GardenStructuralPresentation {
  let base: GardenStructuralPresentation;

  switch (stageKey) {
    case "beginning":
      base = {
        structureOpacity: 1.0,
        structureScale: 0.8,
        canopyVisualDensity: 0.0,
        foliageOpacity: 0.0,
        barkContrast: 0.78,
        atmosphericVeilOpacity: 0.06,
        edgeVignetteOpacity: 0.1,
        groundSeparationOpacity: 0.15,
        earnedFeatureEmphasis: 1.0,
      };
      break;
    case "first_seedling":
      base = {
        structureOpacity: 1.0,
        structureScale: 0.82,
        canopyVisualDensity: 0.1,
        foliageOpacity: 0.85,
        barkContrast: 0.78,
        atmosphericVeilOpacity: 0.06,
        edgeVignetteOpacity: 0.1,
        groundSeparationOpacity: 0.15,
        earnedFeatureEmphasis: 1.05,
      };
      break;
    case "tender_sapling":
      base = {
        structureOpacity: 1.0,
        structureScale: 0.85,
        canopyVisualDensity: 0.25,
        foliageOpacity: 0.85,
        barkContrast: 0.76,
        atmosphericVeilOpacity: 0.08,
        edgeVignetteOpacity: 0.12,
        groundSeparationOpacity: 0.18,
        earnedFeatureEmphasis: 1.1,
      };
      break;
    case "branching_out":
      base = {
        structureOpacity: 1.0,
        structureScale: 0.86,
        canopyVisualDensity: 0.35,
        foliageOpacity: 0.85,
        barkContrast: 0.74,
        atmosphericVeilOpacity: 0.08,
        edgeVignetteOpacity: 0.12,
        groundSeparationOpacity: 0.2,
        earnedFeatureEmphasis: 1.15,
      };
      break;
    case "leafy_canopy":
      base = {
        structureOpacity: 1.0,
        structureScale: 0.9,
        canopyVisualDensity: 0.65,
        foliageOpacity: 0.9,
        barkContrast: 0.78,
        atmosphericVeilOpacity: 0.09,
        edgeVignetteOpacity: 0.14,
        groundSeparationOpacity: 0.22,
        earnedFeatureEmphasis: 1.15,
      };
      break;
    case "rooted_flourishing":
      base = {
        structureOpacity: 1.0,
        structureScale: 0.92,
        canopyVisualDensity: 0.78,
        foliageOpacity: 0.92,
        barkContrast: 0.8,
        atmosphericVeilOpacity: 0.1,
        edgeVignetteOpacity: 0.15,
        groundSeparationOpacity: 0.24,
        earnedFeatureEmphasis: 1.15,
      };
      break;
    case "garden_in_bloom":
    default:
      base = {
        structureOpacity: 1.0,
        structureScale: 0.92,
        canopyVisualDensity: 0.8,
        foliageOpacity: 0.95,
        barkContrast: 0.8,
        atmosphericVeilOpacity: 0.1,
        edgeVignetteOpacity: 0.15,
        groundSeparationOpacity: 0.25,
        earnedFeatureEmphasis: 1.15,
      };
      break;
  }

  if (tone === "calm_dim" || effectiveTheme === "dim") {
    return {
      ...base,
      atmosphericVeilOpacity: base.atmosphericVeilOpacity + 0.04,
      barkContrast: Math.max(0.65, base.barkContrast - 0.04),
      edgeVignetteOpacity: base.edgeVignetteOpacity + 0.03,
    };
  }

  if (tone === "calm_dark" || effectiveTheme === "dark") {
    return {
      ...base,
      atmosphericVeilOpacity: base.atmosphericVeilOpacity + 0.08,
      barkContrast: Math.max(0.6, base.barkContrast - 0.08),
      edgeVignetteOpacity: base.edgeVignetteOpacity + 0.06,
    };
  }

  return base;
}
