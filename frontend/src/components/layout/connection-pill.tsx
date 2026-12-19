import { Link } from "@tanstack/react-router";

import { useConnection, type ConnectionState } from "@/lib/api/queries";
import { cn } from "@/lib/utils";

const copy: Record<ConnectionState, { label: string; dot: string }> = {
  unconfigured: { label: "Backend not connected", dot: "bg-muted-foreground" },
  checking: { label: "Checking backend…", dot: "bg-warning animate-pulse" },
  online: { label: "Backend connected", dot: "bg-success" },
  offline: { label: "Backend unreachable", dot: "bg-destructive" },
};

export function ConnectionPill() {
  const { state } = useConnection();
  const { label, dot } = copy[state];
  return (
    <Link
      to="/settings"
      className="inline-flex items-center gap-2 rounded-full border bg-card px-3 py-1.5 font-mono text-[11px] text-muted-foreground transition-colors hover:border-primary/50 hover:text-foreground"
    >
      <span className={cn("size-2 rounded-full", dot)} />
      {label}
    </Link>
  );
}
