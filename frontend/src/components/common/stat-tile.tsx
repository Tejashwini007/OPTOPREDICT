import type { LucideIcon } from "lucide-react";

import { EMPTY } from "@/lib/format";

interface StatTileProps {
  label: string;
  /** undefined = not available yet; rendered as an em dash, never as zero. */
  value: string | number | undefined;
  unit?: string;
  caption: string;
  icon: LucideIcon;
}

export function StatTile({ label, value, unit, caption, icon: Icon }: StatTileProps) {
  return (
    <div className="panel p-5">
      <div className="flex items-center justify-between">
        <p className="eyebrow">{label}</p>
        <Icon className="size-4 text-primary" aria-hidden />
      </div>
      <p className="mt-4 font-mono text-3xl font-medium text-foreground">
        {value ?? EMPTY}
        {value !== undefined && unit ? (
          <span className="ml-1 text-sm text-muted-foreground">{unit}</span>
        ) : null}
      </p>
      <p className="mt-2 text-xs text-muted-foreground">{caption}</p>
    </div>
  );
}
