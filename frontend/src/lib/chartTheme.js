// Recharts takes colours as props, not classes, so the tokens from
// tailwind.config.js are repeated here.
export const CHART = {
  accent: "#1F4D3A",
  grid: "#ECEAE4",
  axis: "#8E8C84",
  label: "#5F5E59",
  hover: "#F3F2EE",
};

export const TOOLTIP_PROPS = {
  contentStyle: {
    background: "#FFFFFF",
    border: "1px solid #E4E2DC",
    borderRadius: 6,
    fontSize: 12,
    padding: "6px 10px",
    boxShadow: "0 1px 2px rgba(0,0,0,0.04)",
  },
  labelStyle: { color: "#1A1A1A", fontWeight: 500, marginBottom: 2 },
  itemStyle: { color: "#5F5E59", padding: 0 },
};

export const AXIS_TICK = { fill: "#8E8C84", fontSize: 11, fontFamily: '"IBM Plex Sans", system-ui, sans-serif' };
