import type { RunStatus } from "@/lib/api/types";
import { cn } from "@/lib/utils";

const styles: Record<RunStatus, string> = {
  queued: "border-border text-muted-foreground",
  running: "border-warning/40 text-warning",
  completed: "border-success/40 text-success",
  failed: "border-destructive/50 text-destructive",
};

export function StatusBadge({ status }: { status: RunStatus }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 font-mono text-[11px] uppercase tracking-wider",
        styles[status],
      )}
    >
      <span className="size-1.5 rounded-full bg-current" />
      {status}
    </span>
  );
}
