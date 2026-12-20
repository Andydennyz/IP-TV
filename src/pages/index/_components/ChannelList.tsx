import { useState, useEffect, useRef, useCallback, useMemo } from "react";
import { Heart, Tv, Search, X, Wifi, ArrowUpDown } from "lucide-react";
import { cn } from "@/lib/utils.ts";
import { Skeleton } from "@/components/ui/skeleton.tsx";
import {
  Empty,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
  EmptyDescription,
} from "@/components/ui/empty.tsx";
import { useDebounce } from "@/hooks/use-debounce.ts";
import type { ChannelWithLogo, ViewState } from "../_lib/types.ts";
import ChannelLogo from "./ChannelLogo.tsx";

type Channel = ChannelWithLogo;

type Props = {
  channels: Channel[];
  currentChannel: Channel | null;
  onSelectChannel: (channel: Channel) => void;
  favorites: string[];
  onToggleFavorite: (channelId: string) => void;
  isLoading: boolean;
  loadError?: string;
  view: ViewState; // Resets search when the view changes
};

// Highlights the query match inside text
function HighlightMatch({ text, query }: { text: string; query: string }) {
  if (!query.trim()) return <>{text}</>;
  const escaped = query.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const parts = text.split(new RegExp(`(${escaped})`, "gi"));
  return (
    <>
      {parts.map((part, i) =>
        part.toLowerCase() === query.toLowerCase() ? (
          <mark
            key={i}
            className="bg-primary/25 text-primary not-italic rounded-sm"
          >
            {part}
          </mark>
        ) : (
          <span key={i}>{part}</span>
        ),
      )}
    </>
  );
}

type SortOrder = "number" | "name";
const CHANNEL_CARD_MIN_WIDTH = 168;
const CHANNEL_CARD_HEIGHT = 148;
const CHANNEL_CARD_GAP = 12;
const CHANNEL_CARD_ROW_HEIGHT = CHANNEL_CARD_HEIGHT + CHANNEL_CARD_GAP;
const OVERSCAN_ROWS = 2;

