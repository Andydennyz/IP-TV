import { useMemo, useState } from "react";
import { useMutation, usePaginatedQuery, useQuery } from "convex/react";
import { api } from "@/convex/_generated/api.js";
import type { Id } from "@/convex/_generated/dataModel.d.ts";
import { ConvexError } from "convex/values";
import { toast } from "sonner";
import { addHours, format, isToday, isTomorrow, startOfHour } from "date-fns";
import { CalendarClock, Pencil, Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button.tsx";
import { Badge } from "@/components/ui/badge.tsx";
import { Skeleton } from "@/components/ui/skeleton.tsx";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select.tsx";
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
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty.tsx";
import ProgramFormDialog, { type ProgramFormValues } from "./ProgramFormDialog.tsx";
import { toLocalInput } from "../_lib/datetime.ts";

type ProgramRow = (typeof api.programAdmin.list)["_returnType"]["page"][number];

const ALL = "all";
const PAGE_SIZE = 50;
const GRID = "grid grid-cols-[150px_180px_1fr_110px_88px] gap-4";

function dayLabel(d: Date): string {
  if (isToday(d)) return "Today";
  if (isTomorrow(d)) return "Tomorrow";
  return format(d, "EEE, MMM d");
}

function errorMessage(err: unknown, fallback: string): string {
  return err instanceof ConvexError && typeof err.data?.message === "string"
    ? err.data.message
    : fallback;
}

export default function ProgramsManager() {
  // Fixed per visit so the subscription is stable; rounded for cache reuse
  const [now] = useState(() => {
    const d = new Date();
    d.setSeconds(0, 0);
    return d.toISOString();
  });
  const [channelFilter, setChannelFilter] = useState<string>(ALL);
  const [dialog, setDialog] = useState<{ editing: ProgramRow | null; key: number } | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<ProgramRow | null>(null);

  const channels = useQuery(api.channels.getAll, {});
  const { results, status, loadMore } = usePaginatedQuery(
    api.programAdmin.list,
    {
      now,
      channelId: channelFilter === ALL ? undefined : (channelFilter as Id<"channels">),
    },
    { initialNumItems: PAGE_SIZE },
  );
  const createProgram = useMutation(api.programAdmin.create);
  const updateProgram = useMutation(api.programAdmin.update);
  const removeProgram = useMutation(api.programAdmin.remove);

  const nowMs = Date.parse(now);

  const defaultValues = useMemo<ProgramFormValues>(() => {
    const editing = dialog?.editing;
    if (editing) {
      return {
        channelId: editing.channelId,
        title: editing.title,
        description: editing.description,
        genre: editing.genre,
        startTime: toLocalInput(editing.startTime),
        endTime: toLocalInput(editing.endTime),
      };
    }
    const start = startOfHour(addHours(new Date(), 1));
    return {
      channelId: channelFilter === ALL ? "" : channelFilter,
      title: "",
      description: "",
      genre: "",
      startTime: toLocalInput(start.toISOString()),
      endTime: toLocalInput(addHours(start, 1).toISOString()),
    };
  }, [dialog, channelFilter]);

  function openDialog(editing: ProgramRow | null) {
    setDialog({ editing, key: Date.now() });
  }

  async function handleSubmit(values: ProgramFormValues) {
    // datetime-local values are local wall-clock; convert to UTC instants
    const payload = {
      channelId: values.channelId as Id<"channels">,
      title: values.title,
      description: values.description,
      genre: values.genre,
      startTime: new Date(values.startTime).toISOString(),
      endTime: new Date(values.endTime).toISOString(),
    };
    try {
      if (dialog?.editing) {
        await updateProgram({ id: dialog.editing._id, ...payload });
        toast.success("Program updated.");
      } else {
        await createProgram(payload);
        toast.success("Program added.");
      }
      setDialog(null);
    } catch (err) {
      toast.error(errorMessage(err, "Could not save the program."));
    }
  }

  async function handleDelete() {
    if (!deleteTarget) return;
    try {
      await removeProgram({ id: deleteTarget._id });
      toast.success(`"${deleteTarget.title}" deleted.`);
    } catch (err) {
      toast.error(errorMessage(err, "Failed to delete program."));
    } finally {
      setDeleteTarget(null);
    }
  }

  return (
    <div>
      {/* Sub-header */}
      <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
        <div className="flex items-center gap-3">
          <Select value={channelFilter} onValueChange={setChannelFilter}>
            <SelectTrigger size="sm" className="w-56 cursor-pointer">
              <SelectValue />
            </SelectTrigger>
            <SelectContent className="max-h-72">
              <SelectItem value={ALL}>All channels</SelectItem>
              {(channels ?? []).map((ch) => (
                <SelectItem key={ch._id} value={ch._id}>
                  <span className="font-mono text-muted-foreground tabular-nums">{ch.number}</span>
                  {ch.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <p className="text-xs text-muted-foreground hidden sm:block">
            Now airing and upcoming, by start time
          </p>
        </div>
        <Button
          size="sm"
          onClick={() => openDialog(null)}
          disabled={!channels || channels.length === 0}
          className="gap-1.5 cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          Add Program
        </Button>
      </div>

      <div className="rounded-lg border border-border overflow-x-auto">
        <div className="min-w-[720px]">
          <div
            className={`${GRID} px-4 py-2.5 bg-muted/40 border-b border-border text-[11px] font-semibold uppercase tracking-wider text-muted-foreground`}
          >
            <span>When</span>
            <span>Channel</span>
            <span>Program</span>
            <span>Genre</span>
            <span className="text-right">Actions</span>
          </div>

          {status === "LoadingFirstPage" ? (
            Array.from({ length: 5 }).map((_, i) => (
              <div key={i} className={`${GRID} px-4 py-3 border-b border-border/50 last:border-0 items-center`}>
                <Skeleton className="h-8 w-28" />
                <Skeleton className="h-4 w-32" />
                <Skeleton className="h-8 w-full" />
                <Skeleton className="h-5 w-16" />
                <Skeleton className="h-6 w-16 ml-auto" />
              </div>
            ))
          ) : results.length === 0 && status === "Exhausted" ? (
            <Empty className="py-12">
              <EmptyHeader>
                <EmptyMedia variant="icon">
                  <CalendarClock />
                </EmptyMedia>
                <EmptyTitle>No upcoming programs</EmptyTitle>
                <EmptyDescription>
                  {channelFilter === ALL
                    ? "Add programs to fill the TV guide."
                    : "This channel has nothing scheduled from now on."}
                </EmptyDescription>
              </EmptyHeader>
              <EmptyContent>
                <Button
                  size="sm"
                  onClick={() => openDialog(null)}
                  disabled={!channels || channels.length === 0}
                  className="cursor-pointer"
                >
                  Add Program
                </Button>
              </EmptyContent>
            </Empty>
          ) : (
            results.map((p) => {
              const start = new Date(p.startTime);
              const end = new Date(p.endTime);
              const isLive = start.getTime() <= nowMs && end.getTime() > nowMs;
              return (
                <div
                  key={p._id}
                  className={`${GRID} px-4 py-3 border-b border-border/50 last:border-0 hover:bg-muted/20 transition-colors items-center`}
                >
                  <div className="min-w-0">
                    <p className="text-[11px] text-muted-foreground">{dayLabel(start)}</p>
                    <p className="text-sm font-mono tabular-nums">
                      {format(start, "HH:mm")}–{format(end, "HH:mm")}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="text-xs font-mono text-muted-foreground tabular-nums">
                      {p.channelNumber ?? "—"}
                    </span>
                    <span className="text-sm truncate">{p.channelName ?? "Deleted channel"}</span>
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 min-w-0">
                      <p className="text-sm font-medium truncate">{p.title}</p>
                      {isLive && (
                        <Badge className="text-[10px] bg-primary/15 text-primary border-primary/30 hover:bg-primary/15 shrink-0">
                          On now
                        </Badge>
                      )}
                    </div>
                    {p.description && (
                      <p className="text-[11px] text-muted-foreground truncate">{p.description}</p>
                    )}
                  </div>
                  <div className="min-w-0">
                    <Badge variant="secondary" className="text-[10px] max-w-full truncate">
                      {p.genre}
                    </Badge>
                  </div>
                  <div className="flex justify-end gap-1.5">
                    <Button
                      variant="ghost"
                      size="icon"
                      className="w-7 h-7 cursor-pointer"
                      aria-label={`Edit ${p.title}`}
                      onClick={() => openDialog(p)}
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="w-7 h-7 text-destructive hover:text-destructive cursor-pointer"
                      aria-label={`Delete ${p.title}`}
                      onClick={() => setDeleteTarget(p)}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </Button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>

      {(status === "CanLoadMore" || status === "LoadingMore") && (
        <div className="mt-3 flex justify-center">
          <Button
            size="sm"
            variant="secondary"
            disabled={status === "LoadingMore"}
            onClick={() => loadMore(PAGE_SIZE)}
            className="cursor-pointer"
          >
            {status === "LoadingMore" ? "Loading…" : "Load more"}
          </Button>
        </div>
      )}

      {dialog && (
        <ProgramFormDialog
          key={dialog.key}
          open
          onOpenChange={(o) => !o && setDialog(null)}
          title={dialog.editing ? "Edit Program" : "Add Program"}
          submitLabel={dialog.editing ? "Save Changes" : "Add Program"}
          defaultValues={defaultValues}
          channels={channels ?? []}
          onSubmit={handleSubmit}
        />
      )}

      <AlertDialog open={!!deleteTarget} onOpenChange={(o) => !o && setDeleteTarget(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete "{deleteTarget?.title}"?</AlertDialogTitle>
            <AlertDialogDescription>
              This removes the program from the TV guide. This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="cursor-pointer">Cancel</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90 cursor-pointer"
              onClick={handleDelete}
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
