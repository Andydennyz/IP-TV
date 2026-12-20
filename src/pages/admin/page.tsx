import { useState } from "react";
import { useQuery, useMutation, usePaginatedQuery } from "convex/react";
import { api } from "@/convex/_generated/api.js";
import type { Id } from "@/convex/_generated/dataModel.d.ts";
import { ConvexError } from "convex/values";
import { toast } from "sonner";
import { Link } from "react-router-dom";
import {
  Plus,
  Pencil,
  Trash2,
  Tv,
  ArrowLeft,
  Wifi,
  WifiOff,
  FileDown,
  Trash,
} from "lucide-react";
import { Button } from "@/components/ui/button.tsx";
import { Input } from "@/components/ui/input.tsx";
import { Badge } from "@/components/ui/badge.tsx";
import { Skeleton } from "@/components/ui/skeleton.tsx";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
  DialogClose,
} from "@/components/ui/dialog.tsx";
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
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select.tsx";
import { Label } from "@/components/ui/label.tsx";
import { Switch } from "@/components/ui/switch.tsx";
import ImportM3UDialog from "./_components/ImportM3UDialog.tsx";
import LogoUploader from "./_components/LogoUploader.tsx";
import ChannelLogo from "../index/_components/ChannelLogo.tsx";
import type { ChannelWithLogo } from "../index/_lib/types.ts";
import CategoriesManager from "./_components/CategoriesManager.tsx";
import ProgramsManager from "./_components/ProgramsManager.tsx";
import PlaybackReliabilityManager from "./_components/PlaybackReliabilityManager.tsx";

type Channel = ChannelWithLogo;

const ADMIN_TABS = [
  { id: "channels", label: "Channels" },
  { id: "categories", label: "Categories" },
  { id: "programs", label: "Programs" },
  { id: "reliability", label: "Reliability" },
] as const;
type AdminTab = (typeof ADMIN_TABS)[number]["id"];

const LOGO_COLORS = [
  { label: "Cyan", value: "bg-cyan-500" },
  { label: "Blue", value: "bg-blue-500" },
  { label: "Purple", value: "bg-purple-500" },
  { label: "Green", value: "bg-green-500" },
  { label: "Red", value: "bg-red-500" },
  { label: "Orange", value: "bg-orange-500" },
  { label: "Yellow", value: "bg-yellow-500" },
  { label: "Pink", value: "bg-pink-500" },
  { label: "Indigo", value: "bg-indigo-500" },
];

type FormState = {
  name: string;
  categoryId: string;
  streamUrl: string;
  logoColor: string;
  description: string;
  isLive: boolean;
  number: string;
};

const defaultForm: FormState = {
  name: "",
  categoryId: "",
  streamUrl: "",
  logoColor: "bg-cyan-500",
  description: "",
  isLive: true,
  number: "",
};

