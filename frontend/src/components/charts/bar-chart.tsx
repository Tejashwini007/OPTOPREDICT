import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

import { axisTick, gridStroke, tooltipStyle } from "./chart-theme";

interface HorizontalBarChartProps {
  data: { label: string; value: number }[];
  valueName: string;
}

export function HorizontalBarChart({ data, valueName }: HorizontalBarChartProps) {
  return (
    <div className="w-full" style={{ height: Math.max(160, data.length * 34 + 40) }}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} layout="vertical" margin={{ top: 4, right: 16, bottom: 4, left: 8 }}>
          <CartesianGrid stroke={gridStroke} horizontal={false} />
          <XAxis type="number" tick={axisTick} stroke={gridStroke} />
          <YAxis type="category" dataKey="label" width={130} tick={axisTick} stroke={gridStroke} />
          <Tooltip
            {...tooltipStyle}
            cursor={{ fill: "oklch(1 0 0 / 4%)" }}
            formatter={(v) => Number(v).toFixed(4)}
          />
          <Bar dataKey="value" name={valueName} fill="var(--chart-1)" radius={[0, 3, 3, 0]} isAnimationActive={false} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
