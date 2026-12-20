import type { Doc, Id } from "@/convex/_generated/dataModel.d.ts";

// Shared view state type for sidebar + channel filtering
export type ViewState =
  "all" | "favorites" | "epg" | "history" | Id<"categories">;

// Channel document plus the resolved URL of its uploaded logo (null when none is set)
export type ChannelWithLogo = Omit<Doc<"channels">, "_creationTime"> & {
  logoUrl: string | null;
};

export type D1CatalogChannel = {
  id: string;
  categoryId: string;
  name: string;
  streamUrl: string;
  logoColor: string;
  description: string;
  isLive: number;
  number: number;
  sourceId: string | null;
  logoUrl: string | null;
};
