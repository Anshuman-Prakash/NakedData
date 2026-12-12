import React from "react";
import { LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from "recharts";
import { CHART, TOOLTIP_PROPS, AXIS_TICK } from "../../lib/chartTheme";
import { formatCompact, formatNumber, periodFormatter } from "../../lib/format";

export default function LineViz({ chart }) {
  const formatPeriod = periodFormatter(chart.data.map((d) => d[chart.x]));

  return (
    <ResponsiveContainer width="100%" height={260}>
      <LineChart data={chart.data} margin={{ top: 8, right: 16, left: 0, bottom: 4 }}>
        <CartesianGrid vertical={false} stroke={CHART.grid} />
        <XAxis
          dataKey={chart.x}
          tick={AXIS_TICK}
          tickFormatter={formatPeriod}
          axisLine={{ stroke: CHART.grid }}
          tickLine={false}
          minTickGap={24}
        />
        <YAxis tick={AXIS_TICK} tickFormatter={formatCompact} axisLine={false} tickLine={false} width={48} />
        <Tooltip {...TOOLTIP_PROPS} labelFormatter={formatPeriod} formatter={(v) => [formatNumber(v), chart.y]} />
        <Line
          type="monotone"
          dataKey={chart.y}
          stroke={CHART.accent}
          strokeWidth={2}
          dot={false}
          activeDot={{ r: 4, fill: CHART.accent, stroke: "#fff", strokeWidth: 2 }}
          isAnimationActive={false}
        />
      </LineChart>
    </ResponsiveContainer>
  );
}