export default function AdminPage() {
  const { results: channels, status: channelsStatus, loadMore } = usePaginatedQuery(
    api.channels.list,
    {},
    { initialNumItems: 200 }
  );
  const categories = useQuery(api.categories.getAll, {});
  const createChannel = useMutation(api.channels.create);
  const updateChannel = useMutation(api.channels.update);
  const removeChannel = useMutation(api.channels.remove);
  const removeAllChannels = useMutation(api.channels.removeAll);
  const generateLogoUploadUrl = useMutation(api.channels.generateLogoUploadUrl);

  const [activeTab, setActiveTab] = useState<AdminTab>("channels");
  const [search, setSearch] = useState("");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<Channel | null>(null);
  const [form, setForm] = useState<FormState>(defaultForm);
  const [deleteTarget, setDeleteTarget] = useState<Channel | null>(null);
  const [deleteAllOpen, setDeleteAllOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  // Logo editing: a newly picked file (with local preview) or a flag to drop the existing one
  const [logoFile, setLogoFile] = useState<File | null>(null);
  const [logoPreview, setLogoPreview] = useState<string | null>(null);
  const [logoRemoved, setLogoRemoved] = useState(false);

  const isLoading = channelsStatus === "LoadingFirstPage" || categories === undefined;

  const filtered = channels.filter((ch) =>
    ch.name.toLowerCase().includes(search.toLowerCase())
  );

  function resetLogo(existingUrl: string | null) {
    if (logoPreview?.startsWith("blob:")) URL.revokeObjectURL(logoPreview);
    setLogoFile(null);
    setLogoRemoved(false);
    setLogoPreview(existingUrl);
  }

  function pickLogo(file: File) {
    if (logoPreview?.startsWith("blob:")) URL.revokeObjectURL(logoPreview);
    setLogoFile(file);
    setLogoRemoved(false);
    setLogoPreview(URL.createObjectURL(file));
  }

  function clearLogo() {
    if (logoPreview?.startsWith("blob:")) URL.revokeObjectURL(logoPreview);
    setLogoFile(null);
    setLogoRemoved(true);
    setLogoPreview(null);
  }

  // Uploads a new file if one was picked; otherwise keeps (or drops) the current logo
  async function resolveLogoImageId(): Promise<Id<"_storage"> | undefined> {
    if (logoFile) {
      const uploadUrl = await generateLogoUploadUrl({});
      const res = await fetch(uploadUrl, {
        method: "POST",
        headers: { "Content-Type": logoFile.type },
        body: logoFile,
      });
      if (!res.ok) throw new Error("Logo upload failed");
      const { storageId } = (await res.json()) as { storageId: Id<"_storage"> };
      return storageId;
    }
    return logoRemoved ? undefined : editing?.logoImageId;
  }

  function openCreate() {
    setEditing(null);
    resetLogo(null);
    setForm(defaultForm);
    setDialogOpen(true);
  }

  function openEdit(ch: Channel) {
    setEditing(ch);
    resetLogo(ch.logoUrl);
    setForm({
      name: ch.name,
      categoryId: ch.categoryId,
      streamUrl: ch.streamUrl,
      logoColor: ch.logoColor,
      description: ch.description,
      isLive: ch.isLive,
      number: String(ch.number),
    });
    setDialogOpen(true);
  }

  async function handleSave() {
    if (!form.name.trim() || !form.categoryId || !form.streamUrl.trim() || !form.number) {
      toast.error("Please fill in all required fields.");
      return;
    }
    const num = parseInt(form.number, 10);
    if (isNaN(num) || num < 1) {
      toast.error("Channel number must be a positive integer.");
      return;
    }
    setSaving(true);
    try {
      const logoImageId = await resolveLogoImageId();
      if (editing) {
        await updateChannel({
          id: editing._id,
          name: form.name.trim(),
          categoryId: form.categoryId as Id<"categories">,
          streamUrl: form.streamUrl.trim(),
          logoColor: form.logoColor,
          description: form.description.trim(),
          isLive: form.isLive,
          number: num,
          logoImageId,
        });
        toast.success("Channel updated.");
      } else {
        await createChannel({
          name: form.name.trim(),
          categoryId: form.categoryId as Id<"categories">,
          streamUrl: form.streamUrl.trim(),
          logoColor: form.logoColor,
          description: form.description.trim(),
          isLive: form.isLive,
          number: num,
          logoImageId,
        });
        toast.success("Channel created.");
      }
      setDialogOpen(false);
    } catch (err) {
      if (err instanceof ConvexError) {
        const { message } = err.data as { message: string };
        toast.error(message);
      } else if (err instanceof Error && err.message === "Logo upload failed") {
        toast.error("Could not upload the logo. Please try again.");
      } else {
        toast.error("Something went wrong. Please try again.");
      }
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete() {
    if (!deleteTarget) return;
    try {
      await removeChannel({ id: deleteTarget._id });
      toast.success(`"${deleteTarget.name}" deleted.`);
    } catch {
      toast.error("Failed to delete channel.");
    } finally {
      setDeleteTarget(null);
    }
  }

  async function handleDeleteAll() {
    try {
      await removeAllChannels({});
      toast.success("Deleting all channels… this may take a moment for large lists.");
    } catch {
      toast.error("Failed to delete all channels.");
    } finally {
      setDeleteAllOpen(false);
    }
  }

  const categoryMap = Object.fromEntries(
    (categories ?? []).map((c) => [c._id, c.name])
  );

  return (
    <div className="min-h-screen bg-background text-foreground">
      {/* Header */}
      <header className="border-b border-border px-6 py-4 flex items-center gap-4">
        <Link to="/">
          <Button variant="ghost" size="sm" className="gap-1.5 cursor-pointer">
            <ArrowLeft className="w-4 h-4" />
            Back
          </Button>
        </Link>
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-md bg-primary flex items-center justify-center">
            <Tv className="w-4 h-4 text-primary-foreground" />
          </div>
          <div>
            <p className="text-sm font-bold leading-tight">StreamTV</p>
            <p className="text-[9px] text-muted-foreground uppercase tracking-widest">
              Admin
            </p>
          </div>
        </div>

        {/* Tab switcher */}
        <div className="flex items-center gap-1 bg-muted/40 rounded-md p-1 ml-2">
          {ADMIN_TABS.map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`text-xs px-3 py-1 rounded transition-colors cursor-pointer font-medium ${
                activeTab === tab.id
                  ? "bg-background text-foreground shadow-sm"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {activeTab === "channels" && (
          <div className="ml-auto flex items-center gap-3">
            <Input
              placeholder="Search channels..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-56 h-8 text-sm"
            />
            <Button size="sm" variant="secondary" onClick={() => setImportOpen(true)} className="gap-1.5 cursor-pointer">
              <FileDown className="w-4 h-4" />
              Import M3U
            </Button>
            {channels.length > 0 && (
              <Button
                size="sm"
                variant="secondary"
                onClick={() => setDeleteAllOpen(true)}
                className="gap-1.5 cursor-pointer text-destructive hover:text-destructive"
              >
                <Trash className="w-4 h-4" />
                Delete All
              </Button>
            )}
            <Button size="sm" onClick={openCreate} className="gap-1.5 cursor-pointer">
              <Plus className="w-4 h-4" />
              Add Channel
            </Button>
          </div>
        )}
        {activeTab !== "channels" && <div className="ml-auto" />}
      </header>

      {/* Content */}
      <main className="p-6">
        {activeTab === "categories" && <CategoriesManager />}
        {activeTab === "programs" && <ProgramsManager />}
        {activeTab === "reliability" && <PlaybackReliabilityManager />}
        {activeTab === "channels" && (<>
        <div className="rounded-lg border border-border overflow-hidden">
          {/* Table header */}
          <div className="grid grid-cols-[48px_1fr_160px_80px_80px_120px] gap-4 px-4 py-2.5 bg-muted/40 border-b border-border text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
            <span>#</span>
            <span>Channel</span>
            <span>Category</span>
            <span>Status</span>
            <span>Color</span>
            <span className="text-right">Actions</span>
          </div>

          {isLoading ? (
            Array.from({ length: 6 }).map((_, i) => (
              <div
                key={i}
                className="grid grid-cols-[48px_1fr_160px_80px_80px_120px] gap-4 px-4 py-3 border-b border-border/50 last:border-0"
              >
                <Skeleton className="h-4 w-8" />
                <div className="flex items-center gap-3">
                  <Skeleton className="w-8 h-8 rounded-md shrink-0" />
                  <Skeleton className="h-4 w-40" />
                </div>
                <Skeleton className="h-4 w-24" />
                <Skeleton className="h-4 w-14" />
                <Skeleton className="h-4 w-10" />
                <Skeleton className="h-6 w-20 ml-auto" />
              </div>
            ))
          ) : filtered.length === 0 ? (
            <div className="px-4 py-12 text-center text-muted-foreground text-sm">
              {search ? `No channels match "${search}"` : "No channels yet. Add one!"}
            </div>
          ) : (
            filtered.map((ch) => (
              <div
                key={ch._id}
                className="grid grid-cols-[48px_1fr_160px_80px_80px_120px] gap-4 px-4 py-3 border-b border-border/50 last:border-0 hover:bg-muted/20 transition-colors items-center"
              >
                <span className="text-xs font-mono text-muted-foreground tabular-nums">
                  {ch.number}
                </span>
                <div className="flex items-center gap-3 min-w-0">
                  <ChannelLogo
                    name={ch.name}
                    color={ch.logoColor}
                    logoUrl={ch.logoUrl}
                    className="w-8 h-8 text-[10px]"
                  />
                  <div className="min-w-0">
                    <p className="text-sm font-medium truncate">{ch.name}</p>
                    <p className="text-[11px] text-muted-foreground truncate">
                      {ch.streamUrl}
                    </p>
                  </div>
                </div>
                <span className="text-xs text-muted-foreground truncate">
                  {categoryMap[ch.categoryId] ?? "—"}
                </span>
                <div>
                  {ch.isLive ? (
                    <Badge className="gap-1 text-[10px] bg-green-500/15 text-green-400 border-green-500/30 hover:bg-green-500/15">
                      <Wifi className="w-3 h-3" />
                      Live
                    </Badge>
                  ) : (
                    <Badge variant="secondary" className="gap-1 text-[10px]">
                      <WifiOff className="w-3 h-3" />
                      Off
                    </Badge>
                  )}
                </div>
                <div>
                  <div
                    className={`w-6 h-6 rounded-md ${ch.logoColor}`}
                    title={ch.logoColor}
                  />
                </div>
                <div className="flex justify-end gap-1.5">
                  <Button
                    variant="ghost"
                    size="icon"
                    className="w-7 h-7 cursor-pointer"
                    onClick={() => openEdit(ch)}
                  >
                    <Pencil className="w-3.5 h-3.5" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="w-7 h-7 text-destructive hover:text-destructive cursor-pointer"
                    onClick={() => setDeleteTarget(ch)}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </Button>
                </div>
              </div>
            ))
          )}
        </div>

        {!isLoading && (
          <div className="mt-3 flex items-center justify-between">
            <p className="text-xs text-muted-foreground">
              {filtered.length} channel{filtered.length !== 1 ? "s" : ""}
              {search ? ` matching "${search}"` : ` loaded`}
              {channelsStatus === "CanLoadMore" && " — scroll down to load more"}
            </p>
            {channelsStatus === "CanLoadMore" && !search && (
              <button
                onClick={() => loadMore(200)}
                className="text-xs text-primary hover:underline cursor-pointer"
              >
                Load more
              </button>
            )}
          </div>
        )}
        </>)}
      </main>

      {/* Add / Edit Dialog */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>{editing ? "Edit Channel" : "Add Channel"}</DialogTitle>
          </DialogHeader>

          <div className="space-y-4 py-1">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label htmlFor="ch-name">Name *</Label>
                <Input
                  id="ch-name"
                  placeholder="CNN"
                  value={form.name}
                  onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="ch-number">Channel # *</Label>
                <Input
                  id="ch-number"
                  type="number"
                  min={1}
                  placeholder="1"
                  value={form.number}
                  onChange={(e) => setForm((f) => ({ ...f, number: e.target.value }))}
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="ch-url">Stream URL *</Label>
              <Input
                id="ch-url"
                placeholder="https://example.com/stream.m3u8"
                value={form.streamUrl}
                onChange={(e) => setForm((f) => ({ ...f, streamUrl: e.target.value }))}
              />
            </div>

            <div className="space-y-1.5">
              <Label>Logo</Label>
              <LogoUploader
                previewUrl={logoPreview}
                disabled={saving}
                onPick={pickLogo}
                onClear={clearLogo}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="ch-desc">Description</Label>
              <Input
                id="ch-desc"
                placeholder="24/7 news coverage"
                value={form.description}
                onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
              />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label>Category *</Label>
                <Select
                  value={form.categoryId}
                  onValueChange={(v) => setForm((f) => ({ ...f, categoryId: v }))}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select category" />
                  </SelectTrigger>
                  <SelectContent>
                    {(categories ?? []).map((cat) => (
                      <SelectItem key={cat._id} value={cat._id}>
                        {cat.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1.5">
                <Label>Fallback Color</Label>
                <Select
                  value={form.logoColor}
                  onValueChange={(v) => setForm((f) => ({ ...f, logoColor: v }))}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {LOGO_COLORS.map((c) => (
                      <SelectItem key={c.value} value={c.value}>
                        <div className="flex items-center gap-2">
                          <div className={`w-3 h-3 rounded-full ${c.value}`} />
                          {c.label}
                        </div>
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="flex items-center gap-3">
              <Switch
                id="ch-live"
                checked={form.isLive}
                onCheckedChange={(v) => setForm((f) => ({ ...f, isLive: v }))}
              />
              <Label htmlFor="ch-live" className="cursor-pointer">
                Mark as Live
              </Label>
            </div>
          </div>

          <DialogFooter>
            <DialogClose asChild>
              <Button variant="secondary" className="cursor-pointer">
                Cancel
              </Button>
            </DialogClose>
            <Button onClick={handleSave} disabled={saving} className="cursor-pointer">
              {saving ? "Saving…" : editing ? "Save Changes" : "Create Channel"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete Confirm */}
      <AlertDialog open={!!deleteTarget} onOpenChange={(o) => !o && setDeleteTarget(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete "{deleteTarget?.name}"?</AlertDialogTitle>
            <AlertDialogDescription>
              This will permanently remove the channel. This action cannot be undone.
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

      <ImportM3UDialog open={importOpen} onOpenChange={setImportOpen} />

      {/* Delete All Confirm */}
      <AlertDialog open={deleteAllOpen} onOpenChange={setDeleteAllOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete all channels?</AlertDialogTitle>
            <AlertDialogDescription>
              This will permanently remove all {channels.length} channel{channels.length !== 1 ? "s" : ""}. This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="cursor-pointer">Cancel</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90 cursor-pointer"
              onClick={handleDeleteAll}
            >
              Delete All
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
