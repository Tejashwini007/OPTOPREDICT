// Observed vs. predicted ΔF/F on the held-out test set, with the identity line.
import {
  CartesianGrid,
  ReferenceLine,
  ResponsiveContainer,
  Scatter,
  ScatterChart,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import { axisLabel, axisTick, gridStroke, tooltipStyle } from "./chart-theme";

export function ParityChart({ observed, predicted }: { observed: number[]; predicted: number[] }) {
  const n = Math.min(observed.length, predicted.length);
  const data = Array.from({ length: n }, (_, i) => ({ observed: observed[i]!, predicted: predicted[i]! }));
  const all = data.flatMap((d) => [d.observed, d.predicted]);
  const lo = Math.min(...all);
  const hi = Math.max(...all);

  return (
    <div className="h-80 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <ScatterChart margin={{ top: 8, right: 16, bottom: 16, left: 8 }}>
          <CartesianGrid stroke={gridStroke} />
          <XAxis
            dataKey="observed"
            type="number"
            domain={[lo, hi]}
            tick={axisTick}
            stroke={gridStroke}
            tickFormatter={(v: number) => v.toFixed(2)}
            label={axisLabel("Observed ΔF/F", "insideBottom")}
          />
          <YAxis
            dataKey="predicted"
            type="number"
            domain={[lo, hi]}
            tick={axisTick}
            stroke={gridStroke}
            tickFormatter={(v: number) => v.toFixed(2)}
            label={axisLabel("Predicted ΔF/F", "insideLeft")}
          />
          <Tooltip {...tooltipStyle} formatter={(v) => Number(v).toFixed(4)} />
          <ReferenceLine
            segment={[
              { x: lo, y: lo },
              { x: hi, y: hi },
            ]}
            stroke="var(--muted-foreground)"
            strokeDasharray="4 4"
          />
          <Scatter data={data} fill="var(--chart-1)" fillOpacity={0.7} isAnimationActive={false} />
        </ScatterChart>
      </ResponsiveContainer>
    </div>
  );
}
