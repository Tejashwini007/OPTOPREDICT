// Submit button for backend jobs: only enabled when the backend is online and the form is complete.
import { Loader2, type LucideIcon } from "lucide-react";

import { Button } from "@/components/ui/button";
import { useConnection } from "@/lib/api/queries";

interface RunButtonProps {
  icon: LucideIcon;
  label: string;
  pendingLabel: string;
  isPending: boolean;
  /** Why the form cannot be submitted yet, or null when it is complete. */
  blockedReason: string | null;
  error: Error | null;
  onRun: () => void;
}

export function RunButton({ icon: Icon, label, pendingLabel, isPending, blockedReason, error, onRun }: RunButtonProps) {
  const { state } = useConnection();
  const reason = state !== "online" ? "Connect a backend to run this step." : blockedReason;
  return (
    <div className="space-y-2">
      <Button variant="glow" className="w-full" disabled={Boolean(reason) || isPending} onClick={onRun}>
        {isPending ? <Loader2 className="animate-spin" /> : <Icon />}
        {isPending ? pendingLabel : label}
      </Button>
      {reason ? <p className="text-center text-[11px] text-muted-foreground">{reason}</p> : null}
      {error ? <p className="text-center text-[11px] text-destructive">{error.message}</p> : null}
    </div>
  );
}
