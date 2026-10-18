import pandas as pd
import numpy as np
import re
from utils.helpers import format_number, compute_delta


def _pick_numeric(df: pd.DataFrame, schema: dict, question: str) -> str | None:
    q = question.lower()
    for col in schema["numeric_columns"]:
        if col.lower() in q:
            return col
    return schema["numeric_columns"][0] if schema["numeric_columns"] else None


def _pick_category(df: pd.DataFrame, schema: dict, question: str) -> str | None:
    q = question.lower()
    for col in schema["categorical_columns"]:
        if col.lower() in q:
            return col
    return schema["categorical_columns"][0] if schema["categorical_columns"] else None


def _pick_date(df: pd.DataFrame, schema: dict) -> str | None:
    return schema["date_columns"][0] if schema["date_columns"] else None


async def run_pandas_ops(state: dict, config=None) -> dict:
    question = state["question"].lower()
    results = []

    for fname, info in state["active_datasets"].items():
        df = info["df"].copy()
        schema = info["schema"]

        num_col  = _pick_numeric(df, schema, question)
        cat_col  = _pick_category(df, schema, question)
        date_col = _pick_date(df, schema)

        # --- Parse date column if present ---
        if date_col and date_col in df.columns:
            try:
                df[date_col] = pd.to_datetime(df[date_col], infer_datetime_format=True, errors="coerce")
            except Exception:
                pass

        ops_run = []

        # TOP / BOTTOM N
        top_match = re.search(r"\btop[\s-]?(\d+)\b", question)
        bot_match = re.search(r"\bbottom[\s-]?(\d+)\b", question)
        n = int(top_match.group(1)) if top_match else (int(bot_match.group(1)) if bot_match else 5)

        if (top_match or bot_match or re.search(r"\bbest|worst|highest|lowest|rank\b", question)) and num_col and cat_col:
            grp = df.groupby(cat_col)[num_col].sum().reset_index()
            grp = grp.sort_values(num_col, ascending=bool(bot_match))
            result_df = grp.head(n)
            ops_run.append({"op": "top_n", "data": result_df.to_dict(orient="records"),
                            "num_col": num_col, "cat_col": cat_col, "n": n, "filename": fname})

        # TREND / TIME SERIES
        if re.search(r"\btrend|monthly|weekly|yearly|quarterly|over time|time series\b", question) and date_col and num_col:
            freq = "ME" if "month" in question else ("W" if "week" in question else ("QE" if "quarter" in question else "YE"))
            ts = df.set_index(date_col)[num_col].resample(freq).sum().reset_index()
            ts.columns = [date_col, num_col]
            ts[date_col] = ts[date_col].astype(str)
            ops_run.append({"op": "time_series", "data": ts.to_dict(orient="records"),
                            "num_col": num_col, "date_col": date_col, "filename": fname})

        # PERCENTAGE / SHARE
        if re.search(r"\bpercentage|share|contribution|proportion|breakdown\b", question) and num_col and cat_col:
            grp = df.groupby(cat_col)[num_col].sum()
            share = (grp / grp.sum() * 100).round(2).reset_index()
            share.columns = [cat_col, "percentage"]
            ops_run.append({"op": "share", "data": share.to_dict(orient="records"),
                            "cat_col": cat_col, "num_col": num_col, "filename": fname})

        # AVERAGE / MEAN
        if re.search(r"\baverage|mean|avg\b", question) and num_col:
            if cat_col:
                grp = df.groupby(cat_col)[num_col].mean().round(2).reset_index()
                ops_run.append({"op": "grouped_mean", "data": grp.to_dict(orient="records"),
                                "num_col": num_col, "cat_col": cat_col, "filename": fname})
            else:
                avg = round(df[num_col].mean(), 2)
                ops_run.append({"op": "mean_scalar", "value": avg, "num_col": num_col, "filename": fname})

        # TOTAL / SUM
        if re.search(r"\btotal|sum\b", question) and num_col:
            total = round(df[num_col].sum(), 2)
            ops_run.append({"op": "sum_scalar", "value": total, "num_col": num_col, "filename": fname})

        # COUNT
        if re.search(r"\bhow many|count\b", question):
            if cat_col:
                cnt = df.groupby(cat_col).size().reset_index(name="count")
                ops_run.append({"op": "count_grouped", "data": cnt.to_dict(orient="records"),
                                "cat_col": cat_col, "filename": fname})
            else:
                ops_run.append({"op": "count_scalar", "value": len(df), "filename": fname})

        # CORRELATION
        if re.search(r"\bcorrelat\b", question) and len(schema["numeric_columns"]) >= 2:
            corr = df[schema["numeric_columns"]].corr().round(3)
            ops_run.append({"op": "correlation", "data": corr.to_dict(), "filename": fname})

        # OUTLIER / ANOMALY
        if re.search(r"\boutlier|anomaly|spike|unusual\b", question) and num_col:
            q1, q3 = df[num_col].quantile(0.25), df[num_col].quantile(0.75)
            iqr = q3 - q1
            outliers = df[(df[num_col] < q1 - 1.5 * iqr) | (df[num_col] > q3 + 1.5 * iqr)]
            ops_run.append({"op": "outliers", "data": outliers.head(10).to_dict(orient="records"),
                            "num_col": num_col, "count": len(outliers), "filename": fname})

        # PERIOD OVER PERIOD DELTA
        if re.search(r"\bgrowth|change|delta|increase|decrease|compare.*period|yoy|mom|wow\b", question) and date_col and num_col:
            ts = df.set_index(date_col)[num_col].resample("ME").sum()
            if len(ts) >= 2:
                delta = compute_delta(float(ts.iloc[-1]), float(ts.iloc[-2]))
                ops_run.append({"op": "period_delta", "delta_pct": delta,
                                "current": float(ts.iloc[-1]), "previous": float(ts.iloc[-2]),
                                "num_col": num_col, "filename": fname})

        # Fallback: basic describe
        if not ops_run and num_col:
            desc = df[num_col].describe().round(2).to_dict()
            ops_run.append({"op": "describe", "data": desc, "num_col": num_col, "filename": fname})

        results.extend(ops_run)

    state["pandas_results"] = results
    return state