import { Capacitor } from "@capacitor/core";

const PAGES_ORIGIN = "https://ip-tv-42j.pages.dev";

export function apiUrl(path: string): string {
  const normalizedPath = path.startsWith("/") ? path : `/${path}`;
  return Capacitor.isNativePlatform()
    ? `${PAGES_ORIGIN}${normalizedPath}`
    : normalizedPath;
}
