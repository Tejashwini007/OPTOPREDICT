// Time-series ΔF/F chart: hover for values, drag the brush to zoom, stimulation epochs shaded.
import {
  Area,
  Brush,
  CartesianGrid,
  ComposedChart,
  Line,
  ReferenceArea,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import { axisLabel, axisTick, gridStroke, tooltipStyle } from "./chart-theme";

interface TraceChartProps {
  time: number[];
  values: number[];
  seriesName: string;
  /** Optional uncertainty band, same length as `time`. */
  lower?: number[] | null;
  upper?: number[] | null;
  epochs?: { start_s: number; stop_s: number }[];
}

export function TraceChart({ time, values, seriesName, lower, upper, epochs = [] }: TraceChartProps) {
  const hasBand = Boolean(lower && upper && lower.length === time.length && upper.length === time.length);
  const data = time.map((t, i) => ({
    t,
    value: values[i] ?? null,
    ...(hasBand ? { band: [lower?.[i] ?? null, upper?.[i] ?? null] } : {}),
  }));

  return (
    <div className="h-80 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <ComposedChart data={data} margin={{ top: 8, right: 16, bottom: 16, left: 8 }}>
          <CartesianGrid stroke={gridStroke} />
          <XAxis
            dataKey="t"
            type="number"
            domain={["dataMin", "dataMax"]}
            tick={axisTick}
            stroke={gridStroke}
            label={axisLabel("Time (s)", "insideBottom")}
          />
          <YAxis tick={axisTick} stroke={gridStroke} label={axisLabel("ΔF/F", "insideLeft")} />
          <Tooltip
            {...tooltipStyle}
            labelFormatter={(t) => `t = ${Number(t).toFixed(3)} s`}
            formatter={(v) => (Array.isArray(v) ? v.map((x) => Number(x).toFixed(4)).join(" – ") : Number(v).toFixed(4))}
          />
          {epochs.map((e) => (
            <ReferenceArea
              key={`${e.start_s}-${e.stop_s}`}
              x1={e.start_s}
              x2={e.stop_s}
              fill="var(--chart-3)"
              fillOpacity={0.12}
              stroke="none"
            />
          ))}
          {hasBand ? (
            <Area
              dataKey="band"
              name="Interval"
              stroke="none"
              fill="var(--chart-1)"
              fillOpacity={0.15}
              isAnimationActive={false}
            />
          ) : null}
          <Line
            dataKey="value"
            name={seriesName}
            stroke="var(--chart-1)"
            strokeWidth={1.5}
            dot={false}
            isAnimationActive={false}
          />
          <Brush dataKey="t" height={20} stroke="var(--primary)" fill="var(--surface)" travellerWidth={8} />
        </ComposedChart>
      </ResponsiveContainer>
    </div>
  );
}
