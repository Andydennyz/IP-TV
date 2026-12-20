import { useState, useMemo, useEffect, useCallback, useRef } from "react";
import { useQuery, useMutation, usePaginatedQuery } from "convex/react";
import { toast } from "sonner";
import { api } from "@/convex/_generated/api.js";
import type { ChannelWithLogo, ViewState } from "./index/_lib/types.ts";
import {
  addToHistory as addToLocalHistory,
  loadHistory,
  clearHistory,
  type HistoryEntry,
} from "./index/_lib/history.ts";
import {
  mapD1CatalogChannels,
  parseD1CatalogResponse,
} from "./index/_lib/channel-catalog.ts";
import {
  readCachedCatalog,
  writeCachedCatalog,
} from "./index/_lib/channel-catalog-cache.ts";
import { useUserSync } from "@/hooks/use-user-sync.ts";
import { apiUrl } from "@/lib/api-url.ts";
import Sidebar from "./index/_components/Sidebar.tsx";
import MobileNav from "./index/_components/MobileNav.tsx";
import ChannelList from "./index/_components/ChannelList.tsx";
import VideoPlayer from "./index/_components/VideoPlayer.tsx";
import EpgGuide from "./index/_components/EpgGuide.tsx";
import HistoryPanel from "./index/_components/HistoryPanel.tsx";
import ChannelInfoPanel from "./index/_components/ChannelInfoPanel.tsx";
import KeyboardShortcutsModal from "./index/_components/KeyboardShortcutsModal.tsx";
import GlobalSearch from "./index/_components/GlobalSearch.tsx";

type Channel = ChannelWithLogo;

const FAVORITES_KEY = "streamtv-favorites";
const PAGE_SIZE = 200;

function loadFavorites(): string[] {
  try {
    const raw = localStorage.getItem(FAVORITES_KEY);
    return raw ? (JSON.parse(raw) as string[]) : [];
  } catch {
    return [];
  }
}

function persistFavorites(ids: string[]): void {
  localStorage.setItem(FAVORITES_KEY, JSON.stringify(ids));
}

function clearLocalFavorites(): void {
  localStorage.removeItem(FAVORITES_KEY);
}

