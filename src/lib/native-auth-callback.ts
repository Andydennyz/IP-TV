export const NATIVE_AUTH_CALLBACK_URI =
  "com.mediadocktv.iptv://auth/callback";

export function getNativeAuthCallbackPath(url: string): string | null {
  let callbackUrl: URL;
  try {
    callbackUrl = new URL(url);
  } catch {
    return null;
  }

  if (
    callbackUrl.protocol !== "com.mediadocktv.iptv:" ||
    callbackUrl.hostname !== "auth" ||
    callbackUrl.pathname !== "/callback"
  ) {
    return null;
  }

  return `/auth/callback${callbackUrl.search}${callbackUrl.hash}`;
}
