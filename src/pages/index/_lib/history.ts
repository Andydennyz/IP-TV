import type { Doc } from "@/convex/_generated/dataModel.d.ts";

type Channel = Pick<Doc<"channels">, "_id" | "name" | "number" | "logoColor">;

const HISTORY_KEY = "streamtv-history";
const MAX_HISTORY = 20;

export type HistoryEntry = {
  channelId: string;
  channelName: string;
  channelNumber: number;
  logoColor: string;
  watchedAt: string; // ISO 8601
};

export function loadHistory(): HistoryEntry[] {
  try {
    const raw = localStorage.getItem(HISTORY_KEY);
    return raw ? (JSON.parse(raw) as HistoryEntry[]) : [];
  } catch {
    return [];
  }
}

export function addToHistory(channel: Channel): void {
  const history = loadHistory().filter((e) => e.channelId !== channel._id);
  const entry: HistoryEntry = {
    channelId: channel._id,
    channelName: channel.name,
    channelNumber: channel.number,
    logoColor: channel.logoColor,
    watchedAt: new Date().toISOString(),
  };
  const next = [entry, ...history].slice(0, MAX_HISTORY);
  localStorage.setItem(HISTORY_KEY, JSON.stringify(next));
}

export function clearHistory(): void {
  localStorage.removeItem(HISTORY_KEY);
}