export default function ChannelList({
  channels,
  currentChannel,
  onSelectChannel,
  favorites,
  onToggleFavorite,
  isLoading,
  loadError,
  view,
}: Props) {
  const [searchState, setSearchState] = useState({ view, query: "" });
  const searchQuery = searchState.view === view ? searchState.query : "";
  const [debouncedSearch] = useDebounce(searchState, 180);
  const debouncedQuery =
    searchState.view === view && debouncedSearch.view === view
      ? debouncedSearch.query
      : "";
  const [liveOnlyState, setLiveOnlyState] = useState({ view, enabled: false });
  const liveOnly = liveOnlyState.view === view && liveOnlyState.enabled;
  const [sortOrder, setSortOrder] = useState<SortOrder>("number");
  const [scrollTop, setScrollTop] = useState(0);
  const [viewport, setViewport] = useState({ width: 480, height: 640 });
  const searchRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);

  const displayChannels = useMemo(() => {
    let list = channels;
    if (debouncedQuery.trim() !== "") {
      const q = debouncedQuery.toLowerCase();
      list = list.filter(
        (ch) =>
          ch.name.toLowerCase().includes(q) ||
          ch.description.toLowerCase().includes(q) ||
          String(ch.number).includes(q),
      );
    }
    if (liveOnly) {
      list = list.filter((ch) => ch.isLive);
    }
    if (sortOrder === "name") {
      list = [...list].sort((a, b) => a.name.localeCompare(b.name));
    }
    return list;
  }, [channels, debouncedQuery, liveOnly, sortOrder]);

  const channelIndices = useMemo(
    () =>
      new Map(displayChannels.map((channel, index) => [channel._id, index])),
    [displayChannels],
  );
  const favoriteIds = useMemo(() => new Set(favorites), [favorites]);
  const liveCount = useMemo(
    () => channels.filter((channel) => channel.isLive).length,
    [channels],
  );
  const columns = Math.max(
    1,
    Math.floor(
      (viewport.width + CHANNEL_CARD_GAP) /
        (CHANNEL_CARD_MIN_WIDTH + CHANNEL_CARD_GAP),
    ),
  );
  const columnWidth = viewport.width / columns;
  const rowCount = Math.ceil(displayChannels.length / columns);
  const firstVisibleRow = Math.max(
    0,
    Math.floor(scrollTop / CHANNEL_CARD_ROW_HEIGHT) - OVERSCAN_ROWS,
  );
  const lastVisibleRow = Math.min(
    rowCount,
    Math.ceil((scrollTop + viewport.height) / CHANNEL_CARD_ROW_HEIGHT) +
      OVERSCAN_ROWS,
  );
  const firstVisibleIndex = Math.max(
    0,
    firstVisibleRow * columns,
  );
  const visibleChannels = displayChannels.slice(
    firstVisibleIndex,
    Math.min(displayChannels.length, lastVisibleRow * columns),
  );
  const currentChannelItemIndex = currentChannel
    ? channelIndices.get(currentChannel._id)
    : undefined;
  const currentChannelRow =
    currentChannelItemIndex === undefined
      ? undefined
      : Math.floor(currentChannelItemIndex / columns);

  useEffect(() => {
    const element = listRef.current;
    if (!element || currentChannelRow === undefined) return;

    const channelTop = currentChannelRow * CHANNEL_CARD_ROW_HEIGHT;
    const channelBottom = channelTop + CHANNEL_CARD_ROW_HEIGHT;
    if (channelTop < element.scrollTop) {
      element.scrollTop = channelTop;
      setScrollTop(channelTop);
    } else if (channelBottom > element.scrollTop + element.clientHeight) {
      const nextScrollTop = channelBottom - element.clientHeight;
      element.scrollTop = nextScrollTop;
      setScrollTop(nextScrollTop);
    }
  }, [currentChannel?._id, currentChannelRow]);

  useEffect(() => {
    const element = listRef.current;
    if (!element) return;

    const updateViewport = () => {
      const width = element.clientWidth || 480;
      const height = element.clientHeight || 640;
      setViewport((current) =>
        current.width === width && current.height === height
          ? current
          : { width, height },
      );
    };
    updateViewport();

    if (typeof ResizeObserver !== "undefined") {
      const observer = new ResizeObserver(updateViewport);
      observer.observe(element);
      return () => observer.disconnect();
    }

    window.addEventListener("resize", updateViewport);
    return () => window.removeEventListener("resize", updateViewport);
  }, []);

  useEffect(() => {
    if (listRef.current) listRef.current.scrollTop = 0;
    setScrollTop(0);
  }, [view, debouncedQuery, liveOnly, sortOrder]);

  // Keyboard navigation:
  //   ↑ / ↓  – switch channel immediately (TV-remote style)
  //   Esc     – clear search and blur
  // ("/" opens global search, handled on the page)
  const handleKeyDown = useCallback(
    (e: KeyboardEvent) => {
      const isSearchFocused = document.activeElement === searchRef.current;
      const target = e.target as HTMLElement;
      // Ignore keys typed into other inputs (e.g. the global search dialog)
      const inOtherInput =
        !isSearchFocused &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.isContentEditable);
      if (inOtherInput) return;

      if (e.key === "Escape") {
        setSearchState({ view, query: "" });
        searchRef.current?.blur();
        return;
      }

      // Arrow keys work when search is NOT focused
      if (isSearchFocused) return;

      if (
        e.key === "ArrowDown" ||
        e.key === "ArrowUp" ||
        e.key === "ArrowLeft" ||
        e.key === "ArrowRight"
      ) {
        e.preventDefault();
        const currentIdx = currentChannel
          ? (channelIndices.get(currentChannel._id) ?? -1)
          : -1;
        const baseIndex = Math.max(0, currentIdx);
        let newIdx = baseIndex;
        if (e.key === "ArrowDown") {
          newIdx = Math.min(baseIndex + columns, displayChannels.length - 1);
        } else if (e.key === "ArrowUp") {
          newIdx = Math.max(baseIndex - columns, 0);
        } else if (e.key === "ArrowRight") {
          newIdx = Math.min(baseIndex + 1, displayChannels.length - 1);
        } else {
          newIdx = Math.max(baseIndex - 1, 0);
        }

        if (displayChannels.length > 0 && newIdx !== currentIdx) {
          const target = displayChannels[newIdx];
          if (target) onSelectChannel(target);
        }
      }
    },
    [
      displayChannels,
      channelIndices,
      currentChannel,
      columns,
      onSelectChannel,
      view,
    ],
  );

  useEffect(() => {
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [handleKeyDown]);

  const isFiltering = debouncedQuery.trim() !== "" || liveOnly;
  return (
    <div className="w-full h-full bg-card flex flex-col overflow-hidden">
      {/* Panel header */}
      <div className="px-4 py-3 border-b border-border flex items-center justify-between shrink-0">
        <h2 className="text-[9px] font-semibold text-muted-foreground uppercase tracking-widest">
          Channels
        </h2>
        {!isLoading && (
          <span className="text-[11px] text-muted-foreground tabular-nums">
            {isFiltering ? (
              <>
                <span className="text-primary">{displayChannels.length}</span>
                <span className="text-muted-foreground/40">
                  {" "}
                  / {channels.length}
                </span>
              </>
            ) : (
              channels.length
            )}
          </span>
        )}
      </div>

      {/* Search bar */}
      {!isLoading && (
        <div className="px-3 py-2 border-b border-border/50 shrink-0">
          <div className="relative flex items-center">
            <Search className="absolute left-2.5 w-3.5 h-3.5 text-muted-foreground/35 pointer-events-none" />
            <input
              ref={searchRef}
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchState({ view, query: e.target.value })}
              placeholder="Filter this list…"
              className={cn(
                "w-full bg-muted/50 text-foreground text-[13px]",
                "pl-8 py-1.5 rounded-md border border-border/40",
                "placeholder:text-muted-foreground/30",
                "focus:outline-none focus:border-primary/40 focus:bg-muted/70",
                "transition-colors",
                searchQuery ? "pr-8" : "pr-3",
              )}
            />
            {searchQuery && (
              <button
                onClick={() => {
                  setSearchState({ view, query: "" });
                  searchRef.current?.focus();
                }}
                className="absolute right-2 text-muted-foreground/40 hover:text-foreground transition-colors"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>
      )}

      {/* Filter chips */}
      {!isLoading && (
        <div className="px-3 py-2 border-b border-border/50 flex items-center gap-1.5 shrink-0">
          {/* Live Only chip */}
          <button
            onClick={() =>
              setLiveOnlyState((previous) => ({
                view,
                enabled: !(previous.view === view && previous.enabled),
              }))
            }
            className={cn(
              "flex items-center gap-1 text-[10px] font-semibold px-2 py-1 rounded-full border transition-all duration-150 cursor-pointer",
              liveOnly
                ? "bg-red-600/20 border-red-500/40 text-red-400"
                : "bg-muted/50 border-border/40 text-muted-foreground hover:text-foreground hover:border-border",
            )}
          >
            <Wifi className="w-2.5 h-2.5" />
            Live Only
            {liveCount > 0 && (
              <span
                className={cn(
                  "ml-0.5 rounded-full px-1 text-[9px]",
                  liveOnly
                    ? "bg-red-500/20 text-red-300"
                    : "bg-muted text-muted-foreground/60",
                )}
              >
                {liveCount}
              </span>
            )}
          </button>

          {/* Sort toggle */}
          <button
            onClick={() =>
              setSortOrder((s) => (s === "number" ? "name" : "number"))
            }
            title={
              sortOrder === "number"
                ? "Sorted by channel number — click to sort A–Z"
                : "Sorted A–Z — click to sort by number"
            }
            className={cn(
              "flex items-center gap-1 text-[10px] font-semibold px-2 py-1 rounded-full border transition-all duration-150 cursor-pointer ml-auto shrink-0",
              sortOrder === "name"
                ? "bg-primary/15 border-primary/30 text-primary"
                : "bg-muted/50 border-border/40 text-muted-foreground hover:text-foreground hover:border-border",
            )}
          >
            <ArrowUpDown className="w-2.5 h-2.5" />
            {sortOrder === "number" ? "CH#" : "A–Z"}
          </button>
        </div>
      )}

      {/* Scrollable channel list */}
      <div
        ref={listRef}
        onScroll={(event) => setScrollTop(event.currentTarget.scrollTop)}
        className="flex-1 overflow-y-auto"
      >
        {isLoading ? (
          <div className="grid grid-cols-2 gap-3 p-3 xl:grid-cols-3">
            {Array.from({ length: 6 }).map((_, i) => (
              <div
                key={i}
                className="flex h-[148px] flex-col items-center justify-between rounded-xl border border-border/60 bg-muted/20 p-3"
              >
                <Skeleton className="h-3 w-12 self-start" />
                <Skeleton className="h-14 w-14 rounded-xl" />
                <div className="w-full space-y-1.5">
                  <Skeleton className="h-3 w-3/4 mx-auto" />
                  <Skeleton className="h-2.5 w-1/2 mx-auto" />
                </div>
              </div>
            ))}
          </div>
        ) : displayChannels.length === 0 ? (
          <div className="p-6">
            <Empty>
              <EmptyHeader>
                <EmptyMedia variant="icon">
                  <Tv />
                </EmptyMedia>
                <EmptyTitle>
                  {loadError
                    ? "Unable to load channels"
                    : isFiltering
                      ? "No results"
                      : "No channels"}
                </EmptyTitle>
                <EmptyDescription>
                  {loadError ??
                    (isFiltering
                      ? `Nothing matched "${debouncedQuery}"`
                      : "Nothing to show in this view")}
                </EmptyDescription>
              </EmptyHeader>
            </Empty>
          </div>
        ) : (
          <div
            className="relative"
            style={{ height: rowCount * CHANNEL_CARD_ROW_HEIGHT }}
          >
            {visibleChannels.map((channel, visibleIndex) => {
              const channelIndex = firstVisibleIndex + visibleIndex;
              const row = Math.floor(channelIndex / columns);
              const column = channelIndex % columns;
              const isActive = currentChannel?._id === channel._id;
              const isFav = favoriteIds.has(channel._id);

              return (
                <div
                  key={channel._id}
                  data-active={isActive}
                  style={{
                    position: "absolute",
                    top: row * CHANNEL_CARD_ROW_HEIGHT + CHANNEL_CARD_GAP / 2,
                    left: column * columnWidth + CHANNEL_CARD_GAP / 2,
                    height: CHANNEL_CARD_HEIGHT,
                    width: columnWidth - CHANNEL_CARD_GAP,
                  }}
                  className="group"
                >
                  <button
                    type="button"
                    aria-label={`Play ${channel.name}`}
                    aria-pressed={isActive}
                    onClick={() => onSelectChannel(channel)}
                    className={cn(
                      "relative flex h-full w-full flex-col items-center justify-between overflow-hidden rounded-xl border p-3 text-center",
                      "bg-gradient-to-br from-card via-card to-muted/50 shadow-sm transition-all duration-150",
                      "hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-lg hover:shadow-primary/5",
                      "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/60",
                      isActive
                        ? "border-primary/60 bg-primary/10 shadow-md shadow-primary/10"
                        : "border-border/60",
                    )}
                  >
                    <div className="flex w-full items-center justify-between pr-7">
                      <span className="rounded-md bg-background/70 px-1.5 py-0.5 font-mono text-[10px] tabular-nums text-muted-foreground">
                        CH {channel.number}
                      </span>
                      {channel.isLive && (
                        <span className="flex items-center gap-1 rounded-full bg-red-500/15 px-1.5 py-0.5 text-[8px] font-bold uppercase tracking-wider text-red-400">
                          <span className="h-1.5 w-1.5 rounded-full bg-red-500 animate-pulse" />
                          Live
                        </span>
                      )}
                    </div>

                    <ChannelLogo
                      name={channel.name}
                      color={channel.logoColor}
                      logoUrl={channel.logoUrl}
                      className="!h-14 !w-14 rounded-2xl text-lg shadow-md ring-1 ring-white/10"
                    />

                    <div className="w-full min-w-0">
                      <p
                        className={cn(
                          "truncate text-xs font-semibold",
                          isActive ? "text-primary" : "text-foreground",
                        )}
                      >
                        <HighlightMatch
                          text={channel.name}
                          query={debouncedQuery}
                        />
                      </p>
                      <p className="mt-0.5 truncate text-[10px] text-muted-foreground/60">
                        <HighlightMatch
                          text={channel.description}
                          query={debouncedQuery}
                        />
                      </p>
                    </div>
                  </button>

                  <button
                    type="button"
                    aria-label={
                      isFav
                        ? `Remove ${channel.name} from favorites`
                        : `Add ${channel.name} to favorites`
                    }
                    onClick={(e) => {
                      onToggleFavorite(channel._id);
                    }}
                    title={isFav ? "Remove from favorites" : "Add to favorites"}
                    className={cn(
                      "absolute right-2 top-2 z-10 rounded-full border border-border/60 bg-background/85 p-1.5 shadow-sm transition-colors",
                      isFav
                        ? "text-yellow-400"
                        : "text-muted-foreground/70 hover:text-yellow-400",
                    )}
                  >
                    <Heart
                      className="h-3.5 w-3.5"
                      fill={isFav ? "currentColor" : "none"}
                    />
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Keyboard shortcut hint */}
      {!isLoading && (
        <div className="px-4 py-2 border-t border-border/40 shrink-0">
          <p className="text-[9px] text-muted-foreground/25 text-center tracking-wider">
            ←↑↓→ switch &nbsp;·&nbsp; / search &nbsp;·&nbsp; Esc clear
            &nbsp;·&nbsp; ? help
          </p>
        </div>
      )}
    </div>
  );
}
