/**
 * Purple Garden - Event-Specific New-Growth Highlighting Contract (G.5d.1)
 *
 * Resolves a requested relationship event identifier strictly against authorized
 * Garden care events and canonical explorable memories. Never highlights an
 * arbitrary newest element and never fabricates elements for ineligible or
 * future important dates.
 */

import { getCareFeatureId, type GardenCareEvent } from "../garden-generator";
import {
  findMemoryIndexByNodeId,
  type ExplorableMemoryItem,
} from "./explorable-memories";

export const NEW_GROWTH_HIGHLIGHT_DURATION_MS = 8000;

export interface NewGrowthHighlightTarget {
  eventId: string;
  eventKind: GardenCareEvent["kind"];
  semanticKey: string;
  nodeId: string;
  legacyFeatureId: string;
  memoryIndex: number;
  memory: ExplorableMemoryItem;
  botanicalName: string;
  activityLabel: string;
  eventTitle: string;
  bannerTitle: string;
  bannerSubtitle: string;
}

/**
 * Resolves the authoritative introduction timestamp (ms since epoch) when an
 * event became eligible for shared Garden growth. Never relies solely on a
 * backdated historical occurrence date.
 */
export function resolveEventIntroductionTimestampMs(ev: GardenCareEvent): number {
  if (ev.introducedAt) {
    const t = new Date(ev.introducedAt).getTime();
    if (!isNaN(t)) return t;
  }
  if (ev.kind === "important_date") {
    // G.5g.2: Use authoritative creation timestamp (not scheduled event_date) so newly added
    // future dates are discovered immediately while pre-existing future dates do not backlog.
    const createdMs = ev.createdAt ? new Date(ev.createdAt).getTime() : NaN;
    if (!isNaN(createdMs)) return createdMs;
    const occurredMs = ev.occurredAt ? new Date(ev.occurredAt).getTime() : NaN;
    return isNaN(occurredMs) ? 0 : occurredMs;
  }
  if (ev.kind === "positive_moment") {
    const t = new Date(ev.createdAt || ev.occurredAt).getTime();
    return isNaN(t) ? 0 : t;
  }
  // reconnection (reconnected_at) and completed_challenge (completed_at)
  const t = new Date(ev.occurredAt || ev.createdAt || "").getTime();
  return isNaN(t) ? 0 : t;
}

/**
 * Identifies newly introduced, unacknowledged Garden care events strictly after
 * the shared server-controlled rollout cutoff.
 */
export function resolveUnseenNewGrowthEvents(
  careEvents: readonly GardenCareEvent[],
  rolloutAtIso: string | null | undefined,
  acknowledgedKeys: readonly string[] | ReadonlySet<string>
): GardenCareEvent[] {
  if (!rolloutAtIso || !careEvents.length) return [];
  const rolloutMs = new Date(rolloutAtIso).getTime();
  if (isNaN(rolloutMs)) return [];

  const ackSet =
    acknowledgedKeys instanceof Set
      ? acknowledgedKeys
      : new Set(acknowledgedKeys);

  const unseen = careEvents.filter((ev) => {
    const key = `${ev.kind}:${ev.id}`;
    if (ackSet.has(key)) return false;
    const introMs = resolveEventIntroductionTimestampMs(ev);
    return introMs > rolloutMs;
  });

  return unseen.sort((a, b) => {
    const diff =
      resolveEventIntroductionTimestampMs(a) -
      resolveEventIntroductionTimestampMs(b);
    if (diff !== 0) return diff;
    return a.id.localeCompare(b.id);
  });
}

/**
 * Matches a raw navigation query parameter (event UUID, semantic key, canonical
 * node ID, or legacy feature ID) to an authorized GardenCareEvent.
 */
export function matchAuthorizedCareEvent(
  requestedEventId: string | null | undefined,
  careEvents: readonly GardenCareEvent[]
): GardenCareEvent | null {
  if (!requestedEventId || typeof requestedEventId !== "string") return null;
  const trimmed = requestedEventId.trim();
  if (!trimmed || !careEvents.length) return null;

  for (const ev of careEvents) {
    const semanticKey = `${ev.kind}:${ev.id}`;
    const canonicalNodeId = `earned:${semanticKey}`;
    const legacyId = getCareFeatureId(ev.kind, ev.id);
    if (
      ev.id === trimmed ||
      semanticKey === trimmed ||
      canonicalNodeId === trimmed ||
      legacyId === trimmed
    ) {
      return ev;
    }
  }
  return null;
}

/**
 * Resolves a requested event identifier to its canonical Garden memory target
 * and contextual explanation for temporary new-growth highlighting.
 */
export function resolveNewGrowthHighlightTarget(
  requestedEventId: string | null | undefined,
  careEvents: readonly GardenCareEvent[],
  explorableMemories: readonly ExplorableMemoryItem[]
): NewGrowthHighlightTarget | null {
  const matchedEvent = matchAuthorizedCareEvent(requestedEventId, careEvents);
  if (!matchedEvent || !explorableMemories.length) return null;

  const semanticKey = `${matchedEvent.kind}:${matchedEvent.id}`;
  const canonicalNodeId = `earned:${semanticKey}`;
  const legacyId = getCareFeatureId(matchedEvent.kind, matchedEvent.id);

  let memoryIndex = findMemoryIndexByNodeId(
    explorableMemories as ExplorableMemoryItem[],
    canonicalNodeId
  );
  if (memoryIndex < 0) {
    memoryIndex = findMemoryIndexByNodeId(
      explorableMemories as ExplorableMemoryItem[],
      semanticKey
    );
  }
  if (memoryIndex < 0) {
    memoryIndex = findMemoryIndexByNodeId(
      explorableMemories as ExplorableMemoryItem[],
      matchedEvent.id
    );
  }
  if (memoryIndex < 0) {
    memoryIndex = findMemoryIndexByNodeId(
      explorableMemories as ExplorableMemoryItem[],
      legacyId
    );
  }

  if (memoryIndex < 0) return null;

  const memory = explorableMemories[memoryIndex];
  const botanicalName = memory.botanicalRepresentation;
  const activityLabel = memory.memoryType;
  const eventTitle = (memory.displayHeadline || "").trim();

  const activityNoun =
    activityLabel === "Completed Challenge"
      ? "completed challenge"
      : activityLabel === "Reconnection"
      ? "reconnection"
      : activityLabel === "Important Date"
      ? "important date"
      : "shared good moment";

  const bannerTitle = `New ${botanicalName}`;
  const bannerSubtitle = eventTitle
    ? `Grown from your ${activityNoun}: ${eventTitle}`
    : `Grown from your ${activityNoun}.`;

  return {
    eventId: matchedEvent.id,
    eventKind: matchedEvent.kind,
    semanticKey,
    nodeId: memory.nodeId,
    legacyFeatureId: memory.legacyFeatureId,
    memoryIndex,
    memory,
    botanicalName,
    activityLabel,
    eventTitle,
    bannerTitle,
    bannerSubtitle,
  };
}
