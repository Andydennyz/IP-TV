import { describe, expect, it } from "vitest";
import { getNativeAuthCallbackPath } from "./native-auth-callback";

describe("getNativeAuthCallbackPath", () => {
  it("routes an Android OIDC callback into the app callback route", () => {
    expect(
      getNativeAuthCallbackPath(
        "com.mediadocktv.iptv://auth/callback?code=abc&state=xyz",
      ),
    ).toBe("/auth/callback?code=abc&state=xyz");
  });

  it("ignores URLs that are not the registered callback", () => {
    expect(
      getNativeAuthCallbackPath(
        "com.mediadocktv.iptv://auth/other?code=abc",
      ),
    ).toBeNull();
    expect(
      getNativeAuthCallbackPath(
        "https://ip-tv-42j.pages.dev/auth/callback?code=abc",
      ),
    ).toBeNull();
  });
});
