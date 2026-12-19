export const axisTick = { fill: "var(--muted-foreground)", fontSize: 11, fontFamily: "var(--font-mono)" };
export const gridStroke = "oklch(1 0 0 / 7%)";
export const tooltipStyle = {
  contentStyle: {
    background: "var(--popover)",
    border: "1px solid var(--border)",
    borderRadius: 8,
    fontSize: 12,
    fontFamily: "var(--font-mono)",
  },
  labelStyle: { color: "var(--muted-foreground)" },
  itemStyle: { color: "var(--foreground)" },
} as const;
export const axisLabel = (value: string, position: "insideBottom" | "insideLeft") => ({
  value,
  position,
  fill: "var(--muted-foreground)",
  fontSize: 11,
  fontFamily: "var(--font-mono)",
  ...(position === "insideLeft" ? { angle: -90, offset: 12 } : { offset: -4 }),
});
