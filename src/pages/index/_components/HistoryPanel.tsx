import { useMemo, useState } from "react";
import { Clock, Trash2, Tv } from "lucide-react";
import { formatDistanceToNow } from "date-fns";
import { cn } from "@/lib/utils.ts";
import { Button } from "@/components/ui/button.tsx";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog.tsx";
import {
  Empty,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
  EmptyDescription,
} from "@/components/ui/empty.tsx";
import type { ChannelWithLogo } from "../_lib/types.ts";
import { type HistoryEntry, clearHistory } from "../_lib/history.ts";
import ChannelLogo from "./ChannelLogo.tsx";

type Channel = ChannelWithLogo;

type Props = {
  history: HistoryEntry[];
  channels: Channel[];
  onSelectChannel: (channel: Channel) => void;
  onClear: () => void;
};

export default function HistoryPanel({
  history,
  channels,
  onSelectChannel,
  onClear,
}: Props) {
  const [confirmOpen, setConfirmOpen] = useState(false);

  const channelMap = useMemo(
    () =>
      new Map<string, Channel>(
        channels.map((channel) => [channel._id, channel]),
      ),
    [channels],
  );

  function handleClear() {
    clearHistory();
    onClear();
    setConfirmOpen(false);
  }

  return (
    <div className="w-[280px] shrink-0 h-full border-r border-border bg-card flex flex-col overflow-hidden">
      {/* Header */}
      <div className="px-4 py-3 border-b border-border flex items-center justify-between shrink-0">
        <h2 className="text-[9px] font-semibold text-muted-foreground uppercase tracking-widest">
          Watch History
        </h2>
        {history.length > 0 && (
          <Button
            variant="ghost"
            size="icon"
            className="w-6 h-6 text-muted-foreground/50 hover:text-destructive cursor-pointer"
            title="Clear history"
            onClick={() => setConfirmOpen(true)}
          >
            <Trash2 className="w-3.5 h-3.5" />
          </Button>
        )}
      </div>

      {/* List */}
      <div className="flex-1 overflow-y-auto">
        {history.length === 0 ? (
          <div className="p-6">
            <Empty>
              <EmptyHeader>
                <EmptyMedia variant="icon">
                  <Clock />
                </EmptyMedia>
                <EmptyTitle>No history yet</EmptyTitle>
                <EmptyDescription>
                  Channels you watch will appear here
                </EmptyDescription>
              </EmptyHeader>
            </Empty>
          </div>
        ) : (
          history.map((entry, i) => {
            const liveChannel = channelMap.get(entry.channelId);
            return (
              <div
                key={`${entry.channelId}-${i}`}
                onClick={() => liveChannel && onSelectChannel(liveChannel)}
                className={cn(
                  "group flex items-center gap-3 px-3 py-2.5",
                  "border-b border-border/40 transition-colors duration-100",
                  liveChannel
                    ? "cursor-pointer hover:bg-white/[0.04]"
                    : "opacity-40 cursor-not-allowed",
                )}
              >
                {/* Logo */}
                <ChannelLogo
                  name={entry.channelName}
                  color={entry.logoColor}
                  logoUrl={liveChannel?.logoUrl}
                />

                {/* Info */}
                <div className="flex-1 min-w-0">
                  <p className="text-[13px] font-medium truncate text-foreground leading-tight">
                    {entry.channelName}
                  </p>
                  <div className="flex items-center gap-1.5 mt-0.5">
                    <span className="text-[10px] font-mono text-muted-foreground/50">
                      CH {entry.channelNumber}
                    </span>
                    <span className="text-muted-foreground/25 text-[10px]">
                      ·
                    </span>
                    <span className="text-[10px] text-muted-foreground/50">
                      {formatDistanceToNow(new Date(entry.watchedAt), {
                        addSuffix: true,
                      })}
                    </span>
                  </div>
                </div>

                {/* Deleted indicator */}
                {!liveChannel && (
                  <Tv className="w-3.5 h-3.5 text-muted-foreground/30 shrink-0" />
                )}
              </div>
            );
          })
        )}
      </div>

      {/* Footer hint */}
      {history.length > 0 && (
        <div className="px-4 py-2 border-t border-border/40 shrink-0">
          <p className="text-[9px] text-muted-foreground/25 text-center tracking-wider">
            {history.length} recent channel{history.length !== 1 ? "s" : ""}
          </p>
        </div>
      )}

      {/* Confirm clear */}
      <AlertDialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Clear watch history?</AlertDialogTitle>
            <AlertDialogDescription>
              All {history.length} entries will be permanently removed from this
              device.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="cursor-pointer">
              Cancel
            </AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90 cursor-pointer"
              onClick={handleClear}
            >
              Clear History
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
