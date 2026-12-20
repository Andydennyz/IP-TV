import { beforeEach, describe, expect, it, vi } from "vitest";
import { Capacitor } from "@capacitor/core";
import { apiUrl } from "./api-url";

vi.mock("@capacitor/core", () => ({
  Capacitor: { isNativePlatform: vi.fn() },
}));

describe("apiUrl", () => {
  const isNativePlatform = vi.mocked(Capacitor.isNativePlatform);

  beforeEach(() => {
    isNativePlatform.mockReset();
  });

  it("keeps web API requests same-origin", () => {
    isNativePlatform.mockReturnValue(false);

    expect(apiUrl("/api/channels")).toBe("/api/channels");
  });

  it("targets Cloudflare Pages from the native app", () => {
    isNativePlatform.mockReturnValue(true);

    expect(apiUrl("/api/channels")).toBe(
      "https://ip-tv-42j.pages.dev/api/channels",
    );
  });
});
