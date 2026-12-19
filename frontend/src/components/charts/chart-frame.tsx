// Empty chart canvas: shows the axes a chart will use, with no plotted values.
import type { LucideIcon } from "lucide-react";

import { cn } from "@/lib/utils";

interface ChartFrameProps {
  xLabel: string;
  yLabel: string;
  icon: LucideIcon;
  title: string;
  description: string;
  className?: string;
}

export function ChartFrame({ xLabel, yLabel, icon: Icon, title, description, className }: ChartFrameProps) {
  return (
    <div className={cn("flex h-72 gap-2", className)}>
      <div className="flex w-5 items-center justify-center">
        <span className="-rotate-90 whitespace-nowrap font-mono text-[11px] text-muted-foreground">
          {yLabel}
        </span>
      </div>
      <div className="flex min-w-0 flex-1 flex-col gap-2">
        <div className="bg-grid flex flex-1 flex-col items-center justify-center rounded-md border-b border-l border-input bg-surface/50 px-6 text-center">
          <Icon className="size-5 text-primary" aria-hidden />
          <p className="mt-3 text-sm font-medium text-foreground">{title}</p>
          <p className="mt-1 max-w-xs text-xs text-muted-foreground">{description}</p>
        </div>
        <p className="text-center font-mono text-[11px] text-muted-foreground">{xLabel}</p>
      </div>
    </div>
  );
}
