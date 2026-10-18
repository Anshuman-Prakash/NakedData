"""
Generic pandas analysis layer.
- Computes the DISPLAY aggregation (chart/table) based on parsed intent.
- Also computes a FULL CONTEXT snapshot across every categorical × every
  numeric column so Gemini can answer any question about the data, even
  when the display dimension differs from what was asked.
"""

from pathlib import Path
from datetime import datetime
import numpy as np
import pandas as pd

from services.query_parser import Intent
from services.schema_detector import detect_schema, DataSchema
from utils.helpers import fmt_inr, pct_delta


def _to_native(obj):
    if isinstance(obj, dict):
        return {k: _to_native(v) for k, v in obj.items()}
    if isinstance(obj, (list, tuple)):
        return [_to_native(v) for v in obj]
    if isinstance(obj, np.generic):
        return obj.item()
    if isinstance(obj, np.ndarray):
        return _to_native(obj.tolist())
    return obj


DATA_DIR    = Path(__file__).parent.parent / "data"
UPLOAD_DIR  = DATA_DIR / "uploads"
DEFAULT_CSV = DATA_DIR / "sales_data.csv"

MONTH_ORDER = ["Jan","Feb","Mar","Apr","May","Jun",
               "Jul","Aug","Sep","Oct","Nov","Dec"]


# ── loader ──────────────────────────────────────────────────────────────────────

def _load(csv_filename: str | None) -> pd.DataFrame:
    if csv_filename:
        path = (UPLOAD_DIR / csv_filename).resolve()
        if not str(path).startswith(str(UPLOAD_DIR.resolve())):
            raise ValueError("Invalid filename")
        if not path.exists():
            raise FileNotFoundError(f"Uploaded file '{csv_filename}' not found")
    else:
        path = DEFAULT_CSV
        if not path.exists():
            raise FileNotFoundError(
                "Dataset not found at backend/data/sales_data.csv. "
                "Place your CSV there or upload via /api/upload."
            )
    df = pd.read_excel(path) if path.suffix.lower() in (".xlsx", ".xls") else pd.read_csv(path)
    # Drop auto-generated index columns like 'Unnamed: 0' written by pandas .to_csv()
    unnamed = [c for c in df.columns if str(c).startswith("Unnamed:")]
    if unnamed:
        df = df.drop(columns=unnamed)
    return df


def _enrich_dates(df: pd.DataFrame, date_col: str) -> pd.DataFrame:
    df[date_col] = pd.to_datetime(df[date_col], errors="coerce")
    df["_month"] = df[date_col].dt.strftime("%b")
    df["_year"]  = df[date_col].dt.year
    return df


# ── full-context builder ─────────────────────────────────────────────────────────
# This gives Gemini a complete picture of the dataset so it can answer
# ANY question regardless of which chart dimension was chosen for display.

def _build_full_context(df: pd.DataFrame, schema: DataSchema) -> dict:
    """
    Returns a dict with:
    - overall totals / stats for every numeric column
    - top-5 breakdown of every numeric col by every categorical col
    - unique value lists for low-cardinality categoricals
    - month trend if date column present
    """
    context: dict = {}

    # ── 1. Overall dataset stats ────────────────────────────────────────────────
    context["total_rows"] = len(df)
    context["columns"]    = list(df.columns)
    context["totals"]     = {}
    context["means"]      = {}

    for col in schema.numeric_cols:
        context["totals"][col] = float(df[col].sum())
        context["means"][col]  = round(float(df[col].mean()), 2)

    # ── 2. Breakdowns: every categorical × every numeric ────────────────────────
    context["breakdowns"] = {}

    for cat_col in schema.categorical_cols:
        # Skip high-cardinality columns (e.g. Order ID, Customer Name)
        n_unique = df[cat_col].nunique()
        if n_unique > 200 or n_unique < 2:
            continue

        context["breakdowns"][cat_col] = {}
        for num_col in schema.numeric_cols:
            grp = (
                df.groupby(cat_col, as_index=False)[num_col]
                .sum()
                .sort_values(num_col, ascending=False)
                .head(15)
            )
            context["breakdowns"][cat_col][num_col] = grp.set_index(cat_col)[num_col].to_dict()

    # ── 3. Unique values for low-cardinality categoricals ───────────────────────
    context["unique_values"] = {}
    for cat_col in schema.categorical_cols:
        n_unique = df[cat_col].nunique()
        if 2 <= n_unique <= 50:
            context["unique_values"][cat_col] = sorted(df[cat_col].dropna().unique().tolist())

    # ── 4. Monthly trend if date column present ──────────────────────────────────
    if "_month" in df.columns and schema.numeric_cols:
        primary = schema.primary_metric()
        grp = df.groupby("_month", as_index=False)[primary].sum()
        grp["_order"] = grp["_month"].apply(
            lambda m: MONTH_ORDER.index(m) if m in MONTH_ORDER else 99
        )
        grp = grp.sort_values("_order").drop(columns="_order")
        context["monthly_trend"] = grp.set_index("_month")[primary].to_dict()

    return context


