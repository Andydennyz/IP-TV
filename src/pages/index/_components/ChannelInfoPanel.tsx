import { useEffect, useState } from "react";
import { useQuery } from "convex/react";
import { api } from "@/convex/_generated/api.js";
import type { Doc } from "@/convex/_generated/dataModel.d.ts";
import { X, Heart, Share2, Wifi, Clock, ChevronRight, CalendarDays, Tag } from "lucide-react";
import { cn } from "@/lib/utils.ts";
import { Skeleton } from "@/components/ui/skeleton.tsx";
import { toast } from "sonner";
import { motion, AnimatePresence } from "motion/react";
import type { ChannelWithLogo } from "../_lib/types.ts";
import ChannelLogo from "./ChannelLogo.tsx";

type Channel = ChannelWithLogo;

type Props = {
  channel: Channel | null;
  categoryName: string;
  isFavorite: boolean;
  onToggleFavorite: (channelId: string) => void;
  onClose: () => void;
  open: boolean;
};

function formatTime(iso: string): string {
  return new Date(iso).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}

function ProgressBar({ startTime, endTime }: { startTime: string; endTime: string }) {
  const start = new Date(startTime).getTime();
  const end = new Date(endTime).getTime();
  const [now, setNow] = useState(0);
  useEffect(() => {
    let interval: number | undefined;
    const frame = window.requestAnimationFrame(() => {
      setNow(Date.now());
      interval = window.setInterval(() => setNow(Date.now()), 60_000);
    });
    return () => {
      window.cancelAnimationFrame(frame);
      if (interval !== undefined) window.clearInterval(interval);
    };
  }, []);
  const pct = Math.min(100, Math.max(0, ((now - start) / (end - start)) * 100));
  const remaining = Math.max(0, Math.round((end - now) / 60000));

  return (
    <div className="space-y-1">
      <div className="h-1 w-full rounded-full bg-white/10 overflow-hidden">
        <div
          className="h-full bg-primary rounded-full transition-all duration-1000"
          style={{ width: `${pct}%` }}
        />
      </div>
      <p className="text-[10px] text-muted-foreground/50 tabular-nums">
        {now === 0 ? "" : remaining > 0 ? `${remaining} min remaining` : "Ending soon"}
      </p>
    </div>
  );
}

function NowNextSection({ channelId }: { channelId: string }) {
  const data = useQuery(api.programs.getNowAndNext, {
    channelId: channelId as Doc<"channels">["_id"],
  });

  if (data === undefined) {
    return (
      <div className="space-y-3">
        <Skeleton className="h-16 w-full rounded-lg" />
        <Skeleton className="h-12 w-full rounded-lg" />
      </div>
    );
  }

  const { nowPlaying, next } = data;

  return (
    <div className="space-y-2">
      {/* Now Playing */}
      <div className="rounded-lg bg-white/[0.04] border border-white/[0.08] p-3 space-y-2">
        <div className="flex items-center gap-1.5">
          <span className="flex items-center gap-1 text-[9px] font-bold bg-red-600/80 text-white px-1.5 py-0.5 rounded uppercase tracking-wider">
            <span className="w-1 h-1 rounded-full bg-white animate-pulse" />
            Now
          </span>
        </div>
        {nowPlaying ? (
          <>
            <div>
              <p className="text-sm font-semibold text-foreground leading-tight">{nowPlaying.title}</p>
              <p className="text-[11px] text-muted-foreground/60 mt-0.5 line-clamp-2 leading-relaxed">
                {nowPlaying.description}
              </p>
            </div>
            <div className="flex items-center gap-2 text-[10px] text-muted-foreground/50">
              <Clock className="w-3 h-3 shrink-0" />
              <span className="tabular-nums">
                {formatTime(nowPlaying.startTime)} – {formatTime(nowPlaying.endTime)}
              </span>
              <span className="ml-auto bg-muted/60 px-1.5 py-0.5 rounded text-[9px] font-medium">
                {nowPlaying.genre}
              </span>
            </div>
            <ProgressBar startTime={nowPlaying.startTime} endTime={nowPlaying.endTime} />
          </>
        ) : (
          <p className="text-[12px] text-muted-foreground/40 italic">No program info available</p>
        )}
      </div>

      {/* Up Next */}
      {next && (
        <div className="rounded-lg bg-white/[0.02] border border-white/[0.05] p-3">
          <div className="flex items-center gap-1.5 mb-2">
            <ChevronRight className="w-3 h-3 text-muted-foreground/40" />
            <span className="text-[9px] font-semibold text-muted-foreground/50 uppercase tracking-wider">
              Up Next
            </span>
          </div>
          <p className="text-[12px] font-medium text-foreground/80 leading-tight">{next.title}</p>
          <div className="flex items-center gap-1.5 mt-1 text-[10px] text-muted-foreground/40">
            <Clock className="w-3 h-3 shrink-0" />
            <span className="tabular-nums">{formatTime(next.startTime)}</span>
            <span className="ml-auto bg-muted/40 px-1.5 py-0.5 rounded text-[9px]">
              {next.genre}
            </span>
          </div>
        </div>
      )}
    </div>
  );
}

