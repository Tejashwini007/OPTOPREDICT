// Decides what a data region shows: not connected, unreachable, loading, error, empty, or the data.
import { Link } from "@tanstack/react-router";
import { AlertTriangle, PlugZap, ServerOff, type LucideIcon } from "lucide-react";
import type { ReactNode } from "react";

import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useConnection } from "@/lib/api/queries";

import { EmptyState } from "./empty-state";

interface DataStateProps<T> {
  query: { data: T | undefined; isLoading: boolean; error: Error | null };
  isEmpty?: (data: T) => boolean;
  empty: { icon: LucideIcon; title: string; description: string; action?: ReactNode };
  className?: string;
  children: (data: T) => ReactNode;
}

const settingsLink = (
  <Button asChild variant="outline" size="sm">
    <Link to="/settings">Open connection settings</Link>
  </Button>
);

export function DataState<T>({ query, isEmpty, empty, className, children }: DataStateProps<T>) {
  const { state, baseUrl } = useConnection();
  const cls = className ? { className } : {};

  if (state === "unconfigured") {
    return (
      <EmptyState
        {...cls}
        icon={PlugZap}
        title="Backend not connected"
        description="Nothing is shown here until a FastAPI backend is connected. No sample data is used."
        action={settingsLink}
      />
    );
  }
  if (state === "offline") {
    return (
      <EmptyState
        {...cls}
        icon={ServerOff}
        title="Backend unreachable"
        description={`No response from ${baseUrl}. Check that the server is running and allows this origin (CORS).`}
        action={settingsLink}
      />
    );
  }
  if (state === "checking" || query.isLoading) {
    return (
      <div className="space-y-3" aria-busy>
        <Skeleton className="h-8 w-full" />
        <Skeleton className="h-8 w-5/6" />
        <Skeleton className="h-8 w-2/3" />
      </div>
    );
  }
  if (query.error) {
    return (
      <EmptyState
        {...cls}
        icon={AlertTriangle}
        title="Request failed"
        description={query.error.message}
      />
    );
  }
  if (query.data === undefined || (isEmpty && isEmpty(query.data))) {
    return <EmptyState {...cls} {...empty} />;
  }
  return <>{children(query.data)}</>;
}