# ── display aggregators (for chart/table) ───────────────────────────────────────

def _by_dimension(df: pd.DataFrame, dim_col: str, metric_col: str,
                  secondary_col: str | None = None) -> dict:
    agg = {metric_col: (metric_col, "sum")}
    if secondary_col and secondary_col != metric_col:
        agg[secondary_col] = (secondary_col, "sum")

    grp = (df.groupby(dim_col, as_index=False)
             .agg(**agg)
             .sort_values(metric_col, ascending=False)
             .head(10))

    if grp.empty:
        return {
            "chart_type": "bar",
            "chart_data": [],
            "table_data": {"headers": [dim_col.replace("_"," ").title(),
                                        metric_col.replace("_"," ").title()], "rows": []},
            "summary": {f"top_{dim_col}": "No data", "total": 0},
            "metrics": [f"{metric_col} aggregated by {dim_col}"],
            "_delta": None,
        }

    grp = grp.rename(columns={dim_col: "name", metric_col: "value"})
    chart_data = grp.to_dict("records")

    headers = [dim_col.replace("_"," ").title(), metric_col.replace("_"," ").title()]
    rows = [[str(r["name"]), fmt_inr(r["value"])] for _, r in grp.iterrows()]
    if secondary_col and secondary_col in grp.columns:
        headers.append(secondary_col.replace("_"," ").title())
        for i, (_, r) in enumerate(grp.iterrows()):
            rows[i].append(fmt_inr(r[secondary_col]))

    top = str(grp.iloc[0]["name"]) if not grp.empty else "—"
    return {
        "chart_type": "bar",
        "chart_data": chart_data,
        "table_data": {"headers": headers, "rows": rows},
        "summary":    {f"top_{dim_col}": top, "total": float(grp["value"].sum())},
        "metrics":    [f"{metric_col} aggregated by {dim_col}"],
        "_delta":     {"value": f"{top} leads", "positive": True},
    }


def _by_category_pie(df: pd.DataFrame, dim_col: str, metric_col: str) -> dict:
    grp = (df.groupby(dim_col, as_index=False)
             .agg(value=(metric_col, "sum"))
             .sort_values("value", ascending=False))

    if grp.empty:
        return {
            "chart_type": "pie", "chart_data": [],
            "table_data": {"headers": [dim_col.replace("_"," ").title(), "Share"], "rows": []},
            "summary": {"top_category": "No data", "top_share": 0},
            "metrics": [f"Share = {dim_col} {metric_col} / total {metric_col} × 100"],
            "_delta": None,
        }

    total  = grp["value"].sum()
    grp["pct"] = (grp["value"] / total * 100).round(1) if total else 0.0
    grp = grp.rename(columns={dim_col: "name"})

    chart_data = grp[["name","pct"]].rename(columns={"pct":"value"}).to_dict("records")
    rows = [[str(r["name"]), f"{r['pct']}%"] for _, r in grp.iterrows()]
    top     = str(grp.iloc[0]["name"]) if not grp.empty else "—"
    top_pct = float(grp.iloc[0]["pct"]) if not grp.empty else 0

    return {
        "chart_type": "pie",
        "chart_data": chart_data,
        "table_data": {"headers": [dim_col.replace("_"," ").title(), "Share"], "rows": rows},
        "summary":    {"top_category": top, "top_share": top_pct},
        "metrics":    [f"Share = {dim_col} {metric_col} / total {metric_col} × 100"],
        "_delta":     {"value": f"{top} #1", "positive": True},
    }


