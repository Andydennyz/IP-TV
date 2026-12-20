import { useState, useRef } from "react";
import { useMutation } from "convex/react";
import { api } from "@/convex/_generated/api.js";
import type { Id } from "@/convex/_generated/dataModel.d.ts";
import { toast } from "sonner";
import {
  Upload,
  Link2,
  FileText,
  CheckCircle2,
  AlertTriangle,
  Loader2,
  X,
  ChevronRight,
  Download,
} from "lucide-react";
import { Button } from "@/components/ui/button.tsx";
import { Input } from "@/components/ui/input.tsx";
import { Label } from "@/components/ui/label.tsx";
import { Badge } from "@/components/ui/badge.tsx";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
  DialogClose,
} from "@/components/ui/dialog.tsx";
import { cn } from "@/lib/utils.ts";
import { parseM3U, type M3UEntry } from "../_lib/m3u-parser.ts";

// Tailwind color classes cycled for auto-assignment
const LOGO_COLORS = [
  "bg-cyan-500",
  "bg-blue-500",
  "bg-purple-500",
  "bg-green-500",
  "bg-red-500",
  "bg-orange-500",
  "bg-yellow-500",
  "bg-pink-500",
  "bg-indigo-500",
];

function colorForGroup(group: string): string {
  let hash = 0;
  for (let i = 0; i < group.length; i++) {
    hash = (hash * 31 + group.charCodeAt(i)) & 0xffffffff;
  }
  return LOGO_COLORS[Math.abs(hash) % LOGO_COLORS.length];
}

type Step = "source" | "preview" | "done";

type ImportResult = { created: number; skipped: number };
type CatalogSnapshotChannel = {
  id: string;
  categoryId: string;
  categoryName: string;
  name: string;
  streamUrl: string;
  logoColor: string;
  description: string;
  isLive: boolean;
  number: number;
  sourceId: string | null;
  logoUrl: string | null;
};

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
};

function getInitials(name: string): string {
  return name
    .split(" ")
    .slice(0, 2)
    .map((w) => w[0] ?? "")
    .join("")
    .toUpperCase();
}