export default function Index() {
  const categories = useQuery(api.categories.getAll, {});
  const {
    results: allChannels,
    status: channelsStatus,
    loadMore,
  } = usePaginatedQuery(api.channels.list, import.meta.env.DEV ? {} : "skip", {
    initialNumItems: PAGE_SIZE,
  });

  const setFavoritesMutation = useMutation(api.sync.setFavorites);
  const addToHistoryMutation = useMutation(api.sync.addToHistory);
  const bulkAddHistoryMutation = useMutation(api.sync.bulkAddHistory);
  const setLastChannelMutation = useMutation(api.sync.setLastChannel);

  const {
    favorites: cloudFavorites,
    history: cloudHistory,
    lastChannelId,
    isAuthenticated,
  } = useUserSync();

  const [view, setView] = useState<ViewState>("all");
  const [selectedChannel, setSelectedChannel] = useState<Channel | null>(null);
  const [localFavorites, setLocalFavorites] = useState<string[]>(loadFavorites);
  const [localHistory, setLocalHistory] = useState<HistoryEntry[]>(loadHistory);
  const [d1Channels, setD1Channels] = useState<Channel[]>();
  const [catalogError, setCatalogError] = useState<string>();

  const [infoPanelOpen, setInfoPanelOpen] = useState(false);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const videoRef = useRef<HTMLVideoElement>(null);

  // Track previous auth state to detect sign-in transition
  const prevAuthRef = useRef<boolean>(false);
  const mergedRef = useRef<boolean>(false);

  // Keep loading more pages until all channels are fetched
  useEffect(() => {
    if (import.meta.env.DEV && channelsStatus === "CanLoadMore") {
      loadMore(PAGE_SIZE);
    }
  }, [channelsStatus, loadMore]);

  useEffect(() => {
    if (import.meta.env.DEV) return;

    const controller = new AbortController();
    let active = true;
    let hasCachedCatalog = false;

    const cachePromise = readCachedCatalog()
      .then((cachedChannels) => {
        if (!active || !cachedChannels) return;
        hasCachedCatalog = true;
        setD1Channels(mapD1CatalogChannels(cachedChannels));
      })
      .catch((error: unknown) => {
        console.warn("Could not read the local channel cache", error);
      });

    const refreshCatalog = async () => {
      try {
        const response = await fetch(apiUrl("/api/channels"), {
          signal: controller.signal,
        });
        if (!response.ok) {
          const error = (await response.json().catch(() => null)) as {
            error?: string;
          } | null;
          throw new Error(
            error?.error ??
              `Channel catalog request failed (${response.status}).`,
          );
        }

        const catalog = parseD1CatalogResponse(await response.json());
        if (!active) return;
        setD1Channels(mapD1CatalogChannels(catalog));
        setCatalogError(undefined);
        void writeCachedCatalog(catalog).catch((error: unknown) => {
          console.warn("Could not update the local channel cache", error);
        });
      } catch (error: unknown) {
        if (controller.signal.aborted || !active) return;
        await cachePromise;
        if (!active) return;
        if (hasCachedCatalog) {
          console.warn(
            "Channel refresh failed; continuing with the cached catalog",
            error,
          );
          return;
        }
        console.error(
          "Failed to load the Cloudflare D1 channel catalog",
          error,
        );
        setCatalogError(
          error instanceof Error ? error.message : "Unable to load channels.",
        );
      }
    };

    void refreshCatalog();

    return () => {
      active = false;
      controller.abort();
    };
  }, []);

  const channels = import.meta.env.DEV ? allChannels : d1Channels;

  // On sign-in transition: merge local data into cloud then clear localStorage
  useEffect(() => {
    const wasAuth = prevAuthRef.current;
    prevAuthRef.current = isAuthenticated;

    if (!wasAuth && isAuthenticated && !mergedRef.current) {
      // Cloud data must be loaded before we can merge
      if (cloudFavorites === undefined || cloudHistory === undefined) return;
      mergedRef.current = true;

      const localFavs = loadFavorites();
      const mergedFavs = Array.from(new Set([...cloudFavorites, ...localFavs]));

      const localHist = loadHistory();
      // Merge histories, deduplicate by channelId keeping newest watchedAt
      const histMap = new Map<string, HistoryEntry>();
      for (const entry of [...cloudHistory, ...localHist]) {
        const existing = histMap.get(entry.channelId);
        if (!existing || entry.watchedAt > existing.watchedAt) {
          histMap.set(entry.channelId, entry);
        }
      }
      const mergedHist = Array.from(histMap.values())
        .sort((a, b) => b.watchedAt.localeCompare(a.watchedAt))
        .slice(0, 20);

      // Push to cloud
      const migrations: Promise<unknown>[] = [
        setFavoritesMutation({ channelIds: mergedFavs }),
      ];
      if (mergedHist.length > 0) {
        migrations.push(bulkAddHistoryMutation({ entries: mergedHist }));
      }

      void Promise.all(migrations).then(
        () => {
          clearLocalFavorites();
          clearHistory();
          setLocalFavorites([]);
          setLocalHistory([]);
        },
        (error: unknown) => {
          console.error("Failed to sync local favorites and history", error);
          toast.error("Could not sync your local favorites and history.");
        },
      );
    }

    if (!isAuthenticated) {
      mergedRef.current = false;
    }
  }, [
    isAuthenticated,
    cloudFavorites,
    cloudHistory,
    setFavoritesMutation,
    bulkAddHistoryMutation,
  ]);

  // Effective favorites/history: cloud when authenticated, local otherwise
  const favorites = isAuthenticated
    ? (cloudFavorites ?? localFavorites)
    : localFavorites;
  const history = isAuthenticated
    ? (cloudHistory ?? localHistory)
    : localHistory;

  const initialChannel = useMemo(() => {
    if (selectedChannel || !channels || channels.length === 0) return null;
    if (isAuthenticated && lastChannelId === undefined) return null;

    const targetId = isAuthenticated ? lastChannelId : null;
    return targetId
      ? (channels.find((channel) => channel._id === targetId) ??
          channels[0] ??
          null)
      : (channels[0] ?? null);
  }, [channels, isAuthenticated, lastChannelId, selectedChannel]);
  const currentChannel = selectedChannel ?? initialChannel;

  const selectChannel = useCallback(
    (channel: Channel) => {
      setSelectedChannel(channel);
      if (isAuthenticated) {
        void addToHistoryMutation({
          channelId: channel._id,
          channelName: channel.name,
          channelNumber: channel.number,
          logoColor: channel.logoColor,
          watchedAt: new Date().toISOString(),
        });
        void setLastChannelMutation({ channelId: channel._id });
      } else {
        addToLocalHistory(channel);
        setLocalHistory(loadHistory());
      }
    },
    [isAuthenticated, addToHistoryMutation, setLastChannelMutation],
  );

  // Auto-select channel on load: prefer lastChannelId from cloud/local, else first channel
  const autoSelectedRef = useRef(false);
  useEffect(() => {
    if (autoSelectedRef.current || selectedChannel || !initialChannel) return;
    autoSelectedRef.current = true;
    if (isAuthenticated) {
      void setLastChannelMutation({ channelId: initialChannel._id });
    }
  }, [
    initialChannel,
    isAuthenticated,
    selectedChannel,
    setLastChannelMutation,
  ]);

  const filteredChannels = useMemo(() => {
    const availableChannels = channels ?? [];
    if (view === "all") return availableChannels;
    if (view === "favorites") {
      const favoriteIds = new Set(favorites);
      return availableChannels.filter((ch) => favoriteIds.has(ch._id));
    }
    return availableChannels.filter((ch) => ch.categoryId === view);
  }, [channels, view, favorites]);

  const toggleFavorite = useCallback(
    (channelId: string) => {
      if (isAuthenticated) {
        const current = cloudFavorites ?? [];
        const next = current.includes(channelId)
          ? current.filter((id) => id !== channelId)
          : [...current, channelId];
        void setFavoritesMutation({ channelIds: next });
      } else {
        setLocalFavorites((prev) => {
          const next = prev.includes(channelId)
            ? prev.filter((id) => id !== channelId)
            : [...prev, channelId];
          persistFavorites(next);
          return next;
        });
      }
    },
    [isAuthenticated, cloudFavorites, setFavoritesMutation],
  );

  // Global hotkeys: M = mute, F = fullscreen, H = favorite, I = info, ? = help
  const handleGlobalKey = useCallback(
    (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement).tagName;
      if (
        tag === "INPUT" ||
        tag === "TEXTAREA" ||
        (e.target as HTMLElement).isContentEditable
      )
        return;
      if (shortcutsOpen || searchOpen) return;

      const video = videoRef.current;

      switch (e.key) {
        case "/":
          e.preventDefault();
          setSearchOpen(true);
          break;
        case "m":
        case "M":
          if (video) {
            video.muted = !video.muted;
          }
          break;
        case "f":
        case "F":
          if (!document.fullscreenElement) {
            const container = video?.closest(".video-container");
            void (container ?? video)?.requestFullscreen?.();
          } else {
            void document.exitFullscreen();
          }
          break;
        case "h":
        case "H":
          if (currentChannel) toggleFavorite(currentChannel._id);
          break;
        case "i":
        case "I":
          setInfoPanelOpen((v) => !v);
          break;
        case "?":
          setShortcutsOpen(true);
          break;
        default:
          break;
      }
    },
    [currentChannel, shortcutsOpen, searchOpen, toggleFavorite],
  );

  useEffect(() => {
    window.addEventListener("keydown", handleGlobalKey);
    return () => window.removeEventListener("keydown", handleGlobalKey);
  }, [handleGlobalKey]);

  const categoryName = useMemo(() => {
    if (!currentChannel) return "";
    return (
      (categories ?? []).find((c) => c._id === currentChannel.categoryId)
        ?.name ?? ""
    );
  }, [currentChannel, categories]);

  const isChannelsLoading = import.meta.env.DEV
    ? channelsStatus === "LoadingFirstPage"
    : channels === undefined && catalogError === undefined;
  const isLoading = categories === undefined || isChannelsLoading;

  return (
    <div className="flex h-[100dvh] overflow-hidden bg-background select-none">
      {/* Desktop sidebar – hidden on mobile */}
      <Sidebar
        categories={categories ?? []}
        view={view}
        onSelectView={setView}
        isLoading={isLoading}
        favoritesCount={favorites.length}
        historyCount={history.length}
        onOpenSearch={() => setSearchOpen(true)}
      />

      {/* Main content area */}
      <div className="flex-1 flex flex-col overflow-hidden min-w-0 pb-14 md:pb-0">
        {view === "epg" ? (
          <EpgGuide
            onSelectChannel={(channel) => {
              selectChannel(channel);
              setView("all");
            }}
          />
        ) : view === "history" ? (
          <HistoryPanel
            history={history}
            channels={channels ?? []}
            onSelectChannel={(channel) => {
              selectChannel(channel);
              setView("all");
            }}
            onClear={() => {
              if (!isAuthenticated) {
                clearHistory();
                setLocalHistory([]);
              }
            }}
          />
        ) : (
          <div className="flex-1 flex flex-col md:flex-row overflow-hidden min-h-0">
            {/* Video player fills the remaining desktop space; channels stay browsable beside it. */}
            <div
              className="relative flex min-w-0 min-h-[220px] overflow-hidden order-1 md:order-2 h-[42dvh] max-h-[380px] md:flex-1 md:h-full md:max-h-none md:min-h-0"
            >
              <VideoPlayer
                ref={videoRef}
                channel={currentChannel}
                isAppLoading={isChannelsLoading}
                onInfoToggle={() => setInfoPanelOpen((v) => !v)}
                infoOpen={infoPanelOpen}
              />
              <ChannelInfoPanel
                channel={currentChannel}
                categoryName={categoryName}
                isFavorite={
                  currentChannel
                    ? favorites.includes(currentChannel._id)
                    : false
                }
                onToggleFavorite={toggleFavorite}
                onClose={() => setInfoPanelOpen(false)}
                open={infoPanelOpen}
              />
            </div>

            {/* Channel cards – scroll below the player on mobile, beside it on desktop */}
            <div className="order-2 md:order-1 flex-1 md:flex-none md:w-[clamp(340px,38vw,560px)] md:shrink-0 min-w-0 md:h-full overflow-hidden border-t md:border-t-0 md:border-r border-border">
              <ChannelList
                channels={filteredChannels}
                loadError={catalogError}
                currentChannel={currentChannel}
                onSelectChannel={selectChannel}
                favorites={favorites}
                onToggleFavorite={toggleFavorite}
                isLoading={isChannelsLoading}
                view={view}
              />
            </div>
          </div>
        )}
      </div>

      {/* Mobile bottom navigation bar – hidden on desktop */}
      <MobileNav
        categories={categories ?? []}
        view={view}
        onSelectView={setView}
        isLoading={isLoading}
        favoritesCount={favorites.length}
        historyCount={history.length}
        onOpenSearch={() => setSearchOpen(true)}
      />

      <GlobalSearch
        open={searchOpen}
        onOpenChange={setSearchOpen}
        onSelectChannel={(channel) => {
          selectChannel(channel);
          // Return to the player from Guide/History so the tuned channel is visible
          if (view === "epg" || view === "history") setView("all");
        }}
      />

      <KeyboardShortcutsModal
        open={shortcutsOpen}
        onClose={() => setShortcutsOpen(false)}
      />
    </div>
  );
}
