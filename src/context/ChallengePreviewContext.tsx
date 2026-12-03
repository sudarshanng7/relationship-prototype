import React, { createContext, useContext, useState, ReactNode } from "react";

export type ChallengeInvitationPreview = {
  id: string;
  idea: string;
  participant: "me" | "partner" | "both";
  timeframe: string;
  reward: string;
  fallbackReward?: string;
  creatorName: string;
  partnerName?: string;
  reframeTone?: string;
  reframeText?: string;
  shareReframe: boolean;
  gif?: {
    id: string;
    title: string;
    emoji: string;
    caption: string;
    color: string;
    mediaUrl?: string;
    previewUrl?: string;
    slug?: string;
    source?: "mock" | "klipy";
    searchQuery?: string;
  } | null;
  status: "pending" | "accepted" | "declined" | "tweaked" | "completed";
  createdAt: string;
};

export type ShareInvitationInput = Omit<
  ChallengeInvitationPreview,
  "id" | "createdAt" | "status"
> & {
  id?: string;
  createdAt?: string;
  status?: ChallengeInvitationPreview["status"];
};

export type GifDiscoveryDraft = {
  expression: string;
  challengeIdea: string;
  reframeText?: string;
  reframeTone?: string;
  topicKey: string;
  customTopicLabel?: string;
  initialSearchQuery?: string;
};

type ChallengePreviewContextType = {
  activeInvitation: ChallengeInvitationPreview | null;
  shareInvitation: (invitation: ShareInvitationInput) => void;
  updateInvitationStatus: (status: ChallengeInvitationPreview["status"]) => void;
  clearInvitation: () => void;
  gifDiscoveryDraft: GifDiscoveryDraft | null;
  setGifDiscoveryDraft: (draft: GifDiscoveryDraft | null) => void;
  selectedGif: ChallengeInvitationPreview["gif"];
  setSelectedGif: (gif: ChallengeInvitationPreview["gif"]) => void;
};

const ChallengePreviewContext = createContext<
  ChallengePreviewContextType | undefined
>(undefined);

export function ChallengePreviewProvider({
  children,
}: {
  children: ReactNode;
}) {
  const [activeInvitation, setActiveInvitation] =
    useState<ChallengeInvitationPreview | null>(null);
  const [gifDiscoveryDraft, setGifDiscoveryDraft] = useState<GifDiscoveryDraft | null>(null);
  const [selectedGif, setSelectedGif] = useState<ChallengeInvitationPreview["gif"]>(null);

  const shareInvitation = (invitation: ShareInvitationInput) => {
    const fullInvitation: ChallengeInvitationPreview = {
      id: invitation.id || Date.now().toString(),
      createdAt: invitation.createdAt || new Date().toISOString(),
      status: invitation.status || "pending",
      idea: invitation.idea,
      participant: invitation.participant,
      timeframe: invitation.timeframe,
      reward: invitation.reward,
      fallbackReward: invitation.fallbackReward,
      creatorName: invitation.creatorName,
      partnerName: invitation.partnerName,
      reframeTone: invitation.reframeTone,
      reframeText: invitation.reframeText,
      shareReframe: invitation.shareReframe,
      gif: invitation.gif ?? null,
    };
    setActiveInvitation(fullInvitation);
  };

  const updateInvitationStatus = (
    status: ChallengeInvitationPreview["status"]
  ) => {
    setActiveInvitation((prev) => (prev ? { ...prev, status } : null));
  };

  const clearInvitation = () => {
    setActiveInvitation(null);
  };

  return (
    <ChallengePreviewContext.Provider
      value={{
        activeInvitation,
        shareInvitation,
        updateInvitationStatus,
        clearInvitation,
        gifDiscoveryDraft,
        setGifDiscoveryDraft,
        selectedGif,
        setSelectedGif,
      }}
    >
      {children}
    </ChallengePreviewContext.Provider>
  );
}

export function useChallengePreview(): ChallengePreviewContextType {
  const context = useContext(ChallengePreviewContext);
  if (!context) {
    throw new Error(
      "useChallengePreview must be used within a ChallengePreviewProvider"
    );
  }
  return context;
}