export default function ImportM3UDialog({ open, onOpenChange }: Props) {
  const findOrCreateCategory = useMutation(api.categories.findOrCreate);
  const bulkCreate = useMutation(api.channels.bulkCreate);

  const fileInputRef = useRef<HTMLInputElement>(null);

  const [step, setStep] = useState<Step>("source");
  const [urlValue, setUrlValue] = useState("");
  const [entries, setEntries] = useState<M3UEntry[]>([]);
  const [parseError, setParseError] = useState("");
  const [loading, setLoading] = useState(false);
  const [importProgress, setImportProgress] = useState<{
    done: number;
    total: number;
  } | null>(null);
  const [importResult, setImportResult] = useState<ImportResult | null>(null);
  const [catalogSnapshot, setCatalogSnapshot] = useState<
    CatalogSnapshotChannel[]
  >([]);

  function reset() {
    setStep("source");
    setUrlValue("");
    setEntries([]);
    setParseError("");
    setLoading(false);
    setImportProgress(null);
    setImportResult(null);
    setCatalogSnapshot([]);
  }

  function handleClose(open: boolean) {
    if (!open) reset();
    onOpenChange(open);
  }

  async function loadFromText(text: string) {
    setParseError("");
    const parsed = parseM3U(text);
    if (parsed.length === 0) {
      setParseError(
        "No channels found. Make sure the file is a valid M3U playlist.",
      );
      return;
    }
    setEntries(parsed);
    setStep("preview");
  }

  async function handleFile(file: File) {
    setLoading(true);
    try {
      const text = await file.text();
      await loadFromText(text);
    } catch {
      setParseError("Failed to read the file. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  async function handleUrl() {
    const url = urlValue.trim();
    if (!url) return;
    setLoading(true);
    setParseError("");
    try {
      const res = await fetch(url);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const text = await res.text();
      await loadFromText(text);
    } catch (err) {
      setParseError(
        `Could not fetch the playlist: ${err instanceof Error ? err.message : "Unknown error"}`,
      );
    } finally {
      setLoading(false);
    }
  }

  async function handleImport() {
    setLoading(true);
    try {
      // Resolve/create categories for each unique group
      const groupSet = [...new Set(entries.map((e) => e.group))];
      const groupToId: Record<string, Id<"categories">> = {};
      for (const group of groupSet) {
        const id = await findOrCreateCategory({ name: group, icon: "Tv" });
        groupToId[group] = id;
      }
      const categoryNameById = new Map(
        Object.entries(groupToId).map(([name, id]) => [id, name]),
      );

      const channelsToCreate = entries.map((entry, i) => ({
        name: entry.name,
        categoryId: groupToId[entry.group],
        streamUrl: entry.url,
        logoColor: colorForGroup(entry.group),
        description: entry.group,
        isLive: true,
        ...(entry.tvgId ? { sourceId: entry.tvgId } : {}),
        ...(entry.tvgLogo ? { sourceLogoUrl: entry.tvgLogo } : {}),
      }));

      // Batch into chunks of 500 to stay within Convex mutation limits
      const BATCH_SIZE = 500;
      let totalCreated = 0;
      let totalSkipped = 0;
      const importedChannels: CatalogSnapshotChannel[] = [];
      const includedChannelIds = new Set<string>();
      for (let i = 0; i < channelsToCreate.length; i += BATCH_SIZE) {
        const batch = channelsToCreate.slice(i, i + BATCH_SIZE);
        const result = await bulkCreate({ channels: batch });
        totalCreated += result.created;
        totalSkipped += result.skipped;
        result.channels.forEach((channel, batchIndex) => {
          if (includedChannelIds.has(channel._id)) return;
          includedChannelIds.add(channel._id);
          const entry = entries[i + batchIndex];
          if (!entry) return;
          importedChannels.push({
            id: channel._id,
            categoryId: channel.categoryId,
            categoryName:
              categoryNameById.get(channel.categoryId) ?? entry.group,
            name: channel.name,
            streamUrl: channel.streamUrl,
            logoColor: channel.logoColor,
            description: channel.description,
            isLive: channel.isLive,
            number: channel.number,
            sourceId: channel.sourceId ?? null,
            logoUrl: channel.sourceLogoUrl ?? null,
          });
        });
        setImportProgress({
          done: Math.min(i + BATCH_SIZE, channelsToCreate.length),
          total: channelsToCreate.length,
        });
      }

      setCatalogSnapshot(importedChannels);
      setImportResult({ created: totalCreated, skipped: totalSkipped });
      setStep("done");
      toast.success(
        `Import complete: ${totalCreated} added, ${totalSkipped} skipped`,
      );
    } catch (err) {
      toast.error(
        `Import failed: ${err instanceof Error ? err.message : "Unknown error"}`,
      );
    } finally {
      setLoading(false);
    }
  }

  function downloadCatalogSnapshot() {
    const snapshot = {
      source: urlValue.trim() || "M3U upload",
      generatedAt: new Date().toISOString(),
      channels: catalogSnapshot,
    };
    const blob = new Blob([JSON.stringify(snapshot)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = "iptv-channel-catalog.json";
    anchor.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 0);
  }

  // Group entries for preview
  const groupMap: Record<string, M3UEntry[]> = {};
  for (const e of entries) {
    (groupMap[e.group] ??= []).push(e);
  }
  const groups = Object.keys(groupMap).sort();
  const totalGroups = groups.length;

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="max-w-2xl max-h-[85vh] flex flex-col">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <FileText className="w-4 h-4 text-primary" />
            Import M3U Playlist
          </DialogTitle>
        </DialogHeader>

        {/* Step indicator */}
        <div className="flex items-center gap-2 text-[11px] text-muted-foreground pb-1">
          {(["source", "preview", "done"] as Step[]).map((s, i) => (
            <div key={s} className="flex items-center gap-2">
              {i > 0 && <ChevronRight className="w-3 h-3 opacity-30" />}
              <span
                className={cn(
                  "capitalize",
                  step === s && "text-primary font-semibold",
                )}
              >
                {s === "source"
                  ? "1. Choose source"
                  : s === "preview"
                    ? "2. Preview"
                    : "3. Done"}
              </span>
            </div>
          ))}
        </div>

        <div className="flex-1 overflow-y-auto min-h-0">
          {/* ── Step 1: Choose Source ── */}
          {step === "source" && (
            <div className="space-y-5 py-2">
              {/* File upload */}
              <div
                onClick={() => fileInputRef.current?.click()}
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => {
                  e.preventDefault();
                  const file = e.dataTransfer.files[0];
                  if (file) void handleFile(file);
                }}
                className={cn(
                  "border-2 border-dashed border-border rounded-lg p-8 text-center",
                  "cursor-pointer hover:border-primary/50 hover:bg-primary/5 transition-colors",
                )}
              >
                <Upload className="w-8 h-8 mx-auto text-muted-foreground/40 mb-3" />
                <p className="text-sm font-medium text-foreground">
                  Drop an M3U file here
                </p>
                <p className="text-xs text-muted-foreground mt-1">
                  or click to browse (.m3u, .m3u8)
                </p>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".m3u,.m3u8,audio/mpegurl,application/x-mpegurl"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) void handleFile(file);
                  }}
                />
              </div>

              <div className="relative flex items-center">
                <div className="flex-1 border-t border-border" />
                <span className="mx-3 text-[11px] text-muted-foreground uppercase tracking-wider">
                  or
                </span>
                <div className="flex-1 border-t border-border" />
              </div>

              {/* URL input */}
              <div className="space-y-2">
                <Label htmlFor="m3u-url" className="flex items-center gap-1.5">
                  <Link2 className="w-3.5 h-3.5" />
                  Playlist URL
                </Label>
                <div className="flex gap-2">
                  <Input
                    id="m3u-url"
                    placeholder="https://example.com/playlist.m3u"
                    value={urlValue}
                    onChange={(e) => setUrlValue(e.target.value)}
                    onKeyDown={(e) => e.key === "Enter" && void handleUrl()}
                    className="flex-1"
                  />
                  <Button
                    onClick={() => void handleUrl()}
                    disabled={loading || !urlValue.trim()}
                    className="cursor-pointer"
                  >
                    {loading ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      "Fetch"
                    )}
                  </Button>
                </div>
              </div>

              {parseError && (
                <div className="flex items-start gap-2 text-sm text-destructive bg-destructive/10 border border-destructive/20 rounded-lg px-3 py-2.5">
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{parseError}</span>
                </div>
              )}
            </div>
          )}

          {/* ── Step 2: Preview ── */}
          {step === "preview" && (
            <div className="space-y-3 py-2">
              {/* Summary bar */}
              <div className="flex items-center gap-3 flex-wrap">
                <Badge variant="secondary" className="text-xs gap-1">
                  {entries.length} channel{entries.length !== 1 ? "s" : ""}
                </Badge>
                <Badge variant="secondary" className="text-xs gap-1">
                  {totalGroups} group{totalGroups !== 1 ? "s" : ""}
                </Badge>
                <button
                  onClick={reset}
                  className="ml-auto text-xs text-muted-foreground hover:text-foreground flex items-center gap-1 transition-colors cursor-pointer"
                >
                  <X className="w-3 h-3" />
                  Change source
                </button>
              </div>

              {/* Group-by-group preview */}
              <div className="border border-border rounded-lg overflow-hidden">
                <div className="grid grid-cols-[1fr_60px] gap-2 px-3 py-2 bg-muted/40 border-b border-border text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                  <span>Channel</span>
                  <span className="text-right">Group</span>
                </div>
                <div className="divide-y divide-border/50 max-h-[340px] overflow-y-auto">
                  {entries.slice(0, 200).map((entry, i) => (
                    <div
                      key={i}
                      className="grid grid-cols-[1fr_60px] gap-2 px-3 py-2 items-center hover:bg-muted/20 transition-colors"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div
                          className={cn(
                            "w-7 h-7 rounded-md flex items-center justify-center text-[9px] font-bold text-white shrink-0",
                            colorForGroup(entry.group),
                          )}
                        >
                          {getInitials(entry.name)}
                        </div>
                        <div className="min-w-0">
                          <p className="text-xs font-medium truncate">
                            {entry.name}
                          </p>
                          <p className="text-[10px] text-muted-foreground truncate">
                            {entry.url}
                          </p>
                        </div>
                      </div>
                      <span className="text-[10px] text-muted-foreground truncate text-right">
                        {entry.group}
                      </span>
                    </div>
                  ))}
                  {entries.length > 200 && (
                    <div className="px-3 py-2 text-xs text-muted-foreground text-center bg-muted/20">
                      … and {entries.length - 200} more channels
                    </div>
                  )}
                </div>
              </div>

              <p className="text-[11px] text-muted-foreground">
                Groups will be created as categories. Existing stream URLs are
                skipped; new channels are assigned numbers after the current
                highest channel.
              </p>
            </div>
          )}

          {/* ── Step 3: Done ── */}
          {step === "done" && importResult && (
            <div className="flex flex-col items-center justify-center py-10 gap-4">
              <CheckCircle2 className="w-14 h-14 text-green-400" />
              <div className="text-center">
                <p className="text-base font-semibold text-foreground">
                  Import complete!
                </p>
                <p className="text-sm text-muted-foreground mt-1">
                  <span className="text-foreground font-medium">
                    {importResult.created}
                  </span>{" "}
                  channel{importResult.created !== 1 ? "s" : ""} added
                  {importResult.skipped > 0 && (
                    <>
                      ,{" "}
                      <span className="text-muted-foreground">
                        {importResult.skipped} already in the catalog
                      </span>
                    </>
                  )}
                </p>
              </div>
              <Button
                variant="secondary"
                onClick={downloadCatalogSnapshot}
                disabled={catalogSnapshot.length === 0}
                className="gap-2"
              >
                <Download className="w-4 h-4" />
                Download D1 catalog snapshot
              </Button>
            </div>
          )}
        </div>

        <DialogFooter>
          {step === "source" && (
            <DialogClose asChild>
              <Button variant="secondary" className="cursor-pointer">
                Cancel
              </Button>
            </DialogClose>
          )}
          {step === "preview" && (
            <>
              <Button
                variant="secondary"
                onClick={reset}
                className="cursor-pointer"
              >
                Back
              </Button>
              <Button
                onClick={() => void handleImport()}
                disabled={loading}
                className="cursor-pointer gap-1.5"
              >
                {loading ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    {importProgress
                      ? `Importing… ${importProgress.done.toLocaleString()} / ${importProgress.total.toLocaleString()}`
                      : "Preparing…"}
                  </>
                ) : (
                  <>Import {entries.length.toLocaleString()} channels</>
                )}
              </Button>
            </>
          )}
          {step === "done" && (
            <Button
              onClick={() => handleClose(false)}
              className="cursor-pointer"
            >
              Done
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
