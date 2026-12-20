import { Capacitor } from "@capacitor/core";
import { HerculesAuthProvider } from "@usehercules/auth/react";
import { NATIVE_AUTH_CALLBACK_URI } from "@/lib/native-auth-callback.ts";

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const isAndroid = Capacitor.getPlatform() === "android";
  const redirectUri = isAndroid
    ? NATIVE_AUTH_CALLBACK_URI
    : (import.meta.env.VITE_HERCULES_OIDC_REDIRECT_URI ??
      `${window.location.origin}/auth/callback`);
  const postLogoutRedirectUri = isAndroid
    ? NATIVE_AUTH_CALLBACK_URI
    : window.location.origin;

  return (
    <HerculesAuthProvider
      authority={import.meta.env.VITE_HERCULES_OIDC_AUTHORITY!}
      client_id={import.meta.env.VITE_HERCULES_OIDC_CLIENT_ID!}
      userManagerSettings={{
        prompt: import.meta.env.VITE_HERCULES_OIDC_PROMPT ?? "select_account",
        response_type:
          import.meta.env.VITE_HERCULES_OIDC_RESPONSE_TYPE ?? "code",
        scope:
          import.meta.env.VITE_HERCULES_OIDC_SCOPE ??
          "openid profile email offline_access",
        redirect_uri: redirectUri,
        post_logout_redirect_uri: postLogoutRedirectUri,
      }}
    >
      {children}
    </HerculesAuthProvider>
  );
}