export default function ChannelInfoPanel({
  channel,
  categoryName,
  isFavorite,
  onToggleFavorite,
  onClose,
  open,
}: Props) {
  function handleShare() {
    if (!channel) return;
    const text = `Watching ${channel.name} on StreamTV — CH ${channel.number}`;
    if (navigator.share) {
      void navigator.share({ title: channel.name, text });
    } else {
      void navigator.clipboard.writeText(text).then(() => {
        toast.success("Channel info copied to clipboard");
      });
    }
  }

  return (
    <AnimatePresence>
      {open && (
        <motion.aside
          key="info-panel"
          initial={{ x: "100%", opacity: 0 }}
          animate={{ x: 0, opacity: 1 }}
          exit={{ x: "100%", opacity: 0 }}
          transition={{ type: "spring", stiffness: 340, damping: 32 }}
          className={cn(
            "absolute right-0 top-0 bottom-0 z-20",
            "w-[300px] shrink-0 h-full",
            "bg-card/95 backdrop-blur-xl border-l border-border",
            "flex flex-col overflow-hidden shadow-2xl"
          )}
        >
          {/* Header */}
          <div className="flex items-center justify-between px-4 py-3 border-b border-border shrink-0">
            <p className="text-[10px] font-semibold text-muted-foreground uppercase tracking-widest">
              Channel Info
            </p>
            <button
              onClick={onClose}
              className="w-6 h-6 flex items-center justify-center rounded text-muted-foreground hover:text-foreground hover:bg-muted/50 transition-colors cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>

          {channel ? (
            <div className="flex-1 overflow-y-auto p-4 space-y-5">
              {/* Channel Identity */}
              <div className="flex items-start gap-3">
                <ChannelLogo
                  name={channel.name}
                  color={channel.logoColor}
                  logoUrl={channel.logoUrl}
                  className="w-14 h-14 rounded-xl text-base shadow-lg"
                />
                <div className="flex-1 min-w-0 pt-0.5">
                  <h2 className="text-base font-bold text-foreground leading-tight truncate">
                    {channel.name}
                  </h2>
                  <div className="flex items-center gap-2 mt-1 flex-wrap">
                    <span className="text-[10px] font-mono text-muted-foreground/60 bg-muted/50 px-1.5 py-0.5 rounded">
                      CH {channel.number}
                    </span>
                    {channel.isLive && (
                      <span className="flex items-center gap-1 text-[9px] font-bold bg-red-600/80 text-white px-1.5 py-0.5 rounded uppercase tracking-wider">
                        <Wifi className="w-2.5 h-2.5" />
                        Live
                      </span>
                    )}
                  </div>
                </div>
              </div>

              {/* Description */}
              {channel.description && (
                <p className="text-[12px] text-muted-foreground/70 leading-relaxed">
                  {channel.description}
                </p>
              )}

              {/* Meta tags */}
              <div className="flex items-center gap-2 flex-wrap">
                <div className="flex items-center gap-1.5 text-[11px] text-muted-foreground/60">
                  <Tag className="w-3 h-3 shrink-0" />
                  <span>{categoryName || "Uncategorized"}</span>
                </div>
                <div className="flex items-center gap-1.5 text-[11px] text-muted-foreground/60">
                  <CalendarDays className="w-3 h-3 shrink-0" />
                  <span>EPG Available</span>
                </div>
              </div>

              {/* Divider */}
              <div className="border-t border-border/40" />

              {/* Now & Next */}
              <NowNextSection channelId={channel._id} />

              {/* Divider */}
              <div className="border-t border-border/40" />

              {/* Actions */}
              <div className="grid grid-cols-2 gap-2">
                <button
                  onClick={() => onToggleFavorite(channel._id)}
                  className={cn(
                    "flex items-center justify-center gap-2 py-2.5 rounded-lg text-[12px] font-semibold border transition-all duration-150 cursor-pointer",
                    isFavorite
                      ? "bg-yellow-500/15 border-yellow-500/30 text-yellow-400 hover:bg-yellow-500/20"
                      : "bg-muted/50 border-border/50 text-muted-foreground hover:text-foreground hover:bg-muted/80"
                  )}
                >
                  <Heart
                    className="w-3.5 h-3.5"
                    fill={isFavorite ? "currentColor" : "none"}
                  />
                  {isFavorite ? "Favorited" : "Favorite"}
                </button>
                <button
                  onClick={handleShare}
                  className="flex items-center justify-center gap-2 py-2.5 rounded-lg text-[12px] font-semibold border bg-muted/50 border-border/50 text-muted-foreground hover:text-foreground hover:bg-muted/80 transition-all duration-150 cursor-pointer"
                >
                  <Share2 className="w-3.5 h-3.5" />
                  Share
                </button>
              </div>
            </div>
          ) : (
            <div className="flex-1 flex items-center justify-center">
              <p className="text-sm text-muted-foreground/40">No channel selected</p>
            </div>
          )}
        </motion.aside>
      )}
    </AnimatePresence>
  );
}
