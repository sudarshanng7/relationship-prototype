import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AccessibilityInfo,
  PanResponder,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useRouter } from "expo-router";
import { tokens } from "@/components/couply-tokens";
import {
  GardenCareEvent,
  GardenCareSignals,
} from "@/lib/garden-generator";
import {
  type GardenWorld,
  type GardenNode,
  type GardenCameraState,
  type GardenCameraMode,
  type Viewport,
  type ScenicRegion,
  CANONICAL_SCENE_BOUNDS,
  calculateZoomBounds,
  createCameraFromFitStrategy,
  panCamera,
  zoomCameraAroundPoint,
  focusScenicRegion,
  focusFeatureBounds,
  clampCameraTarget,
  resolveNodeAtScreenCoordinate,
  type GardenInputMode,
  type GardenScreenHitOptions,
  isScenicRegionAvailable,
  CANONICAL_DRAG_THRESHOLD_PX,
  getExplorableMemories,
  type ExplorableMemoryItem,
  findMemoryIndexByNodeId,
  getNextMemory,
  getPreviousMemory,
  resolveGardenWorldPresentation,
  resolveLifecycleVisualPhase,
  resolveMvpFoundationPresentation,
  resolveMvpFoundationMemoryMarkers,
  resolveVisualLifecycleStage,
  buildBotanicalMemoryClusters,
  findClusterForMemory,
  type BotanicalMemoryCluster,
  resolvePlantInspectionCamera,
  calculateAuthoritativeFoundation,
  derivePainterlyCoupleDNA,
  NEW_GROWTH_HIGHLIGHT_DURATION_MS,
  resolveNewGrowthHighlightTarget,
  type NewGrowthHighlightTarget,
} from "@/lib/garden";
import { GardenVisualizer } from "./GardenVisualizer";

export interface GardenExplorerProps {
  world: GardenWorld;
  theme: any;
  isLight: boolean;
  isDim: boolean;
  seedString: string;
  totalGrowthUnits: number;
  careGrowthUnits: number;
  timeGrowthUnits?: number;
  isResting?: boolean;
  careSignals?: GardenCareSignals;
  careEvents?: GardenCareEvent[];
  initialFeatureId?: string | null;
  newGrowthHighlightEventId?: string | null;
  unseenNewGrowthEvents?: readonly GardenCareEvent[];
  onNewGrowthHighlightPresented?: (
    eventKind: GardenCareEvent["kind"],
    sourceId: string
  ) => Promise<boolean> | void;
  onSelectNextUnseenNewGrowth?: (eventId: string) => void;
  onNewGrowthHighlightComplete?: () => void;
  initialCameraMode?: GardenCameraMode;
  onClose: () => void;
}

interface RegionItem {
  id: ScenicRegion;
  label: string;
}

const ALL_REGIONS: RegionItem[] = [
  { id: "crown", label: "Crown" },
  { id: "left_canopy", label: "Canopy" },
  { id: "trunk", label: "Trunk" },
  { id: "root_grove", label: "Roots" },
  { id: "wildflower_meadow", label: "Meadow" },
  { id: "stream_edge", label: "Stream" },
  { id: "stone_landmark_area", label: "Landmarks" },
];

