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
const CHANNEL_ROW_HEIGHT = 64;
const OVERSCAN_ROWS = 8;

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
  const [viewportHeight, setViewportHeight] = useState(640);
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
  const firstVisibleIndex = Math.max(
    0,
    Math.floor(scrollTop / CHANNEL_ROW_HEIGHT) - OVERSCAN_ROWS,
  );
  const lastVisibleIndex = Math.min(
    displayChannels.length,
    Math.ceil((scrollTop + viewportHeight) / CHANNEL_ROW_HEIGHT) +
      OVERSCAN_ROWS,
  );
  const visibleChannels = displayChannels.slice(
    firstVisibleIndex,
    lastVisibleIndex,
  );
  const currentChannelIndex = currentChannel
    ? channelIndices.get(currentChannel._id)
    : undefined;

  useEffect(() => {
    const element = listRef.current;
    if (!element || currentChannelIndex === undefined) return;

    const channelTop = currentChannelIndex * CHANNEL_ROW_HEIGHT;
    const channelBottom = channelTop + CHANNEL_ROW_HEIGHT;
    if (channelTop < element.scrollTop) {
      element.scrollTop = channelTop;
      setScrollTop(channelTop);
    } else if (channelBottom > element.scrollTop + element.clientHeight) {
      const nextScrollTop = channelBottom - element.clientHeight;
      element.scrollTop = nextScrollTop;
      setScrollTop(nextScrollTop);
    }
  }, [currentChannel?._id, currentChannelIndex]);

  useEffect(() => {
    const element = listRef.current;
    if (!element) return;

    const updateViewportHeight = () =>
      setViewportHeight(element.clientHeight || 640);
    updateViewportHeight();

    if (typeof ResizeObserver !== "undefined") {
      const observer = new ResizeObserver(updateViewportHeight);
      observer.observe(element);
      return () => observer.disconnect();
    }

    window.addEventListener("resize", updateViewportHeight);
    return () => window.removeEventListener("resize", updateViewportHeight);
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

      if (e.key === "ArrowDown" || e.key === "ArrowUp") {
        e.preventDefault();
        const currentIdx = currentChannel
          ? (channelIndices.get(currentChannel._id) ?? -1)
          : -1;
        const newIdx =
          e.key === "ArrowDown"
            ? Math.min(currentIdx + 1, displayChannels.length - 1)
            : Math.max(currentIdx - 1, 0);

        if (newIdx !== currentIdx) {
          const target = displayChannels[newIdx];
          if (target) onSelectChannel(target);
        }
      }
    },
    [displayChannels, channelIndices, currentChannel, onSelectChannel, view],
  );

  useEffect(() => {
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [handleKeyDown]);

  const isFiltering = debouncedQuery.trim() !== "" || liveOnly;
  return (
    <div className="w-[280px] shrink-0 h-full border-r border-border bg-card flex flex-col overflow-hidden">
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
          <div className="p-2 space-y-1">
            {Array.from({ length: 10 }).map((_, i) => (
              <div key={i} className="flex items-center gap-3 px-3 py-2.5">
                <Skeleton className="w-6 h-3 rounded shrink-0" />
                <Skeleton className="w-9 h-9 rounded-md shrink-0" />
                <div className="flex-1 space-y-1.5">
                  <Skeleton className="h-3 w-3/4" />
                  <Skeleton className="h-2.5 w-1/2" />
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
            style={{ height: displayChannels.length * CHANNEL_ROW_HEIGHT }}
          >
            {visibleChannels.map((channel, visibleIndex) => {
              const channelIndex = firstVisibleIndex + visibleIndex;
              const isActive = currentChannel?._id === channel._id;
              const isFav = favoriteIds.has(channel._id);

              return (
                <div
                  key={channel._id}
                  data-active={isActive}
                  onClick={() => onSelectChannel(channel)}
                  style={{
                    position: "absolute",
                    top: channelIndex * CHANNEL_ROW_HEIGHT,
                    height: CHANNEL_ROW_HEIGHT,
                    width: "100%",
                  }}
                  className={cn(
                    "group relative flex items-center gap-3 px-3 py-2.5 cursor-pointer",
                    "border-b border-border/40 hover:bg-white/[0.04] transition-colors duration-100",
                    isActive && "bg-primary/10",
                  )}
                >
                  {/* Active indicator bar */}
                  {isActive && (
                    <div className="absolute left-0 top-0 bottom-0 w-0.5 bg-primary rounded-r" />
                  )}

                  {/* Channel number */}
                  <span className="text-[10px] text-muted-foreground/50 font-mono w-7 text-right shrink-0 tabular-nums">
                    {channel.number}
                  </span>

                  {/* Logo badge */}
                  <ChannelLogo
                    name={channel.name}
                    color={channel.logoColor}
                    logoUrl={channel.logoUrl}
                  />

                  {/* Text info */}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-1.5 mb-0.5">
                      <span
                        className={cn(
                          "text-[13px] font-medium truncate leading-tight",
                          isActive ? "text-primary" : "text-foreground",
                        )}
                      >
                        <HighlightMatch
                          text={channel.name}
                          query={debouncedQuery}
                        />
                      </span>
                      {channel.isLive && (
                        <span className="flex items-center gap-1 shrink-0 text-[8px] font-bold bg-red-600/90 text-white px-1.5 py-0.5 rounded uppercase tracking-wider">
                          <span className="w-1 h-1 rounded-full bg-white animate-pulse" />
                          Live
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] text-muted-foreground/60 truncate leading-tight">
                      <HighlightMatch
                        text={channel.description}
                        query={debouncedQuery}
                      />
                    </p>
                  </div>

                  {/* Favorite toggle */}
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      onToggleFavorite(channel._id);
                    }}
                    title={isFav ? "Remove from favorites" : "Add to favorites"}
                    className={cn(
                      "shrink-0 p-1 rounded transition-all duration-150",
                      isFav
                        ? "text-yellow-400"
                        : "text-muted-foreground/40 opacity-0 group-hover:opacity-100",
                    )}
                  >
                    <Heart
                      className="w-3.5 h-3.5"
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
            ↑↓ switch &nbsp;·&nbsp; / search &nbsp;·&nbsp; Esc clear
            &nbsp;·&nbsp; ? help
          </p>
        </div>
      )}
    </div>
  );
}