def _by_time(df: pd.DataFrame, metric_col: str, cost_col: str | None) -> dict:
    if "_month" not in df.columns:
        return {}

    agg = {metric_col: (metric_col, "sum")}
    if cost_col and cost_col != metric_col:
        agg["_cost"] = (cost_col, "sum")

    grp = df.groupby("_month", as_index=False).agg(**agg)
    grp["_order"] = grp["_month"].apply(
        lambda m: MONTH_ORDER.index(m) if m in MONTH_ORDER else 99
    )
    grp = grp.sort_values("_order").drop(columns="_order")

    if grp.empty:
        return {
            "chart_type": "line", "chart_data": [],
            "table_data": {"headers": ["Month", metric_col.replace("_"," ").title()], "rows": []},
            "summary": {"first_value": 0, "last_value": 0},
            "metrics": [f"Monthly {metric_col} trend"],
            "_delta": None,
        }

    grp = grp.rename(columns={"_month": "month", metric_col: "revenue"})
    if "_cost" in grp.columns:
        grp = grp.rename(columns={"_cost": "expenses"})

    chart_data = grp.to_dict("records")
    headers = ["Month", metric_col.replace("_"," ").title()]
    rows    = [[r["month"], fmt_inr(r["revenue"])] for _, r in grp.iterrows()]
    if "expenses" in grp.columns:
        headers += ["Expenses", "Net"]
        for i, (_, r) in enumerate(grp.iterrows()):
            rows[i] += [fmt_inr(r["expenses"]), fmt_inr(r["revenue"] - r["expenses"])]

    first, last = float(grp["revenue"].iloc[0]), float(grp["revenue"].iloc[-1])
    delta_val, delta_pos = pct_delta(first, last)

    return {
        "chart_type": "line",
        "chart_data": chart_data,
        "table_data": {"headers": headers, "rows": rows},
        "summary":    {"first_value": first, "last_value": last},
        "metrics":    [f"Monthly {metric_col} trend"],
        "_delta":     {"value": delta_val, "positive": delta_pos},
    }


# ── intent → display aggregation router ─────────────────────────────────────────

def _pick_aggregator(intent: Intent, schema: DataSchema, df: pd.DataFrame) -> dict:
    metric = schema.primary_metric()
    if not metric:
        raise ValueError("No numeric column found in dataset.")

    dim = intent.dimension
    ct  = intent.chart_type

    # Time-based
    if dim == "month" or (dim == "auto" and ct == "line"):
        if schema.date_col and "_month" in df.columns:
            return _by_time(df, metric, schema.cost_col)

    # Pie / category share
    if ct == "pie" or dim == "category":
        cat_col = schema.category_col or schema.primary_dimension()
        if cat_col:
            return _by_category_pie(df, cat_col, metric)

    # Product dimension
    if dim == "product" and schema.product_col:
        return _by_dimension(df, schema.product_col, metric, schema.profit_col)

    # Region / bar (default)
    dim_col = (
        schema.region_col   if dim == "region"   else
        schema.category_col if dim == "category" else
        schema.primary_dimension()
    )
    if dim_col:
        return _by_dimension(df, dim_col, metric, schema.profit_col)

    # Last resort
    if schema.categorical_cols and schema.numeric_cols:
        return _by_dimension(df, schema.categorical_cols[0], schema.numeric_cols[0])

    raise ValueError("Could not determine a valid dimension/metric pair from this dataset.")


# ── public entry point ───────────────────────────────────────────────────────────

def analyze(intent: Intent, csv_filename: str | None = None) -> dict:
    df     = _load(csv_filename)
    schema = detect_schema(df)

    if schema.date_col:
        df = _enrich_dates(df, schema.date_col)

    # Display aggregation (what gets charted/tabled)
    raw   = _pick_aggregator(intent, schema, df)
    delta = raw.pop("_delta", None)

    # Full context across ALL columns (what Gemini uses to answer)
    full_context = _build_full_context(df, schema)

    updated = datetime.now().strftime("%b %d, %Y")
    source  = f"Source: {csv_filename or 'sales_data.csv'} · {len(df):,} rows · Updated {updated}"

    return _to_native({
        "chart_type":   raw["chart_type"],
        "chart_data":   raw["chart_data"],
        "table_data":   raw["table_data"],
        "metrics":      raw["metrics"],
        "source":       source,
        "delta":        delta,
        "summary":      raw.get("summary", {}),
        "schema":       schema.to_dict(),
        "full_context": full_context,   # ← NEW: rich context for Gemini
    })


def get_schema(csv_filename: str | None = None) -> dict:
    df     = _load(csv_filename)
    schema = detect_schema(df)

    sample = df.head(5).fillna("").astype(str).to_dict("records")
    stats  = {}
    for col in schema.numeric_cols:
        stats[col] = {
            "min":  round(float(df[col].min()), 2),
            "max":  round(float(df[col].max()), 2),
            "mean": round(float(df[col].mean()), 2),
        }

    return {
        "row_count":   len(df),
        "col_count":   len(df.columns),
        "schema":      schema.to_dict(),
        "sample_rows": sample,
        "stats":       stats,
    }