export function GardenExplorer({
  world,
  theme,
  isLight,
  isDim,
  seedString,
  totalGrowthUnits,
  careGrowthUnits,
  timeGrowthUnits,
  isResting = false,
  careSignals,
  careEvents = [],
  initialFeatureId = null,
  newGrowthHighlightEventId = null,
  unseenNewGrowthEvents = [],
  onNewGrowthHighlightPresented,
  onSelectNextUnseenNewGrowth,
  onNewGrowthHighlightComplete,
  initialCameraMode,
  onClose,
}: GardenExplorerProps) {
  const router = useRouter();
  const [viewport, setViewport] = useState<Viewport>({ width: 360, height: 480 });
  const [hasLayout, setHasLayout] = useState(false);

  // Camera Mode: "overview" | "explore" | "memory_focus" | "scenic_focus" | "future_first_person" | "plant_focus"
  const [cameraMode, setCameraMode] = useState<GardenCameraMode>(
    initialCameraMode ?? "overview"
  );

  // Accessible reduced-motion preference
  const [isReduceMotion, setIsReduceMotion] = useState(false);
  useEffect(() => {
    AccessibilityInfo.isReduceMotionEnabled()
      .then((enabled) => setIsReduceMotion(Boolean(enabled)))
      .catch(() => setIsReduceMotion(false));
    const sub = AccessibilityInfo.addEventListener("reduceMotionChanged", (enabled) => {
      setIsReduceMotion(Boolean(enabled));
    });
    return () => {
      if (typeof sub?.remove === "function") sub.remove();
    };
  }, []);

  // Compute zoom bounds using viewport_cover strategy so artwork always covers viewport
  const zoomLimits = useMemo(() => {
    return calculateZoomBounds(CANONICAL_SCENE_BOUNDS, viewport, 0, "viewport_cover");
  }, [viewport]);

  // Pure canonical camera state initialized with viewport_cover so artwork always fills viewport
  const [cameraState, setCameraState] = useState<GardenCameraState>(() => {
    return createCameraFromFitStrategy(CANONICAL_SCENE_BOUNDS, { width: 360, height: 480 }, "viewport_cover");
  });

  const cameraStateRef = useRef<GardenCameraState>(cameraState);
  useEffect(() => {
    cameraStateRef.current = cameraState;
  }, [cameraState]);

  // Selected feature / memory state
  const [selectedNode, setSelectedNode] = useState<GardenNode | null>(null);
  const [selectedMemoryIndex, setSelectedMemoryIndex] = useState<number>(-1);
  const [activeCluster, setActiveCluster] = useState<BotanicalMemoryCluster | null>(null);

  // Horizontal scroll indicator state for scenic/memory strip
  const scrollViewRef = useRef<ScrollView>(null);
  const regionBarRef = useRef<View>(null);
  const scrollOffsetRef = useRef<number>(0);
  const contentWidthRef = useRef<number>(0);
  const containerWidthRef = useRef<number>(0);

  const [scrollState, setScrollState] = useState({
    canScrollLeft: false,
    canScrollRight: false,
  });

  const updateScrollAvailability = useCallback((offset: number, contentW: number, containerW: number) => {
    const canLeft = offset > 8;
    const canRight = offset + containerW < contentW - 8;
    setScrollState((prev) => {
      if (prev.canScrollLeft === canLeft && prev.canScrollRight === canRight) return prev;
      return { canScrollLeft: canLeft, canScrollRight: canRight };
    });
  }, []);

  const handleScroll = useCallback((e: any) => {
    const { contentOffset, contentSize, layoutMeasurement } = e.nativeEvent;
    scrollOffsetRef.current = contentOffset.x;
    contentWidthRef.current = contentSize.width;
    containerWidthRef.current = layoutMeasurement.width;
    updateScrollAvailability(contentOffset.x, contentSize.width, layoutMeasurement.width);
  }, [updateScrollAvailability]);

  const handleContentSizeChange = useCallback((w: number) => {
    contentWidthRef.current = w;
    updateScrollAvailability(scrollOffsetRef.current, w, containerWidthRef.current);
  }, [updateScrollAvailability]);

  const handleScrollViewLayout = useCallback((e: any) => {
    const w = e.nativeEvent.layout.width;
    containerWidthRef.current = w;
    updateScrollAvailability(scrollOffsetRef.current, contentWidthRef.current, w);
  }, [updateScrollAvailability]);

  const handleScrollLeft = useCallback(() => {
    const step = Math.max(140, (containerWidthRef.current || 300) * 0.6);
    const target = Math.max(0, scrollOffsetRef.current - step);
    scrollOffsetRef.current = target;
    scrollViewRef.current?.scrollTo({ x: target, animated: !isReduceMotion });
    updateScrollAvailability(target, contentWidthRef.current, containerWidthRef.current);
  }, [isReduceMotion, updateScrollAvailability]);

  const handleScrollRight = useCallback(() => {
    const step = Math.max(140, (containerWidthRef.current || 300) * 0.6);
    const maxScroll = Math.max(0, contentWidthRef.current - containerWidthRef.current);
    const target = Math.min(maxScroll, scrollOffsetRef.current + step);
    scrollOffsetRef.current = target;
    scrollViewRef.current?.scrollTo({ x: target, animated: !isReduceMotion });
    updateScrollAvailability(target, contentWidthRef.current, containerWidthRef.current);
  }, [isReduceMotion, updateScrollAvailability]);

  // Web wheel event translation for category strip (deltaY -> horizontal scroll without canvas zoom)
  useEffect(() => {
    if (Platform.OS !== "web") return;
    const barEl = regionBarRef.current as any;
    if (!barEl) return;
    const domNode: HTMLElement | null = barEl.tagName ? barEl : (barEl._node ?? null);
    if (!domNode?.addEventListener) return;

    const onRegionWheel = (e: WheelEvent) => {
      if (Math.abs(e.deltaY) > Math.abs(e.deltaX) && e.deltaY !== 0) {
        e.preventDefault();
        e.stopPropagation();
        const maxScroll = Math.max(0, contentWidthRef.current - containerWidthRef.current);
        const nextX = Math.min(maxScroll, Math.max(0, scrollOffsetRef.current + e.deltaY));
        scrollOffsetRef.current = nextX;
        scrollViewRef.current?.scrollTo({ x: nextX, animated: false });
        updateScrollAvailability(nextX, contentWidthRef.current, containerWidthRef.current);
      } else {
        e.stopPropagation();
      }
    };

    domNode.addEventListener("wheel", onRegionWheel, { passive: false });
    return () => {
      domNode.removeEventListener("wheel", onRegionWheel);
    };
  }, [updateScrollAvailability]);

  // Gesture tracking refs
  const canvasRef = useRef<View>(null);
  const dragStartCamera = useRef<GardenCameraState | null>(null);
  const isDraggingRef = useRef(false);
  const lastFocusedFeatureIdRef = useRef<string | null>(null);
  const lastNewGrowthEventRef = useRef<string | null>(null);
  const newGrowthTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [activeNewGrowthHighlight, setActiveNewGrowthHighlight] =
    useState<NewGrowthHighlightTarget | null>(null);

  // Two-finger pinch zoom tracking refs
  const initialPinchDistanceRef = useRef<number | null>(null);
  const initialPinchCameraRef = useRef<GardenCameraState | null>(null);
  const initialPinchFocalRef = useRef<{ x: number; y: number } | null>(null);

  const coupleDNA = useMemo(() => derivePainterlyCoupleDNA(seedString), [seedString]);

  const mvpFoundation = useMemo(
    () =>
      resolveMvpFoundationPresentation(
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

  // Resolved presentation geometry of the world aligning camera and hit testing
  // with active structure scaling, offset, and couple DNA
  const presentationWorld = useMemo(() => {
    return resolveGardenWorldPresentation(world, {
      cropPreset: "middle_distance",
      coupleDNA,
      mvpFoundationMemories: true,
      careEvents,
      totalGrowthUnits,
      careGrowthUnits,
      timeGrowthUnits,
    });
  }, [world, coupleDNA, careEvents, totalGrowthUnits, careGrowthUnits, timeGrowthUnits]);

  // Canonical chronological collection of explorable earned memories
  const explorableMemories = useMemo(() => {
    return getExplorableMemories(presentationWorld, careEvents);
  }, [presentationWorld, careEvents]);

  const lifecycleStage = useMemo(
    () => resolveVisualLifecycleStage(totalGrowthUnits).visualStage,
    [totalGrowthUnits]
  );

  // Stage-aware canonical markers and botanical clusters for high-density touch accessibility
  const botanicalClusters = useMemo(() => {
    const markers = resolveMvpFoundationMemoryMarkers(
      careEvents,
      seedString,
      totalGrowthUnits,
      totalGrowthUnits >= 100
        ? { stagePhase: lifecycleStage.visualAssetStage }
        : undefined
    );
    return buildBotanicalMemoryClusters(markers, { clusterRadiusPx: 24 });
  }, [careEvents, seedString, totalGrowthUnits, lifecycleStage.visualAssetStage]);

  // Active memory item
  const activeMemory: ExplorableMemoryItem | null = useMemo(() => {
    if (selectedMemoryIndex >= 0 && selectedMemoryIndex < explorableMemories.length) {
      return explorableMemories[selectedMemoryIndex];
    }
    return null;
  }, [selectedMemoryIndex, explorableMemories]);

  // Initial layout handler (sets viewport and initializes cover camera)
  const handleLayout = useCallback(
    (e: any) => {
      const { width, height } = e.nativeEvent.layout;
      if (width > 0 && height > 0) {
        const nextVp: Viewport = { width, height };
        setViewport(nextVp);
        if (!hasLayout) {
          setHasLayout(true);
          if (initialCameraMode === "plant_focus") {
            const subphase = calculateAuthoritativeFoundation(
              careEvents.length > 0 ? careEvents : (totalGrowthUnits ?? world.totalGrowthUnits ?? 0)
            ).subphaseKey;
            const initialLimits = calculateZoomBounds(
              CANONICAL_SCENE_BOUNDS,
              nextVp,
              0,
              "viewport_cover"
            );
            const inspectCam = resolvePlantInspectionCamera(
              subphase,
              nextVp,
              initialLimits.minZoom,
              initialLimits.maxZoom
            );
            const coverZoom = Math.min(
              initialLimits.maxZoom,
              Math.max(initialLimits.minZoom, inspectCam.zoom)
            );
            const clampedInspect = clampCameraTarget(
              { x: inspectCam.targetX, y: inspectCam.targetY },
              CANONICAL_SCENE_BOUNDS,
              {
                target: { x: inspectCam.targetX, y: inspectCam.targetY },
                zoom: coverZoom,
              },
              nextVp
            );
            setCameraState({
              targetX: clampedInspect.x,
              targetY: clampedInspect.y,
              zoom: coverZoom,
              viewportWidth: nextVp.width,
              viewportHeight: nextVp.height,
            });
            setCameraMode("plant_focus");
          } else {
            const initialCam = createCameraFromFitStrategy(
              CANONICAL_SCENE_BOUNDS,
              nextVp,
              "viewport_cover"
            );
            setCameraState(initialCam);
          }
        }
      }
    },
    [hasLayout, initialCameraMode, totalGrowthUnits, world.totalGrowthUnits, careEvents.length]
  );

  // Memory focus helper
  const focusOnMemory = useCallback(
    (mem: ExplorableMemoryItem, index: number) => {
      setSelectedMemoryIndex(index);
      const matchingNode =
        presentationWorld.nodes[mem.nodeId] ||
        Object.values(presentationWorld.nodes).find(
          (n) => n.legacyFeatureId === mem.legacyFeatureId || n.id === mem.nodeId
        ) ||
        null;
      setSelectedNode(matchingNode);
      setCameraMode("memory_focus");

      const focusedCam = focusFeatureBounds(
        mem.bounds,
        viewport,
        CANONICAL_SCENE_BOUNDS,
        zoomLimits.minZoom,
        zoomLimits.maxZoom,
        56
      );
      const coverZoom = Math.min(
        zoomLimits.maxZoom,
        Math.max(zoomLimits.minZoom, focusedCam.zoom)
      );
      // Offset targetY downward in world space so the focused element sits in the upper usable area above the bottom detail sheet
      const panelOffsetWorld = coverZoom > 0 ? 90 / coverZoom : 0;
      const clampedFocused = clampCameraTarget(
        { x: focusedCam.targetX, y: focusedCam.targetY + panelOffsetWorld },
        CANONICAL_SCENE_BOUNDS,
        {
          target: { x: focusedCam.targetX, y: focusedCam.targetY + panelOffsetWorld },
          zoom: coverZoom,
        },
        viewport
      );
      setCameraState({
        ...focusedCam,
        zoom: coverZoom,
        targetX: clampedFocused.x,
        targetY: clampedFocused.y,
      });

      try {
        if (mem.accessibilityLabel && AccessibilityInfo.announceForAccessibility) {
          AccessibilityInfo.announceForAccessibility(mem.accessibilityLabel);
        }
      } catch {
        // Non-blocking accessibility announcement fallback
      }
    },
    [presentationWorld.nodes, viewport, zoomLimits]
  );

  // Previous & Next memory navigation
  const handlePrevMemory = useCallback(() => {
    if (explorableMemories.length === 0) return;
    const targetIdx =
      selectedMemoryIndex <= 0
        ? explorableMemories.length - 1
        : selectedMemoryIndex - 1;
    const mem = explorableMemories[targetIdx];
    focusOnMemory(mem, targetIdx);
  }, [explorableMemories, selectedMemoryIndex, focusOnMemory]);

  const handleNextMemory = useCallback(() => {
    if (explorableMemories.length === 0) return;
    const targetIdx =
      selectedMemoryIndex < 0
        ? 0
        : (selectedMemoryIndex + 1) % explorableMemories.length;
    const mem = explorableMemories[targetIdx];
    focusOnMemory(mem, targetIdx);
  }, [explorableMemories, selectedMemoryIndex, focusOnMemory]);

  // Cleanup temporary new-growth highlight timer on unmount
  useEffect(() => {
    return () => {
      if (newGrowthTimerRef.current) {
        clearTimeout(newGrowthTimerRef.current);
        newGrowthTimerRef.current = null;
      }
    };
  }, []);

  // Event-specific new-growth highlight & focus handler (G.5d.1)
  useEffect(() => {
    if (!newGrowthHighlightEventId) {
      lastNewGrowthEventRef.current = null;
      if (newGrowthTimerRef.current) {
        clearTimeout(newGrowthTimerRef.current);
        newGrowthTimerRef.current = null;
      }
      return;
    }
    if (!hasLayout) return;
    if (lastNewGrowthEventRef.current === newGrowthHighlightEventId) return;

    const target = resolveNewGrowthHighlightTarget(
      newGrowthHighlightEventId,
      careEvents,
      explorableMemories
    );
    if (!target) return;

    const focusTimer = setTimeout(() => {
      lastNewGrowthEventRef.current = newGrowthHighlightEventId;
      lastFocusedFeatureIdRef.current = target.nodeId;
      focusOnMemory(target.memory, target.memoryIndex);
      const semanticKey = `${target.eventKind}:${target.eventId}`;
      const containingCluster = findClusterForMemory(botanicalClusters, semanticKey);
      setActiveCluster(
        containingCluster && containingCluster.isGrouped ? containingCluster : null
      );
      setActiveNewGrowthHighlight(target);
      void onNewGrowthHighlightPresented?.(target.eventKind, target.eventId);

      if (newGrowthTimerRef.current) {
        clearTimeout(newGrowthTimerRef.current);
      }
      newGrowthTimerRef.current = setTimeout(() => {
        setActiveNewGrowthHighlight(null);
        newGrowthTimerRef.current = null;
        onNewGrowthHighlightComplete?.();
      }, NEW_GROWTH_HIGHLIGHT_DURATION_MS);
    }, 0);

    return () => {
      clearTimeout(focusTimer);
    };
  }, [
    newGrowthHighlightEventId,
    hasLayout,
    careEvents,
    explorableMemories,
    focusOnMemory,
    botanicalClusters,
    onNewGrowthHighlightPresented,
    onNewGrowthHighlightComplete,
  ]);

  const effectiveNewGrowthHighlight =
    newGrowthHighlightEventId &&
    activeNewGrowthHighlight &&
    activeNewGrowthHighlight.eventId === newGrowthHighlightEventId
      ? activeNewGrowthHighlight
      : null;

  const remainingUnseenEvents = useMemo(
    () =>
      (unseenNewGrowthEvents || []).filter(
        (ev) => ev.id !== effectiveNewGrowthHighlight?.eventId
      ),
    [unseenNewGrowthEvents, effectiveNewGrowthHighlight]
  );

  // Initial feature ID handler (e.g. invoked from Garden Story Player)
  useEffect(() => {
    if (!initialFeatureId) {
      lastFocusedFeatureIdRef.current = null;
      return;
    }
    if (newGrowthHighlightEventId) return;
    if (!hasLayout || lastFocusedFeatureIdRef.current === initialFeatureId) return;
    const memIdx = findMemoryIndexByNodeId(explorableMemories, initialFeatureId);
    if (memIdx >= 0) {
      lastFocusedFeatureIdRef.current = initialFeatureId;
      focusOnMemory(explorableMemories[memIdx], memIdx);
    } else {
      const node = Object.values(presentationWorld.nodes).find(
        (n) => n.legacyFeatureId === initialFeatureId || n.id === initialFeatureId
      );
      if (node) {
        lastFocusedFeatureIdRef.current = initialFeatureId;
        setSelectedNode(node);
        setSelectedMemoryIndex(-1);
        const cam = focusFeatureBounds(
          node.worldBounds,
          viewport,
          CANONICAL_SCENE_BOUNDS,
          zoomLimits.minZoom,
          zoomLimits.maxZoom,
          56
        );
        const coverZoom = Math.min(
          zoomLimits.maxZoom,
          Math.max(zoomLimits.minZoom, cam.zoom)
        );
        const clampedCam = clampCameraTarget(
          { x: cam.targetX, y: cam.targetY },
          CANONICAL_SCENE_BOUNDS,
          { target: { x: cam.targetX, y: cam.targetY }, zoom: coverZoom },
          viewport
        );
        setCameraState({
          ...cam,
          zoom: coverZoom,
          targetX: clampedCam.x,
          targetY: clampedCam.y,
        });
        setCameraMode("explore");
      }
    }
  }, [
    initialFeatureId,
    newGrowthHighlightEventId,
    hasLayout,
    explorableMemories,
    focusOnMemory,
    presentationWorld.nodes,
    viewport,
    zoomLimits,
  ]);

  /**
   * Resolves interaction input mode ("mouse" vs "touch") from a UI interaction event.
   * If pointer type is unavailable, uses a documented conservative fallback appropriate to the platform.
   */
  const resolveInputMode = useCallback((nativeEvent?: any): GardenInputMode => {
    if (nativeEvent) {
      const pointerType = nativeEvent.pointerType;
      if (pointerType === "mouse") return "mouse";
      if (pointerType === "touch" || pointerType === "pen") return "touch";

      const type = nativeEvent.type;
      if (typeof type === "string") {
        if (type.startsWith("mouse")) return "mouse";
        if (type.startsWith("touch")) return "touch";
      }

      if (nativeEvent.touches?.length > 0 || nativeEvent.changedTouches?.length > 0) {
        return "touch";
      }
    }

    // Conservative platform fallback:
    // On web, if running on a fine pointer device (desktop browser with mouse/trackpad), default to "mouse".
    // On mobile touch platforms (iOS, Android), default to "touch" to ensure accessible targets.
    if (Platform.OS === "web") {
      if (
        typeof window !== "undefined" &&
        window.matchMedia &&
        window.matchMedia("(pointer: fine)").matches
      ) {
        return "mouse";
      }
      return "mouse";
    }
    return "touch";
  }, []);

  // Screen tap handler (distinguishing drags from taps via canonical threshold)
  const handleScreenTap = useCallback(
    (screenX: number, screenY: number, inputMode?: GardenInputMode) => {
      const mode = inputMode ?? resolveInputMode();
      const hitNode = resolveNodeAtScreenCoordinate(
        { x: screenX, y: screenY },
        presentationWorld,
        cameraStateRef.current,
        viewport,
        { inputMode: mode }
      );
      setSelectedNode(hitNode);
      if (hitNode?.isEarned) {
        const memIdx = findMemoryIndexByNodeId(
          explorableMemories,
          hitNode.legacyFeatureId || hitNode.id
        );
        if (memIdx >= 0) {
          setSelectedMemoryIndex(memIdx);
          setCameraMode("memory_focus");
          const mem = explorableMemories[memIdx];
          const eventKind =
            mem.source.sourceType === "shared_positive"
              ? "positive_moment"
              : mem.source.sourceType === "completed_reconnection"
              ? "reconnection"
              : mem.source.sourceType;
          const semanticKey = `${eventKind}:${mem.source.sourceId}`;
          const containingCluster = findClusterForMemory(botanicalClusters, semanticKey);
          setActiveCluster(
            containingCluster && containingCluster.isGrouped ? containingCluster : null
          );
          try {
            if (mem.accessibilityLabel && AccessibilityInfo.announceForAccessibility) {
              AccessibilityInfo.announceForAccessibility(mem.accessibilityLabel);
            }
          } catch {}
          return;
        }
      }
      setActiveCluster(null);
      setSelectedMemoryIndex(-1);
      if (hitNode) {
        setCameraMode("explore");
      }
    },
    [presentationWorld, viewport, explorableMemories, resolveInputMode, botanicalClusters]
  );

  // PanResponder for mobile 1-finger pan, 2-finger pinch zoom, and pointer drag with unified threshold
  const panResponder = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onStartShouldSetPanResponderCapture: (e) =>
          Boolean(e.nativeEvent.touches && e.nativeEvent.touches.length >= 2),
        onMoveShouldSetPanResponder: (e, gesture) => {
          if (e.nativeEvent.touches && e.nativeEvent.touches.length >= 2) {
            return true;
          }
          return Math.hypot(gesture.dx, gesture.dy) >= CANONICAL_DRAG_THRESHOLD_PX;
        },
        onPanResponderGrant: (e) => {
          const touches = e.nativeEvent.touches;
          if (touches && touches.length >= 2) {
            const t0 = touches[0];
            const t1 = touches[1];
            initialPinchDistanceRef.current = Math.hypot(
              t0.pageX - t1.pageX,
              t0.pageY - t1.pageY
            );
            initialPinchCameraRef.current = cameraStateRef.current;
            initialPinchFocalRef.current = {
              x: (t0.locationX + t1.locationX) / 2,
              y: (t0.locationY + t1.locationY) / 2,
            };
          } else {
            dragStartCamera.current = cameraStateRef.current;
            initialPinchDistanceRef.current = null;
            initialPinchCameraRef.current = null;
            initialPinchFocalRef.current = null;
          }
          isDraggingRef.current = false;
        },
        onPanResponderMove: (e, gesture) => {
          const touches = e.nativeEvent.touches;
          if (touches && touches.length >= 2) {
            const t0 = touches[0];
            const t1 = touches[1];
            const currentDistance = Math.hypot(
              t0.pageX - t1.pageX,
              t0.pageY - t1.pageY
            );
            const focalPoint = {
              x: (t0.locationX + t1.locationX) / 2,
              y: (t0.locationY + t1.locationY) / 2,
            };

            if (
              !initialPinchDistanceRef.current ||
              !initialPinchCameraRef.current
            ) {
              initialPinchDistanceRef.current = currentDistance;
              initialPinchCameraRef.current = cameraStateRef.current;
              initialPinchFocalRef.current = focalPoint;
              return;
            }

            const distDiff = Math.abs(
              currentDistance - initialPinchDistanceRef.current
            );
            if (
              distDiff >= CANONICAL_DRAG_THRESHOLD_PX ||
              isDraggingRef.current
            ) {
              isDraggingRef.current = true;
              setCameraMode("explore");
              const ratio =
                currentDistance /
                Math.max(1, initialPinchDistanceRef.current);
              const focal =
                initialPinchFocalRef.current || focalPoint;
              const updated = zoomCameraAroundPoint(
                initialPinchCameraRef.current,
                ratio,
                focal,
                CANONICAL_SCENE_BOUNDS,
                zoomLimits.minZoom,
                zoomLimits.maxZoom
              );
              setCameraState(updated);
            }
          } else {
            if (initialPinchDistanceRef.current !== null) {
              initialPinchDistanceRef.current = null;
              initialPinchCameraRef.current = null;
              initialPinchFocalRef.current = null;
              dragStartCamera.current = cameraStateRef.current;
            }

            if (!dragStartCamera.current) {
              dragStartCamera.current = cameraStateRef.current;
            }
            const dist = Math.hypot(gesture.dx, gesture.dy);
            if (dist >= CANONICAL_DRAG_THRESHOLD_PX) {
              isDraggingRef.current = true;
              setCameraMode("explore");
              const updated = panCamera(
                dragStartCamera.current,
                gesture.dx,
                gesture.dy,
                CANONICAL_SCENE_BOUNDS
              );
              setCameraState(updated);
            }
          }
        },
        onPanResponderRelease: (e, gesture) => {
          const dist = Math.hypot(gesture.dx, gesture.dy);
          if (
            !isDraggingRef.current &&
            dist < CANONICAL_DRAG_THRESHOLD_PX &&
            initialPinchDistanceRef.current === null
          ) {
            const locX = e.nativeEvent.locationX;
            const locY = e.nativeEvent.locationY;
            const inputMode = resolveInputMode(e.nativeEvent);
            handleScreenTap(locX, locY, inputMode);
          }
          dragStartCamera.current = null;
          initialPinchDistanceRef.current = null;
          initialPinchCameraRef.current = null;
          initialPinchFocalRef.current = null;
          isDraggingRef.current = false;
        },
        onPanResponderTerminate: () => {
          dragStartCamera.current = null;
          initialPinchDistanceRef.current = null;
          initialPinchCameraRef.current = null;
          initialPinchFocalRef.current = null;
          isDraggingRef.current = false;
        },
        onPanResponderTerminationRequest: () => false,
      }),
    [handleScreenTap, resolveInputMode, zoomLimits]
  );

  // Web mouse-wheel zoom listener with active preventDefault (passive: false)
  useEffect(() => {
    if (Platform.OS !== "web") return;
    const element = canvasRef.current as any;
    if (!element) return;
    const domNode: HTMLElement | null = element.tagName
      ? element
      : (element._node ?? null);
    if (!domNode?.addEventListener) return;

    const onWheelHandler = (e: WheelEvent) => {
      e.preventDefault();
      e.stopPropagation();

      const factor = e.deltaY < 0 ? 1.15 : 0.87;
      const rect = domNode.getBoundingClientRect();
      const screenX = e.clientX - rect.left;
      const screenY = e.clientY - rect.top;

      setCameraMode("explore");
      setCameraState((prev) =>
        zoomCameraAroundPoint(
          prev,
          factor,
          { x: screenX, y: screenY },
          CANONICAL_SCENE_BOUNDS,
          zoomLimits.minZoom,
          zoomLimits.maxZoom
        )
      );
    };

    domNode.addEventListener("wheel", onWheelHandler, { passive: false });
    return () => {
      domNode.removeEventListener("wheel", onWheelHandler);
    };
  }, [zoomLimits]);

  // Zoom In control
  const handleZoomIn = useCallback(() => {
    setCameraMode("explore");
    setCameraState((prev) =>
      zoomCameraAroundPoint(
        prev,
        1.25,
        { x: viewport.width / 2, y: viewport.height / 2 },
        CANONICAL_SCENE_BOUNDS,
        zoomLimits.minZoom,
        zoomLimits.maxZoom
      )
    );
  }, [viewport, zoomLimits]);

  // Zoom Out control
  const handleZoomOut = useCallback(() => {
    setCameraMode("explore");
    setCameraState((prev) =>
      zoomCameraAroundPoint(
        prev,
        0.8,
        { x: viewport.width / 2, y: viewport.height / 2 },
        CANONICAL_SCENE_BOUNDS,
        zoomLimits.minZoom,
        zoomLimits.maxZoom
      )
    );
  }, [viewport, zoomLimits]);

  // Reset View to viewport_cover camera so artwork fills 100% of viewport
  const handleResetView = useCallback(() => {
    const coverCam = createCameraFromFitStrategy(CANONICAL_SCENE_BOUNDS, viewport, "viewport_cover");
    const coverZoom = Math.min(
      zoomLimits.maxZoom,
      Math.max(zoomLimits.minZoom, coverCam.zoom)
    );
    const clampedCover = clampCameraTarget(
      { x: coverCam.targetX, y: coverCam.targetY },
      CANONICAL_SCENE_BOUNDS,
      { target: { x: coverCam.targetX, y: coverCam.targetY }, zoom: coverZoom },
      viewport
    );
    setCameraState({
      ...coverCam,
      zoom: coverZoom,
      targetX: clampedCover.x,
      targetY: clampedCover.y,
    });
    setSelectedNode(null);
    setSelectedMemoryIndex(-1);
    setCameraMode("overview");
  }, [viewport, zoomLimits]);

  // Focus camera on plant at permanent planting anchor without altering object world position or depth
  const handleFocusPlant = useCallback(() => {
    setSelectedNode(null);
    setSelectedMemoryIndex(-1);
    if (cameraMode === "plant_focus") {
      handleResetView();
      return;
    }
    setCameraMode("plant_focus");
    const subphase = calculateAuthoritativeFoundation(
      careEvents.length > 0 ? careEvents : (totalGrowthUnits ?? world.totalGrowthUnits ?? 0)
    ).subphaseKey;
    const inspectCam = resolvePlantInspectionCamera(
      subphase,
      viewport,
      zoomLimits.minZoom,
      zoomLimits.maxZoom
    );
    const coverZoom = Math.min(
      zoomLimits.maxZoom,
      Math.max(zoomLimits.minZoom, inspectCam.zoom)
    );
    const clampedInspect = clampCameraTarget(
      { x: inspectCam.targetX, y: inspectCam.targetY },
      CANONICAL_SCENE_BOUNDS,
      { target: { x: inspectCam.targetX, y: inspectCam.targetY }, zoom: coverZoom },
      viewport
    );
    setCameraState({
      targetX: clampedInspect.x,
      targetY: clampedInspect.y,
      zoom: coverZoom,
      viewportWidth: viewport.width,
      viewportHeight: viewport.height,
    });
  }, [cameraMode, handleResetView, viewport, zoomLimits, totalGrowthUnits, world.totalGrowthUnits, careEvents]);
  const handleInspectPlant = handleFocusPlant;

  // Filter available scenic regions
  const availableRegions = useMemo(() => {
    return ALL_REGIONS.filter((reg) => isScenicRegionAvailable(presentationWorld, reg.id));
  }, [presentationWorld]);

  // Region focus handler
  const handleFocusRegion = useCallback(
    (regionId: ScenicRegion, index: number) => {
      const regBounds = presentationWorld.scenicRegions?.[regionId];
      if (!regBounds) return;
      const focusedCam = focusScenicRegion(
        regBounds,
        viewport,
        CANONICAL_SCENE_BOUNDS,
        zoomLimits.minZoom,
        zoomLimits.maxZoom,
        32
      );
      setCameraState(focusedCam);
      setSelectedNode(null);
      setSelectedMemoryIndex(-1);
      setCameraMode("scenic_focus");

      // Auto-scroll pill into view
      const targetX = Math.max(0, index * 95 - 40);
      scrollOffsetRef.current = targetX;
      scrollViewRef.current?.scrollTo({
        x: targetX,
        animated: !isReduceMotion,
      });
      updateScrollAvailability(targetX, contentWidthRef.current, containerWidthRef.current);
    },
    [presentationWorld, viewport, zoomLimits, isReduceMotion, updateScrollAvailability]
  );

  // Descriptive label for decorative / landscape / structural growth nodes
  const decorativeLabel = useMemo(() => {
    if (!selectedNode || selectedNode.isEarned) return null;
    if (selectedNode.role === "trunk") {
      return mvpFoundation.label || "Planted Acorn";
    }
    if (selectedNode.role === "root") return "Oak Root System";
    if (selectedNode.role === "foliage") return "Canopy Foliage";
    if (selectedNode.role === "branch") return "Living Oak Branch";
    if (selectedNode.role === "terrain_region") {
      if (selectedNode.regionKind === "distant_woodland") return "Ancient Woodland Edge";
      if (selectedNode.regionKind === "distant_hills") return "Distant Hills";
      if (selectedNode.regionKind === "stream_path") return "Natural Clearing Brook";
      return "Wildflower Meadow";
    }
    if (selectedNode.role === "ground_flora") {
      if (selectedNode.floraType === "moss") return "Lush Moss Cushion";
      if (selectedNode.floraType === "clover") return "Four-Leaf Clover Cover";
      if (selectedNode.floraType === "fern") return "Woodland Margin Fern";
      return "Wildflower Flora";
    }
    if (selectedNode.role === "creature_node") {
      return "Garden Pollinator Visitor";
    }
    return "Garden Feature";
  }, [selectedNode, mvpFoundation.label]);

  const decorativeHint = useMemo(() => {
    if (!selectedNode || selectedNode.isEarned) return null;
    if (selectedNode.role === "trunk") {
      return `${mvpFoundation.levelLabel} · ${mvpFoundation.supportingCopy}`;
    }
    return "A living part of your shared sanctuary.";
  }, [selectedNode, mvpFoundation.levelLabel, mvpFoundation.supportingCopy]);

  // Theme-derived colors
  const cardBg = isLight ? "#FFFFFF" : isDim ? "#2A2232" : "#1A1420";
  const cardBorder = isLight ? "rgba(74, 55, 82, 0.12)" : "rgba(224, 214, 230, 0.15)";
  const overlayBg = isLight
    ? "rgba(255, 255, 255, 0.88)"
    : isDim
    ? "rgba(38, 30, 48, 0.88)"
    : "rgba(26, 20, 32, 0.88)";
  const pillActiveBg = isLight ? "#2D1F33" : "#F4EFF6";
  const pillActiveText = isLight ? "#FFFFFF" : "#1A1420";
  const pillInactiveBg = isLight ? "rgba(45, 31, 51, 0.08)" : "rgba(255, 255, 255, 0.12)";
  const pillInactiveText = isLight ? "#4A3752" : "#E0D6E6";

  const subtitleLabel = useMemo(() => {
    if (activeMemory) {
      return `Memory ${activeMemory.index + 1} of ${activeMemory.totalMemories}`;
    }
    if (cameraMode === "scenic_focus") {
      return "Scenic view";
    }
    return "Pan, zoom & tap features";
  }, [activeMemory, cameraMode]);

  return (
    <View
      style={[
        styles.container,
        { backgroundColor: isLight ? "#EFEAE3" : isDim ? "#1C1722" : "#120E18" },
      ]}
      onLayout={handleLayout}
      accessible={true}
      accessibilityLabel="Interactive Garden Exploration"
    >
      {/* 1. Exploration Top Navigation Bar */}
      <View style={[styles.topBar, { backgroundColor: overlayBg, borderColor: cardBorder }]}>
        <Pressable
          style={({ pressed }) => [
            styles.iconButton,
            { backgroundColor: isLight ? "#FFFFFF" : "#2E2436", borderColor: cardBorder },
            pressed && styles.buttonPressed,
          ]}
          onPress={onClose}
          focusable={true}
          accessibilityRole="button"
          accessibilityLabel="Return to garden view"
          accessibilityHint="Exits exploration mode and returns to normal garden card"
          hitSlop={8}
        >
          <Text style={[styles.backIcon, { color: theme.primaryText }]}>‹</Text>
          <Text style={[styles.backLabel, { color: theme.primaryText }]}>Return</Text>
        </Pressable>

        <View style={styles.titleContainer}>
          <Text
            style={[styles.modeTitle, { color: theme.primaryText }]}
            numberOfLines={1}
            ellipsizeMode="tail"
          >
            {viewport.width <= 340 ? "Explore" : "Explore Garden"}
          </Text>
          <Text
            style={[styles.modeSubtitle, { color: theme.secondaryText }]}
            numberOfLines={1}
            ellipsizeMode="tail"
          >
            {subtitleLabel}
          </Text>
        </View>

        <View style={{ flexDirection: "row", gap: 8 }}>
          <Pressable
            style={({ pressed }) => [
              styles.resetButton,
              { backgroundColor: isLight ? "#FFFFFF" : "#2E2436", borderColor: cardBorder },
              pressed && styles.buttonPressed,
            ]}
            onPress={handleFocusPlant}
            focusable={true}
            accessibilityRole="button"
            accessibilityLabel={
              cameraMode === "plant_focus"
                ? "Return camera to the clearing overview"
                : "Focus camera on your plant"
            }
            hitSlop={8}
          >
            <Text style={[styles.resetLabel, { color: theme.primaryAccent }]}>
              {cameraMode === "plant_focus" ? "Back to Overview" : "Focus Plant"}
            </Text>
          </Pressable>

          <Pressable
            style={({ pressed }) => [
              styles.resetButton,
              { backgroundColor: isLight ? "#FFFFFF" : "#2E2436", borderColor: cardBorder },
              pressed && styles.buttonPressed,
            ]}
            onPress={handleResetView}
            focusable={true}
            accessibilityRole="button"
            accessibilityLabel="Reset garden camera"
            hitSlop={8}
          >
            <Text style={[styles.resetLabel, { color: theme.primaryAccent }]}>Reset</Text>
          </Pressable>
        </View>
      </View>

      {/* 2. Interactive SVG Canvas Surface */}
      <View
        ref={canvasRef}
        style={styles.canvasSurface}
        {...panResponder.panHandlers}
      >
        <View pointerEvents="none" style={StyleSheet.absoluteFill}>
          <GardenVisualizer
            seedString={seedString}
            totalGrowthUnits={totalGrowthUnits}
            careGrowthUnits={careGrowthUnits}
            timeGrowthUnits={timeGrowthUnits}
            isResting={isResting}
            compact={false}
            careSignals={careSignals}
            careEvents={careEvents}
            world={presentationWorld}
            camera={cameraState}
            viewport={viewport}
            exploreMode={true}
            cropPreset="middle_distance"
            highlightFeatureId={
              effectiveNewGrowthHighlight?.nodeId ||
              activeMemory?.legacyFeatureId ||
              selectedNode?.legacyFeatureId ||
              selectedNode?.id ||
              null
            }
            highlightVariant={
              effectiveNewGrowthHighlight &&
              (!activeMemory || activeMemory.nodeId === effectiveNewGrowthHighlight.nodeId)
                ? "new_growth"
                : "selection"
            }
            style={styles.fullVisualizer}
          />
        </View>
      </View>

      {/* 2B. Temporary Non-Blocking New-Growth Contextual Banner (G.5d.1, ~8s) */}
      {effectiveNewGrowthHighlight && (
        <View
          pointerEvents="box-none"
          style={styles.newGrowthBannerContainer}
        >
          <View
            style={[
              styles.newGrowthBanner,
              {
                backgroundColor: isLight
                  ? "rgba(255, 252, 244, 0.96)"
                  : "rgba(38, 30, 46, 0.95)",
                borderColor: isLight ? "#E6C875" : "#C4A654",
              },
            ]}
            accessibilityRole="summary"
            accessibilityLabel={`${effectiveNewGrowthHighlight.bannerTitle}. ${effectiveNewGrowthHighlight.bannerSubtitle}`}
          >
            <View style={styles.newGrowthBannerTextCol}>
              <Text
                style={[
                  styles.newGrowthBannerTitle,
                  { color: isLight ? "#5B4214" : "#F5DF9C" },
                ]}
                numberOfLines={1}
              >
                ✦ {effectiveNewGrowthHighlight.bannerTitle}
              </Text>
              <Text
                style={[
                  styles.newGrowthBannerSubtitle,
                  { color: theme.secondaryText },
                ]}
                numberOfLines={2}
              >
                {effectiveNewGrowthHighlight.bannerSubtitle}
              </Text>
              {remainingUnseenEvents.length > 0 && onSelectNextUnseenNewGrowth && (
                <Pressable
                  style={styles.newGrowthNextBtn}
                  onPress={() => {
                    onSelectNextUnseenNewGrowth(remainingUnseenEvents[0].id);
                  }}
                  accessibilityRole="button"
                  accessibilityLabel={`Discover next new element, ${remainingUnseenEvents.length} remaining`}
                  hitSlop={6}
                >
                  <Text
                    style={[
                      styles.newGrowthNextBtnText,
                      { color: theme.primaryAccent },
                    ]}
                  >
                    +{remainingUnseenEvents.length} more new · Next ›
                  </Text>
                </Pressable>
              )}
            </View>
            <Pressable
              style={styles.newGrowthDismissBtn}
              onPress={() => {
                if (newGrowthTimerRef.current) {
                  clearTimeout(newGrowthTimerRef.current);
                  newGrowthTimerRef.current = null;
                }
                setActiveNewGrowthHighlight(null);
                onNewGrowthHighlightComplete?.();
              }}
              accessibilityRole="button"
              accessibilityLabel="Dismiss new growth notice"
              hitSlop={8}
            >
              <Text style={[styles.newGrowthDismissText, { color: theme.mutedText }]}>
                ✕
              </Text>
            </Pressable>
          </View>
        </View>
      )}

      {/* 2C. Interactive Botanical Cluster Selector (G.5f.3 high-density touch accessibility) */}
      {activeCluster && activeCluster.isGrouped && (
        <View
          style={[
            styles.clusterPickerContainer,
            {
              backgroundColor: overlayBg,
              borderColor: cardBorder,
            },
          ]}
          accessibilityRole="summary"
          accessibilityLabel={`${activeCluster.label}. Select any memory in this cluster.`}
        >
          <View style={styles.clusterPickerHeader}>
            <Text
              style={[styles.clusterPickerTitle, { color: theme.primaryText }]}
              numberOfLines={1}
            >
              🌿 {activeCluster.label}
            </Text>
            <Pressable
              onPress={() => setActiveCluster(null)}
              accessibilityRole="button"
              accessibilityLabel="Close cluster selector"
              hitSlop={8}
            >
              <Text style={{ color: theme.mutedText, fontSize: 13, fontWeight: "600" }}>
                ✕
              </Text>
            </Pressable>
          </View>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.clusterPickerChips}
          >
            {activeCluster.members.map((member) => {
              const memberIdx = explorableMemories.findIndex(
                (m) => m.source.sourceId === member.sourceId
              );
              const memberItem = memberIdx >= 0 ? explorableMemories[memberIdx] : null;
              const isSelected = memberIdx >= 0 && memberIdx === selectedMemoryIndex;
              return (
                <Pressable
                  key={member.semanticKey}
                  style={[
                    styles.clusterMemberChip,
                    {
                      backgroundColor: isSelected
                        ? theme.primaryAccent
                        : isLight
                        ? "rgba(244, 241, 249, 0.96)"
                        : "rgba(44, 36, 56, 0.96)",
                      borderColor: isSelected ? theme.primaryAccent : cardBorder,
                    },
                  ]}
                  onPress={() => {
                    if (memberItem && memberIdx >= 0) {
                      focusOnMemory(memberItem, memberIdx);
                    }
                  }}
                  accessibilityRole="button"
                  accessibilityLabel={
                    memberItem
                      ? `Select ${memberItem.source.canonicalHeading}`
                      : `Select memory ${member.sourceId}`
                  }
                >
                  <Text
                    style={{
                      fontSize: 12,
                      fontWeight: "600",
                      color: isSelected ? "#FFFFFF" : theme.primaryText,
                    }}
                    numberOfLines={1}
                  >
                    {memberItem?.source.canonicalHeading || "Shared memory"}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>
        </View>
      )}

      {/* 3. Floating Zoom Controls (+ / -) */}
      <View
        style={[
          styles.zoomControlsGroup,
          {
            backgroundColor: overlayBg,
            borderColor: cardBorder,
          },
        ]}
      >
        <Pressable
          style={({ pressed }) => [
            styles.zoomButton,
            pressed && styles.buttonPressed,
            cameraState.zoom >= zoomLimits.maxZoom && styles.buttonDisabled,
          ]}
          onPress={handleZoomIn}
          disabled={cameraState.zoom >= zoomLimits.maxZoom}
          focusable={true}
          accessibilityRole="button"
          accessibilityLabel="Zoom in"
          accessibilityState={{ disabled: cameraState.zoom >= zoomLimits.maxZoom }}
          hitSlop={8}
        >
          <Text
            style={[
              styles.zoomButtonText,
              {
                color:
                  cameraState.zoom >= zoomLimits.maxZoom
                    ? theme.mutedText
                    : theme.primaryText,
              },
            ]}
          >
            +
          </Text>
        </Pressable>
        <View style={[styles.zoomDivider, { backgroundColor: cardBorder }]} />
        <Pressable
          style={({ pressed }) => [
            styles.zoomButton,
            pressed && styles.buttonPressed,
            cameraState.zoom <= zoomLimits.minZoom && styles.buttonDisabled,
          ]}
          onPress={handleZoomOut}
          disabled={cameraState.zoom <= zoomLimits.minZoom}
          focusable={true}
          accessibilityRole="button"
          accessibilityLabel="Zoom out"
          accessibilityState={{ disabled: cameraState.zoom <= zoomLimits.minZoom }}
          hitSlop={8}
        >
          <Text
            style={[
              styles.zoomButtonText,
              {
                color:
                  cameraState.zoom <= zoomLimits.minZoom
                    ? theme.mutedText
                    : theme.primaryText,
              },
            ]}
          >
            −
          </Text>
        </Pressable>
      </View>

      {/* 4. Scenic Region & Memory Focus Navigator */}
      <View
        ref={regionBarRef}
        style={[styles.regionBar, { backgroundColor: overlayBg, borderColor: cardBorder }]}
        onStartShouldSetResponder={() => true}
        onMoveShouldSetResponder={() => true}
        onResponderTerminationRequest={() => false}
        onPointerDown={Platform.OS === "web" ? (e: any) => e.stopPropagation() : undefined}
      >
        {/* Left scroll navigation control */}
        {scrollState.canScrollLeft && (
          <Pressable
            style={({ pressed }) => [
              styles.scrollButtonLeft,
              {
                backgroundColor: isLight
                  ? "rgba(255, 255, 255, 0.96)"
                  : "rgba(26, 20, 32, 0.96)",
                borderColor: cardBorder,
              },
              pressed && styles.buttonPressed,
            ]}
            onPress={handleScrollLeft}
            focusable={true}
            accessibilityRole="button"
            accessibilityLabel="Scroll categories left"
            accessibilityHint="Scrolls previous category pills into view"
            hitSlop={8}
          >
            <Text style={[styles.scrollNavCue, { color: theme.primaryAccent }]}>‹</Text>
          </Pressable>
        )}

        <ScrollView
          ref={scrollViewRef}
          horizontal
          showsHorizontalScrollIndicator={false}
          onScroll={handleScroll}
          onContentSizeChange={handleContentSizeChange}
          onLayout={handleScrollViewLayout}
          scrollEventThrottle={16}
          contentContainerStyle={[
            styles.regionScrollContent,
            scrollState.canScrollLeft && { paddingLeft: 34 },
            scrollState.canScrollRight && { paddingRight: 34 },
          ]}
        >
          {explorableMemories.length > 0 && (
            <Pressable
              style={({ pressed }) => [
                styles.regionPill,
                {
                  backgroundColor: activeMemory ? pillActiveBg : pillInactiveBg,
                  borderColor: activeMemory ? theme.primaryAccent : cardBorder,
                },
                pressed && styles.buttonPressed,
              ]}
              onPress={() => {
                if (activeMemory) {
                  handleNextMemory();
                } else {
                  focusOnMemory(explorableMemories[0], 0);
                }
              }}
              focusable={true}
              accessibilityRole="button"
              accessibilityLabel={`Browse ${explorableMemories.length} relationship memories`}
              accessibilityState={{ selected: Boolean(activeMemory) }}
              accessibilityHint="Focuses camera on relationship moments grown from your shared care"
              hitSlop={6}
            >
              <Text
                style={[
                  styles.regionPillText,
                  { color: activeMemory ? pillActiveText : pillInactiveText },
                ]}
              >
                Memories ({explorableMemories.length})
              </Text>
            </Pressable>
          )}

          {availableRegions.map((region, idx) => (
            <Pressable
              key={region.id}
              style={({ pressed }) => [
                styles.regionPill,
                {
                  backgroundColor:
                    cameraMode === "scenic_focus" && selectedNode?.scenicRegion === region.id
                      ? pillActiveBg
                      : pillInactiveBg,
                  borderColor: cardBorder,
                },
                pressed && styles.buttonPressed,
              ]}
              onPress={() => handleFocusRegion(region.id, idx + 1)}
              focusable={true}
              accessibilityRole="button"
              accessibilityLabel={`Focus ${region.label}`}
              accessibilityState={{
                selected:
                  cameraMode === "scenic_focus" && selectedNode?.scenicRegion === region.id,
              }}
              accessibilityHint={`Focuses garden camera on the ${region.label} region`}
              hitSlop={6}
            >
              <Text style={[styles.regionPillText, { color: pillInactiveText }]}>
                {region.label}
              </Text>
            </Pressable>
          ))}
        </ScrollView>

        {/* Right scroll navigation control */}
        {scrollState.canScrollRight && (
          <Pressable
            style={({ pressed }) => [
              styles.scrollButtonRight,
              {
                backgroundColor: isLight
                  ? "rgba(255, 255, 255, 0.96)"
                  : "rgba(26, 20, 32, 0.96)",
                borderColor: cardBorder,
              },
              pressed && styles.buttonPressed,
            ]}
            onPress={handleScrollRight}
            focusable={true}
            accessibilityRole="button"
            accessibilityLabel="Scroll categories right"
            accessibilityHint="Scrolls more category pills into view"
            hitSlop={8}
          >
            <Text style={[styles.scrollNavCue, { color: theme.primaryAccent }]}>›</Text>
          </Pressable>
        )}
      </View>

      {/* 5. Selected Memory Preview Card (Earned Feature) */}
      {activeMemory && (
        <View style={[styles.selectionCard, { backgroundColor: cardBg, borderColor: cardBorder }]}>
          <View style={styles.selectionCardHeader}>
            <View style={styles.badgeRow}>
              <View
                style={[
                  styles.kindBadge,
                  {
                    backgroundColor: isLight ? "#F0EBF4" : "#34263E",
                  },
                ]}
              >
                <Text
                  style={[
                    styles.kindBadgeText,
                    { color: theme.primaryAccent },
                  ]}
                >
                  {activeMemory.botanicalRepresentation.toUpperCase()}
                </Text>
              </View>
              <Text style={[styles.memoryCounterTag, { color: theme.secondaryText }]}>
                {`Memory ${activeMemory.index + 1} of ${activeMemory.totalMemories}`}
              </Text>
              {activeMemory.scenicRegion && (
                <Text style={[styles.regionTag, { color: theme.secondaryText }]}>
                  {activeMemory.scenicRegion.replace(/_/g, " ")}
                </Text>
              )}
            </View>

            <Pressable
              style={styles.closeSelectionButton}
              onPress={() => {
                setSelectedNode(null);
                setSelectedMemoryIndex(-1);
                setCameraMode("explore");
              }}
              focusable={true}
              accessibilityRole="button"
              accessibilityLabel="Dismiss feature preview"
              hitSlop={10}
            >
              <Text style={[styles.closeSelectionText, { color: theme.secondaryText }]}>✕</Text>
            </Pressable>
          </View>

          <View style={styles.memoryDetails}>
            <Text style={[styles.featureTitle, { color: theme.primaryText }]}>
              {activeMemory.displayHeadline}
            </Text>
            {activeMemory.displayDateLabel ? (
              <Text style={[styles.featureDate, { color: theme.secondaryText }]}>
                {activeMemory.displayDateLabel}
              </Text>
            ) : null}
            <Text style={[styles.featureHint, { color: theme.secondaryText }]}>
              {activeMemory.explanatoryCopy}
            </Text>
          </View>

          {/* Memory Navigation & Action Row */}
          <View style={styles.memoryActionsRow}>
            <Pressable
              style={({ pressed }) => [
                styles.memoryNavButton,
                { backgroundColor: pillInactiveBg, borderColor: cardBorder },
                pressed && styles.buttonPressed,
              ]}
              onPress={handlePrevMemory}
              focusable={true}
              accessibilityRole="button"
              accessibilityLabel="Previous memory"
              hitSlop={6}
            >
              <Text style={[styles.memoryNavButtonText, { color: theme.primaryText }]}>‹ Prev</Text>
            </Pressable>

            {activeMemory.actionRoute ? (
              <Pressable
                style={({ pressed }) => [
                  styles.memoryActionButton,
                  { backgroundColor: theme.primaryAccent },
                  pressed && styles.buttonPressed,
                ]}
                onPress={() => {
                  if (activeMemory.actionRoute) {
                    router.push(activeMemory.actionRoute as any);
                  }
                }}
                focusable={true}
                accessibilityRole="button"
                accessibilityLabel={`${activeMemory.actionLabel} for ${activeMemory.displayHeadline}`}
                hitSlop={6}
              >
                <Text style={styles.memoryActionButtonText}>
                  {activeMemory.actionLabel} →
                </Text>
              </Pressable>
            ) : (
              <View style={styles.memoryActionPlaceholder} />
            )}

            <Pressable
              style={({ pressed }) => [
                styles.memoryNavButton,
                { backgroundColor: pillInactiveBg, borderColor: cardBorder },
                pressed && styles.buttonPressed,
              ]}
              onPress={handleNextMemory}
              focusable={true}
              accessibilityRole="button"
              accessibilityLabel="Next memory"
              hitSlop={6}
            >
              <Text style={[styles.memoryNavButtonText, { color: theme.primaryText }]}>Next ›</Text>
            </Pressable>
          </View>
        </View>
      )}

      {/* 6. Selected Decorative Botanical Feature (No event source) */}
      {!activeMemory && selectedNode && (
        <View style={[styles.selectionCard, { backgroundColor: cardBg, borderColor: cardBorder }]}>
          <View style={styles.selectionCardHeader}>
            <View style={styles.badgeRow}>
              <View
                style={[
                  styles.kindBadge,
                  {
                    backgroundColor: isLight ? "#E8EFEA" : "#223126",
                  },
                ]}
              >
                <Text
                  style={[
                    styles.kindBadgeText,
                    { color: isLight ? "#2D5A3A" : "#82C194" },
                  ]}
                >
                  {selectedNode.role === "trunk" ? "GROWTH STAGE" : "BOTANICAL FEATURE"}
                </Text>
              </View>
              {selectedNode.scenicRegion && (
                <Text style={[styles.regionTag, { color: theme.secondaryText }]}>
                  {selectedNode.scenicRegion.replace(/_/g, " ")}
                </Text>
              )}
            </View>

            <Pressable
              style={styles.closeSelectionButton}
              onPress={() => {
                setSelectedNode(null);
                setSelectedMemoryIndex(-1);
                setCameraMode("explore");
              }}
              focusable={true}
              accessibilityRole="button"
              accessibilityLabel="Dismiss feature preview"
              hitSlop={10}
            >
              <Text style={[styles.closeSelectionText, { color: theme.secondaryText }]}>✕</Text>
            </Pressable>
          </View>

          <View style={styles.memoryDetails}>
            <Text style={[styles.featureTitle, { color: theme.primaryText }]}>
              {decorativeLabel}
            </Text>
            <Text style={[styles.featureHint, { color: theme.secondaryText }]}>
              {decorativeHint}
            </Text>
          </View>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    width: "100%",
    maxWidth: tokens.layout.appShell,
    height: 580,
    borderRadius: 24,
    overflow: "hidden",
    position: "relative",
    alignSelf: "center",
    shadowColor: "#2D1F33",
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.1,
    shadowRadius: 20,
    elevation: 4,
  },
  topBar: {
    position: "absolute",
    top: 12,
    left: 12,
    right: 12,
    zIndex: 20,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: 16,
    borderWidth: 1,
  },
  iconButton: {
    flexDirection: "row",
    alignItems: "center",
    minWidth: 44,
    minHeight: 44,
    paddingHorizontal: 10,
    borderRadius: 12,
    borderWidth: 1,
    justifyContent: "center",
    flexShrink: 0,
  },
  buttonPressed: {
    opacity: 0.72,
    transform: [{ scale: 0.98 }],
  },
  buttonDisabled: {
    opacity: 0.38,
  },
  backIcon: {
    fontSize: 20,
    fontWeight: "700",
    marginRight: 4,
  },
  backLabel: {
    fontSize: 14,
    fontWeight: "600",
  },
  titleContainer: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    marginHorizontal: 8,
  },
  modeTitle: {
    fontSize: 14,
    fontWeight: "700",
    letterSpacing: 0.3,
    textAlign: "center",
  },
  modeSubtitle: {
    fontSize: 11,
    fontWeight: "500",
    textAlign: "center",
  },
  resetButton: {
    minWidth: 44,
    minHeight: 44,
    paddingHorizontal: 12,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
    flexShrink: 0,
  },
  resetLabel: {
    fontSize: 13,
    fontWeight: "600",
  },
  canvasSurface: {
    ...StyleSheet.absoluteFill,
    cursor: "grab" as any,
    userSelect: "none" as any,
  },
  fullVisualizer: {
    width: "100%",
    height: "100%",
    borderRadius: 0,
    maxWidth: undefined,
    aspectRatio: undefined,
    minHeight: undefined,
  },
  zoomControlsGroup: {
    position: "absolute",
    right: 12,
    top: 76,
    zIndex: 20,
    borderRadius: 12,
    borderWidth: 1,
    overflow: "hidden",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 6,
    elevation: 3,
  },
  zoomButton: {
    width: 44,
    height: 44,
    alignItems: "center",
    justifyContent: "center",
  },
  zoomButtonText: {
    fontSize: 20,
    fontWeight: "600",
    lineHeight: 22,
  },
  zoomDivider: {
    height: 1,
    width: "100%",
  },
  regionBar: {
    position: "absolute",
    bottom: 12,
    left: 12,
    right: 12,
    zIndex: 20,
    borderRadius: 20,
    borderWidth: 1,
    paddingVertical: 8,
    paddingHorizontal: 8,
  },
  regionScrollContent: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 4,
    gap: 8,
  },
  regionPill: {
    minHeight: 44,
    paddingHorizontal: 16,
    borderRadius: 22,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
    flexShrink: 0,
  },
  regionPillText: {
    fontSize: 13,
    fontWeight: "600",
    flexShrink: 0,
  },
  scrollButtonLeft: {
    position: "absolute",
    left: 4,
    top: 6,
    bottom: 6,
    width: 30,
    borderRadius: 15,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
    zIndex: 10,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.15,
    shadowRadius: 3,
    elevation: 3,
  },
  scrollButtonRight: {
    position: "absolute",
    right: 4,
    top: 6,
    bottom: 6,
    width: 30,
    borderRadius: 15,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
    zIndex: 10,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.15,
    shadowRadius: 3,
    elevation: 3,
  },
  scrollNavCue: {
    fontSize: 20,
    fontWeight: "700",
    lineHeight: 22,
  },
  scrollFadeRight: {
    position: "absolute",
    right: 0,
    top: 0,
    bottom: 0,
    width: 28,
    borderTopRightRadius: 20,
    borderBottomRightRadius: 20,
    alignItems: "center",
    justifyContent: "center",
  },
  scrollFadeCue: {
    fontSize: 18,
    fontWeight: "700",
    lineHeight: 20,
  },
  selectionCard: {
    position: "absolute",
    bottom: 74,
    left: 14,
    right: 14,
    zIndex: 25,
    borderRadius: 16,
    borderWidth: 1,
    padding: 14,
    shadowColor: "#2D1F33",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.12,
    shadowRadius: 12,
    elevation: 5,
  },
  selectionCardHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 6,
  },
  badgeRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  kindBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  kindBadgeText: {
    fontSize: 10,
    fontWeight: "700",
    letterSpacing: 0.5,
  },
  memoryCounterTag: {
    fontSize: 11,
    fontWeight: "600",
  },
  regionTag: {
    fontSize: 11,
    fontWeight: "500",
    textTransform: "capitalize",
  },
  closeSelectionButton: {
    minWidth: 32,
    minHeight: 32,
    alignItems: "center",
    justifyContent: "center",
  },
  closeSelectionText: {
    fontSize: 16,
    fontWeight: "600",
  },
  memoryDetails: {
    gap: 2,
  },
  featureTitle: {
    fontSize: 15,
    fontWeight: "700",
  },
  featureDate: {
    fontSize: 12,
    fontWeight: "500",
  },
  featureHint: {
    fontSize: 12,
    fontWeight: "400",
    marginTop: 2,
  },
  memoryActionsRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
    marginTop: 10,
  },
  memoryNavButton: {
    minWidth: 54,
    minHeight: 38,
    paddingHorizontal: 10,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  memoryNavButtonText: {
    fontSize: 13,
    fontWeight: "600",
  },
  memoryActionButton: {
    flex: 1,
    minHeight: 38,
    paddingHorizontal: 12,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
  },
  memoryActionButtonText: {
    color: "#FFFFFF",
    fontSize: 13,
    fontWeight: "600",
  },
  memoryActionPlaceholder: {
    flex: 1,
  },
  newGrowthBannerContainer: {
    position: "absolute",
    top: 66,
    left: 12,
    right: 64,
    zIndex: 18,
  },
  newGrowthBanner: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 8,
    paddingHorizontal: 11,
    borderRadius: 12,
    borderWidth: 1,
    gap: 8,
    shadowColor: "#000",
    shadowOpacity: 0.12,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 2 },
    elevation: 3,
  },
  newGrowthBannerTextCol: {
    flex: 1,
    gap: 2,
  },
  newGrowthBannerTitle: {
    fontSize: 12,
    fontWeight: "700",
    letterSpacing: 0.2,
  },
  newGrowthBannerSubtitle: {
    fontSize: 11,
    lineHeight: 15,
  },
  newGrowthDismissBtn: {
    width: 24,
    height: 24,
    alignItems: "center",
    justifyContent: "center",
  },
  newGrowthDismissText: {
    fontSize: 13,
    fontWeight: "600",
  },
  newGrowthNextBtn: {
    marginTop: 4,
    alignSelf: "flex-start",
  },
  newGrowthNextBtnText: {
    fontSize: 11,
    fontWeight: "700",
  },
  clusterPickerContainer: {
    position: "absolute",
    left: 14,
    right: 68,
    bottom: 158,
    borderRadius: 14,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 10,
    gap: 8,
    zIndex: 18,
    shadowColor: "#000",
    shadowOpacity: 0.14,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 2 },
    elevation: 4,
  },
  clusterPickerHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  clusterPickerTitle: {
    fontSize: 12,
    fontWeight: "700",
    flex: 1,
  },
  clusterPickerChips: {
    flexDirection: "row",
    gap: 6,
    paddingRight: 6,
  },
  clusterMemberChip: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1,
    maxWidth: 180,
  },
});
