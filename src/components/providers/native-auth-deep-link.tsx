import { App } from "@capacitor/app";
import { Capacitor, type PluginListenerHandle } from "@capacitor/core";
import { useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { getNativeAuthCallbackPath } from "@/lib/native-auth-callback.ts";

export function NativeAuthDeepLink() {
  const navigate = useNavigate();

  useEffect(() => {
    if (Capacitor.getPlatform() !== "android") return;

    let active = true;
    let listener: PluginListenerHandle | undefined;
    const handledUrls = new Set<string>();

    const handleUrl = (url: string) => {
      if (!active || handledUrls.has(url)) return;
      const callbackPath = getNativeAuthCallbackPath(url);
      if (!callbackPath) return;
      handledUrls.add(url);
      navigate(callbackPath, { replace: true });
    };

    const registerListener = async () => {
      try {
        const handle = await App.addListener("appUrlOpen", ({ url }) => {
          handleUrl(url);
        });
        if (!active) {
          await handle.remove();
          return;
        }
        listener = handle;

        const launchUrl = await App.getLaunchUrl();
        if (launchUrl?.url) handleUrl(launchUrl.url);
      } catch (error) {
        console.error("Could not register the Android auth callback handler", error);
      }
    };

    void registerListener();

    return () => {
      active = false;
      if (listener) {
        void listener
          .remove()
          .catch((error: unknown) =>
            console.error("Could not remove the Android auth callback handler", error),
          );
      }
    };
  }, [navigate]);

  return null;
}
