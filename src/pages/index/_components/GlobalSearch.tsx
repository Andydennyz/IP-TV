import { useState } from "react";
import { useQuery } from "convex/react";
import { api } from "@/convex/_generated/api.js";
import { format, isToday, isTomorrow, isYesterday } from "date-fns";
import { CalendarClock, Search, Tv } from "lucide-react";
import { useDebounce } from "@/hooks/use-debounce.ts";
import { cn } from "@/lib/utils.ts";
import {
  CommandDialog,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command.tsx";
import { Skeleton } from "@/components/ui/skeleton.tsx";
import ChannelLogo from "./ChannelLogo.tsx";
import type { ChannelWithLogo } from "../_lib/types.ts";

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSelectChannel: (channel: ChannelWithLogo) => void;
};

type ProgramResult = (typeof api.search.global)["_returnType"]["programs"][number];

function whenLabel(p: ProgramResult): string {
  const start = new Date(p.startTime);
  const end = new Date(p.endTime);
  const time = `${format(start, "HH:mm")}–${format(end, "HH:mm")}`;
  if (p.status === "live") return `On now · until ${format(end, "HH:mm")}`;
  if (isToday(start)) return `Today ${time}`;
  if (isTomorrow(start)) return `Tomorrow ${time}`;
  if (isYesterday(start)) return `Yesterday ${time}`;
  return `${format(start, "EEE, MMM d")} ${time}`;
}

function currentMinuteIso(): string {
  const d = new Date();
  d.setSeconds(0, 0);
  return d.toISOString();
}

export default function GlobalSearch({ open, onOpenChange, onSelectChannel }: Props) {
  const [text, setText] = useState("");
  const [debounced] = useDebounce(text.trim(), 200);
  // Rounded to the minute so the subscription stays stable while typing
  const [now, setNow] = useState(currentMinuteIso);

  const results = useQuery(
    api.search.global,
    open && debounced ? { query: debounced, now } : "skip",
  );
  const isSearching = debounced !== text.trim() || (debounced !== "" && results === undefined);

  function handleOpenChange(next: boolean) {
    if (next) setNow(currentMinuteIso());
    else setText("");
    onOpenChange(next);
  }

  function pick(channel: ChannelWithLogo) {
    onSelectChannel(channel);
    handleOpenChange(false);
  }

  const hasResults = !!results && (results.channels.length > 0 || results.programs.length > 0);

  return (
    <CommandDialog
      open={open}
      onOpenChange={handleOpenChange}
      title="Search"
      description="Search channels and programs"
      className="sm:max-w-xl top-[15%] translate-y-0"
      showCloseButton={false}
      // Server already ranks results; cmdk's own fuzzy filter would hide them
      shouldFilter={false}
    >
      <CommandInput
        value={text}
        onValueChange={setText}
        placeholder="Search channels and programs…"
      />
      <CommandList className="max-h-[min(60vh,440px)]">
        {!debounced && !isSearching && <SearchHint />}

        {isSearching && !hasResults && <ResultSkeleton />}

        {debounced && results && !hasResults && (
          <div className="py-10 text-center text-sm text-muted-foreground">
            {`Nothing matched "${debounced}"`}
          </div>
        )}

        {results && results.channels.length > 0 && (
          <CommandGroup heading="Channels">
            {results.channels.map((ch) => (
              <CommandItem
                key={ch._id}
                value={`channel-${ch._id}`}
                onSelect={() => pick(ch)}
                className="gap-3"
              >
                <ChannelLogo name={ch.name} color={ch.logoColor} logoUrl={ch.logoUrl} className="w-8 h-8" />
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium truncate">{ch.name}</p>
                  <p className="text-[11px] text-muted-foreground truncate">{ch.description}</p>
                </div>
                <span className="font-mono text-[11px] text-muted-foreground tabular-nums shrink-0">
                  CH {ch.number}
                </span>
              </CommandItem>
            ))}
          </CommandGroup>
        )}

        {results && results.programs.length > 0 && (
          <CommandGroup heading="Programs">
            {results.programs.map((p) => (
              <CommandItem
                key={p._id}
                value={`program-${p._id}`}
                onSelect={() => pick(p.channel)}
                className="gap-3"
              >
                <div className="w-8 h-8 rounded-md bg-muted flex items-center justify-center shrink-0">
                  <CalendarClock className="text-muted-foreground" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2 min-w-0">
                    <p className="text-sm font-medium truncate">{p.title}</p>
                    {p.status === "live" && (
                      <span className="shrink-0 text-[9px] font-bold uppercase tracking-wider bg-red-600/90 text-white px-1.5 py-0.5 rounded">
                        Live
                      </span>
                    )}
                  </div>
                  <p
                    className={cn(
                      "text-[11px] truncate",
                      p.status === "aired" ? "text-muted-foreground/60" : "text-muted-foreground",
                    )}
                  >
                    {whenLabel(p)} · {p.channel.name}
                  </p>
                </div>
                <span className="text-[10px] text-muted-foreground shrink-0 hidden sm:inline">
                  Tune in
                </span>
              </CommandItem>
            ))}
          </CommandGroup>
        )}
      </CommandList>
      <div className="flex items-center justify-between border-t border-border px-3 py-2 text-[10px] text-muted-foreground">
        <span>↑↓ to move · Enter to tune in</span>
        <span>Esc to close</span>
      </div>
    </CommandDialog>
  );
}

function SearchHint() {
  return (
    <div className="py-10 flex flex-col items-center gap-2 text-center px-6">
      <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center">
        <Search className="w-4 h-4 text-primary" />
      </div>
      <p className="text-sm text-foreground">Find a channel or show</p>
      <p className="text-xs text-muted-foreground flex items-center gap-1.5">
        <Tv className="w-3 h-3" /> Picking a result tunes in without leaving the player
      </p>
    </div>
  );
}

function ResultSkeleton() {
  return (
    <div className="p-2 space-y-1">
      {Array.from({ length: 4 }).map((_, i) => (
        <div key={i} className="flex items-center gap-3 px-2 py-2">
          <Skeleton className="w-8 h-8 rounded-md shrink-0" />
          <div className="flex-1 space-y-1.5">
            <Skeleton className="h-3 w-1/2" />
            <Skeleton className="h-2.5 w-1/3" />
          </div>
        </div>
      ))}
    </div>
  );
}
