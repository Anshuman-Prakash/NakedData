import React from "react";
import BarViz from "./BarViz";
import LineViz from "./LineViz";

// The backend asks for a pie for percentage shares; a sorted bar of the same
// percentages is easier to compare, so shares reuse the bar chart.
function toShareChart(chart) {
  return { data: chart.data, x: chart.nameKey, y: chart.valueKey };
}

export default function ChartView({ chart }) {
  let body = null;
  if (chart.type === "line") body = <LineViz chart={chart} />;
  if (chart.type === "bar") body = <BarViz chart={chart} />;
  if (chart.type === "pie") body = <BarViz chart={toShareChart(chart)} valueSuffix="%" />;
  if (!body) return null;

  return (
    <figure className="rounded-md border border-line bg-panel px-4 pb-3 pt-3">
      <figcaption className="mb-2 text-[12px] font-medium text-muted">{chart.title}</figcaption>
      {body}
    </figure>
  );
}
