import { useConvexAuth, useQuery } from "convex/react";
import { Navigate } from "react-router-dom";
import { api } from "@/convex/_generated/api.js";
import AdminPage from "./page.tsx";

export default function AdminRoute() {
  const { isAuthenticated, isLoading } = useConvexAuth();
  const isAdmin = useQuery(api.channels.isAdmin, isAuthenticated ? {} : "skip");

  if (isLoading || (isAuthenticated && isAdmin === undefined)) {
    return (
      <main className="p-6 text-sm text-muted-foreground" aria-live="polite">
        Checking administrator access…
      </main>
    );
  }

  if (!isAuthenticated || !isAdmin) {
    return <Navigate to="/" replace />;
  }

  return <AdminPage />;
}
