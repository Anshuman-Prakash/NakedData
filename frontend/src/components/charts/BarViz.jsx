import React from "react";
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid, LabelList } from "recharts";
import { CHART, TOOLTIP_PROPS, AXIS_TICK } from "../../lib/chartTheme";
import { formatCompact, formatNumber, truncate } from "../../lib/format";

const MAX_BARS = 15;
const ROW_HEIGHT = 28;

// Horizontal bars so category names stay readable without rotated labels.
export default function BarViz({ chart, valueSuffix = "" }) {
  const sorted = [...chart.data].sort((a, b) => (b[chart.y] ?? 0) - (a[chart.y] ?? 0));
  const rows = sorted.slice(0, MAX_BARS);
  const format = (v) => (valueSuffix ? `${formatNumber(v)}${valueSuffix}` : formatCompact(v));

  return (
    <div>
      <ResponsiveContainer width="100%" height={rows.length * ROW_HEIGHT + 32}>
        <BarChart data={rows} layout="vertical" margin={{ top: 4, right: 56, left: 4, bottom: 4 }}>
          <CartesianGrid horizontal={false} stroke={CHART.grid} />
          <XAxis type="number" tick={AXIS_TICK} tickFormatter={formatCompact} axisLine={false} tickLine={false} />
          <YAxis
            type="category"
            dataKey={chart.x}
            width={150}
            tick={{ ...AXIS_TICK, fill: CHART.label, fontSize: 12 }}
            tickFormatter={(v) => truncate(v, 22)}
            axisLine={false}
            tickLine={false}
          />
          <Tooltip {...TOOLTIP_PROPS} cursor={{ fill: CHART.hover }} formatter={(v) => [format(v), chart.y]} />
          <Bar dataKey={chart.y} fill={CHART.accent} barSize={16} radius={[0, 2, 2, 0]} isAnimationActive={false}>
            <LabelList dataKey={chart.y} position="right" formatter={format} style={{ fill: CHART.label, fontSize: 11 }} />
          </Bar>
        </BarChart>
      </ResponsiveContainer>
      {sorted.length > MAX_BARS && (
        <p className="mt-1 text-[12px] text-faint">
          Showing the top {MAX_BARS} of {sorted.length}.
        </p>
      )}
    </div>
  );
}
