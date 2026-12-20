export const CAPACITOR_ANDROID_ORIGIN = "https://localhost";

export function isCapacitorAndroidOrigin(origin: string | null): boolean {
  return origin === CAPACITOR_ANDROID_ORIGIN;
}

export function capacitorCorsHeaders(baseHeaders?: HeadersInit): Headers {
  const headers = new Headers(baseHeaders);
  headers.set("Access-Control-Allow-Origin", CAPACITOR_ANDROID_ORIGIN);
  return headers;
}
