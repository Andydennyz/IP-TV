import { useConvexAuth, useQuery } from "convex/react";
import { api } from "@/convex/_generated/api.js";
import type { HistoryEntry } from "@/pages/index/_lib/history.ts";

export type UserSyncData = {
  favorites: string[] | undefined;
  history: HistoryEntry[] | undefined;
  lastChannelId: string | null | undefined;
  isAuthenticated: boolean;
  isLoading: boolean;
};

export function useUserSync(): UserSyncData {
  const { isAuthenticated, isLoading } = useConvexAuth();

  const favorites = useQuery(
    api.sync.getFavorites,
    isAuthenticated ? {} : "skip"
  );
  const history = useQuery(
    api.sync.getHistory,
    isAuthenticated ? {} : "skip"
  );
  const lastChannelId = useQuery(
    api.sync.getPreferences,
    isAuthenticated ? {} : "skip"
  );

  return { favorites, history, lastChannelId, isAuthenticated, isLoading };
}
