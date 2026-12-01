import { useState } from "react";
import { Link, useRouteError } from "react-router";
import { Button } from "@/components/ui/button";
import { useOfflineStatus } from "@/lib/convex";
import { errorMessage } from "@/lib/format";
import { useDocumentTitle } from "@/lib/hooks";

export function NotFound({ title = "Nothing here", description = "That page doesn’t exist, or you don’t have access to it." }: { title?: string; description?: string }) {
  useDocumentTitle(title);
  return (
    <div className="flex flex-col items-center justify-center px-4 py-24 text-center">
      <h1 className="text-text text-2xl font-semibold">{title}</h1>
      <p className="text-text-muted mt-2 text-sm">{description}</p>
      <Button className="mt-6" asChild>
        <Link to="/dashboard">Back to dashboard</Link>
      </Button>
    </div>
  );
}

/** A page whose data failed to load (a stale link, no access): the server's reason, and a way back. */
export function RouteError() {
  return <NotFound title="Couldn’t open this" description={errorMessage(useRouteError())} />;
}

/**
 * A page whose query has not answered. Offline that is the connection, not a missing page: it says
 * so, and the page opens by itself once the connection is back. Latched, so the moment between the
 * socket returning and the data landing does not flash "Nothing here".
 */
export function Unavailable() {
  const { offline } = useOfflineStatus();
  const [wasOffline, setWasOffline] = useState(offline);
  if (offline && !wasOffline) setWasOffline(true);
  return wasOffline ? <NotFound title="You’re offline" description="This page isn’t saved on this device yet. It will open when you’re back online." /> : <NotFound />;
}
