import { useConvexAuth as useTokenAuth } from "@convex-dev/auth/react";
import { Navigate, useLocation } from "react-router";
import type { ReactNode } from "react";
import { Logo } from "./Logo";

export function FullPageLoader() {
  return (
    <div className="flex min-h-dvh items-center justify-center">
      <div className="animate-pulse">
        <Logo size={32} />
      </div>
    </div>
  );
}

/**
 * The token stored on this device decides, online or off: the app opens at
 * once on what the device kept, without waiting for the server to accept it.
 * If the token turns out to be stale, the refresh fails, the token is cleared
 * and this redirects to login.
 */
function useAuthDecision(): "loading" | "in" | "out" {
  const token = useTokenAuth();
  if (token.isAuthenticated) return "in";
  return token.isLoading ? "loading" : "out";
}

export function RequireAuth({ children }: { children: ReactNode }) {
  const location = useLocation();
  const state = useAuthDecision();
  if (state === "loading") return <FullPageLoader />;
  if (state === "out") return <Navigate to="/login" replace state={{ from: location.pathname + location.search }} />;
  return <>{children}</>;
}

export function RedirectIfAuthed({ children }: { children: ReactNode }) {
  const state = useAuthDecision();
  if (state === "loading") return <FullPageLoader />;
  if (state === "in") return <Navigate to="/dashboard" replace />;
  return <>{children}</>;
}
