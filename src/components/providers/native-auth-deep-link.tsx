import { App } from "@capacitor/app";
import { Capacitor, type PluginListenerHandle } from "@capacitor/core";
import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { useAuth, useHerculesAuthProvider } from "@usehercules/auth/react";
import { getNativeAuthCallbackPath } from "@/lib/native-auth-callback.ts";

export function NativeAuthDeepLink() {
  const navigate = useNavigate();
  const { isLoading, isAuthenticated } = useAuth();
  const { userManager } = useHerculesAuthProvider();
  const [pendingCallbackUrl, setPendingCallbackUrl] = useState<string | null>(
    null,
  );
  const [callbackProcessed, setCallbackProcessed] = useState(false);
  const seenUrls = useRef(new Set<string>());

  useEffect(() => {
    if (Capacitor.getPlatform() !== "android") return;

    let active = true;
    let listener: PluginListenerHandle | undefined;

    const handleUrl = (url: string) => {
      if (!active || seenUrls.current.has(url)) return;
      if (!getNativeAuthCallbackPath(url)) return;
      seenUrls.current.add(url);
      setPendingCallbackUrl(url);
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
  }, []);

  useEffect(() => {
    if (!pendingCallbackUrl || isLoading) return;

    let active = true;
    const processCallback = async () => {
      try {
        await userManager.signinRedirectCallback(pendingCallbackUrl);
        if (active) setCallbackProcessed(true);
      } catch (error) {
        console.error("Could not complete the Android OIDC callback", error);
        if (active) {
          toast.error("Could not complete sign-in", {
            description:
              error instanceof Error
                ? error.message
                : "The authentication callback was rejected.",
          });
          navigate("/", { replace: true });
        }
      } finally {
        if (active) setPendingCallbackUrl(null);
      }
    };

    void processCallback();

    return () => {
      active = false;
    };
  }, [isLoading, navigate, pendingCallbackUrl, userManager]);

  useEffect(() => {
    if (!callbackProcessed) return;

    if (isAuthenticated) {
      setCallbackProcessed(false);
      navigate("/auth/callback", { replace: true });
      return;
    }

    const timeout = setTimeout(() => {
      if (!isAuthenticated) {
        toast.error("Sign-in session was not restored", {
          description:
            "The OIDC callback completed, but the app did not receive an authenticated user session.",
        });
        setCallbackProcessed(false);
      }
    }, 10_000);

    return () => clearTimeout(timeout);
  }, [callbackProcessed, isAuthenticated, navigate]);

  return null;
}
