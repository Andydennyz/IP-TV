import { useState } from "react";
import { useQuery, useMutation } from "convex/react";
import { api } from "@/convex/_generated/api.js";
import type { Doc, Id } from "@/convex/_generated/dataModel.d.ts";
import { ConvexError } from "convex/values";
import { toast } from "sonner";
import {
  DndContext,
  closestCenter,
  PointerSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import {
  SortableContext,
  useSortable,
  verticalListSortingStrategy,
  arrayMove,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { GripVertical, Pencil, Trash2, Plus, Hash } from "lucide-react";
import { Button } from "@/components/ui/button.tsx";
import { Input } from "@/components/ui/input.tsx";
import { Label } from "@/components/ui/label.tsx";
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

type Category = Doc<"categories">;

const DEFAULT_ICONS = ["📺", "🎬", "🎵", "⚽", "📰", "🎮", "🌍", "🎭", "🏠", "🍿", "🔬", "💼", "🛒", "✈️", "🎨"];

function SortableRow({
  cat,
  channelCount,
  onEdit,
  onDelete,
}: {
  cat: Category;
  channelCount: number;
  onEdit: (cat: Category) => void;
  onDelete: (cat: Category) => void;
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } =
    useSortable({ id: cat._id });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.5 : 1,
  };

  return (
    <div
      ref={setNodeRef}
      style={style}
      className="grid grid-cols-[32px_48px_1fr_80px_100px] gap-3 px-4 py-3 border-b border-border/50 last:border-0 items-center hover:bg-muted/20 transition-colors"
    >
      {/* Drag handle */}
      <button
        {...attributes}
        {...listeners}
        className="flex items-center justify-center text-muted-foreground/50 hover:text-muted-foreground cursor-grab active:cursor-grabbing"
        aria-label="Drag to reorder"
      >
        <GripVertical className="w-4 h-4" />
      </button>

      {/* Icon */}
      <span className="text-xl text-center">{cat.icon}</span>

      {/* Name */}
      <div className="min-w-0">
        <p className="text-sm font-medium truncate">{cat.name}</p>
        <p className="text-[11px] text-muted-foreground flex items-center gap-1">
          <Hash className="w-2.5 h-2.5" />
          {channelCount} channel{channelCount !== 1 ? "s" : ""}
        </p>
      </div>

      {/* Order badge */}
      <span className="text-xs font-mono text-muted-foreground tabular-nums">#{cat.order}</span>

      {/* Actions */}
      <div className="flex justify-end gap-1.5">
        <Button
          variant="ghost"
          size="icon"
          className="w-7 h-7 cursor-pointer"
          onClick={() => onEdit(cat)}
        >
          <Pencil className="w-3.5 h-3.5" />
        </Button>
        <Button
          variant="ghost"
          size="icon"
          className="w-7 h-7 text-destructive hover:text-destructive cursor-pointer"
          onClick={() => onDelete(cat)}
          disabled={channelCount > 0}
          title={channelCount > 0 ? "Remove all channels from this category first" : "Delete category"}
        >
          <Trash2 className="w-3.5 h-3.5" />
        </Button>
      </div>
    </div>
  );
}

export default function CategoriesManager() {
  const categories = useQuery(api.categories.getAll, {});
  const channels = useQuery(api.channels.list, { paginationOpts: { numItems: 8192, cursor: null } });
  const createCat = useMutation(api.categories.create);
  const updateCat = useMutation(api.categories.update);
  const removeCat = useMutation(api.categories.remove);
  const reorderCat = useMutation(api.categories.reorder);

  // Local order state for optimistic drag
  const [localOrder, setLocalOrder] = useState<Id<"categories">[] | null>(null);

  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<Category | null>(null);
  const [form, setForm] = useState({ name: "", icon: "📺" });
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<Category | null>(null);

  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 5 } }));

  const isLoading = categories === undefined || channels === undefined;

  // Build ordered list
  const orderedCategories = (() => {
    if (!categories) return [];
    if (localOrder) {
      const map = new Map(categories.map((c) => [c._id, c]));
      return localOrder.map((id) => map.get(id)).filter(Boolean) as Category[];
    }
    return categories;
  })();

  // Channel counts per category
  const channelCounts = (() => {
    const counts: Record<string, number> = {};
    for (const ch of channels?.page ?? []) {
      counts[ch.categoryId] = (counts[ch.categoryId] ?? 0) + 1;
    }
    return counts;
  })();

  function openCreate() {
    setEditing(null);
    setForm({ name: "", icon: "📺" });
    setDialogOpen(true);
  }

  function openEdit(cat: Category) {
    setEditing(cat);
    setForm({ name: cat.name, icon: cat.icon });
    setDialogOpen(true);
  }

  async function handleSave() {
    if (!form.name.trim()) {
      toast.error("Category name is required.");
      return;
    }
    setSaving(true);
    try {
      if (editing) {
        await updateCat({ id: editing._id, name: form.name.trim(), icon: form.icon });
        toast.success("Category updated.");
      } else {
        await createCat({ name: form.name.trim(), icon: form.icon });
        toast.success("Category created.");
      }
      setDialogOpen(false);
    } catch (err) {
      if (err instanceof ConvexError) {
        const { message } = err.data as { message: string };
        toast.error(message);
      } else {
        toast.error("Something went wrong.");
      }
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete() {
    if (!deleteTarget) return;
    try {
      await removeCat({ id: deleteTarget._id });
      toast.success(`"${deleteTarget.name}" deleted.`);
    } catch (err) {
      if (err instanceof ConvexError) {
        const { message } = err.data as { message: string };
        toast.error(message);
      } else {
        toast.error("Failed to delete category.");
      }
    } finally {
      setDeleteTarget(null);
    }
  }

  async function handleDragEnd(event: DragEndEvent) {
    const { active, over } = event;
    if (!over || active.id === over.id || !categories) return;

    const ids = orderedCategories.map((c) => c._id);
    const oldIndex = ids.indexOf(active.id as Id<"categories">);
    const newIndex = ids.indexOf(over.id as Id<"categories">);
    const newIds = arrayMove(ids, oldIndex, newIndex);

    setLocalOrder(newIds);
    try {
      await reorderCat({ ids: newIds });
    } catch {
      toast.error("Failed to save new order.");
      setLocalOrder(null);
    } finally {
      setLocalOrder(null);
    }
  }

  return (
    <div>
      {/* Sub-header */}
      <div className="flex items-center justify-between mb-4">
        <p className="text-xs text-muted-foreground">
          {isLoading ? "Loading…" : `${orderedCategories.length} categor${orderedCategories.length !== 1 ? "ies" : "y"} · drag to reorder`}
        </p>
        <Button size="sm" onClick={openCreate} className="gap-1.5 cursor-pointer">
          <Plus className="w-4 h-4" />
          Add Category
        </Button>
      </div>

      {/* Table */}
      <div className="rounded-lg border border-border overflow-hidden">
        {/* Header */}
        <div className="grid grid-cols-[32px_48px_1fr_80px_100px] gap-3 px-4 py-2.5 bg-muted/40 border-b border-border text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
          <span />
          <span>Icon</span>
          <span>Name</span>
          <span>Order</span>
          <span className="text-right">Actions</span>
        </div>

        {isLoading ? (
          Array.from({ length: 4 }).map((_, i) => (
            <div
              key={i}
              className="grid grid-cols-[32px_48px_1fr_80px_100px] gap-3 px-4 py-3 border-b border-border/50 last:border-0 items-center"
            >
              <Skeleton className="w-4 h-4" />
              <Skeleton className="w-8 h-8 rounded" />
              <Skeleton className="h-4 w-32" />
              <Skeleton className="h-4 w-10" />
              <Skeleton className="h-6 w-16 ml-auto" />
            </div>
          ))
        ) : orderedCategories.length === 0 ? (
          <div className="px-4 py-10 text-center text-muted-foreground text-sm">
            No categories yet. Add one to get started.
          </div>
        ) : (
          <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
            <SortableContext
              items={orderedCategories.map((c) => c._id)}
              strategy={verticalListSortingStrategy}
            >
              {orderedCategories.map((cat) => (
                <SortableRow
                  key={cat._id}
                  cat={cat}
                  channelCount={channelCounts[cat._id] ?? 0}
                  onEdit={openEdit}
                  onDelete={setDeleteTarget}
                />
              ))}
            </SortableContext>
          </DndContext>
        )}
      </div>

      {/* Add/Edit Dialog */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>{editing ? "Edit Category" : "Add Category"}</DialogTitle>
          </DialogHeader>

          <div className="space-y-4 py-1">
            <div className="space-y-1.5">
              <Label htmlFor="cat-name">Name *</Label>
              <Input
                id="cat-name"
                placeholder="Sports"
                value={form.name}
                onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                onKeyDown={(e) => e.key === "Enter" && handleSave()}
              />
            </div>

            <div className="space-y-1.5">
              <Label>Icon</Label>
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-lg border border-border flex items-center justify-center text-2xl bg-muted/30">
                  {form.icon}
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {DEFAULT_ICONS.map((icon) => (
                    <button
                      key={icon}
                      onClick={() => setForm((f) => ({ ...f, icon }))}
                      className={`w-8 h-8 rounded text-lg flex items-center justify-center transition-colors cursor-pointer ${
                        form.icon === icon
                          ? "bg-primary/20 ring-1 ring-primary"
                          : "hover:bg-muted/60"
                      }`}
                    >
                      {icon}
                    </button>
                  ))}
                </div>
              </div>
              <Input
                placeholder="Or type any emoji..."
                value={form.icon}
                onChange={(e) => setForm((f) => ({ ...f, icon: e.target.value }))}
                className="mt-2"
                maxLength={4}
              />
            </div>
          </div>

          <DialogFooter>
            <DialogClose asChild>
              <Button variant="secondary" className="cursor-pointer">
                Cancel
              </Button>
            </DialogClose>
            <Button onClick={handleSave} disabled={saving} className="cursor-pointer">
              {saving ? "Saving…" : editing ? "Save Changes" : "Create Category"}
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
              This will permanently remove this category. This action cannot be undone.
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
