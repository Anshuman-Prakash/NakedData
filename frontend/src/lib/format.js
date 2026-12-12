const compactFormat = new Intl.NumberFormat("en-US", { notation: "compact", maximumFractionDigits: 1 });
const fullFormat = new Intl.NumberFormat("en-US", { maximumFractionDigits: 2 });

export const formatCompact = (v) => (typeof v === "number" ? compactFormat.format(v) : v);
export const formatNumber = (v) => (typeof v === "number" ? fullFormat.format(v) : v);

export const truncate = (s, max = 24) => {
  const text = String(s);
  return text.length > max ? `${text.slice(0, max - 1)}…` : text;
};

export function displayName(filename) {
  return filename.startsWith("mongo::") ? `${filename.slice(7)} (MongoDB)` : filename;
}

function parseDay(value) {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(value));
  if (!match) return null;
  const [, y, m, d] = match.map(Number);
  return new Date(Date.UTC(y, m - 1, d));
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

// The backend resamples by week, month, quarter or year and sends period-end
// timestamps. The spacing between points tells which, so labels can read
// "Mar 2017" or "Q1 2017" instead of "2017-03-31 00:00:00".
export function periodFormatter(values) {
  const dates = values.map(parseDay);
  if (dates.some((d) => d === null) || dates.length < 2) return (v) => String(v);

  const gaps = dates.slice(1).map((d, i) => (d - dates[i]) / 86_400_000).sort((a, b) => a - b);
  const typicalGap = gaps[Math.floor(gaps.length / 2)];

  return (value) => {
    const d = parseDay(value);
    if (!d) return String(value);
    const year = d.getUTCFullYear();
    if (typicalGap >= 360) return String(year);
    if (typicalGap >= 85) return `Q${Math.floor(d.getUTCMonth() / 3) + 1} ${year}`;
    if (typicalGap >= 28) return `${MONTHS[d.getUTCMonth()]} ${year}`;
    return `${MONTHS[d.getUTCMonth()]} ${d.getUTCDate()}, ${year}`;
  };
}

export function timeAgo(isoString) {
  // The backend stores naive UTC timestamps without a zone suffix.
  const then = new Date(/[zZ]|[+-]\d\d:?\d\d$/.test(isoString) ? isoString : `${isoString}Z`);
  const seconds = Math.round((Date.now() - then.getTime()) / 1000);
  if (Number.isNaN(seconds)) return "";
  if (seconds < 60) return "just now";
  const minutes = Math.round(seconds / 60);
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours} h ago`;
  const days = Math.round(hours / 24);
  if (days < 30) return `${days} d ago`;
  return then.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
}
