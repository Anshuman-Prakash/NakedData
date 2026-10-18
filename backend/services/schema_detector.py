import re
import pandas as pd
from typing import Dict, Any


ROLE_PATTERNS: Dict[str, list] = {
    "revenue":   [r"revenue", r"sales", r"income", r"earning", r"turnover", r"gross"],
    "cost":      [r"cost", r"expense", r"expenditure", r"spend", r"price", r"cogs"],
    "quantity":  [r"qty", r"quantity", r"units", r"volume", r"count", r"num"],
    "profit":    [r"profit", r"margin", r"net", r"ebit", r"ebitda"],
    "date":      [r"date", r"time", r"month", r"year", r"day", r"period", r"week", r"quarter"],
    "region":    [r"region", r"area", r"zone", r"territory", r"geo", r"country", r"state", r"city", r"location"],
    "category":  [r"categor", r"type", r"segment", r"class", r"group", r"tier"],
    "product":   [r"product", r"item", r"sku", r"good", r"service", r"model"],
    "customer":  [r"customer", r"client", r"user", r"account", r"buyer", r"member"],
    "id":        [r"^id$", r"_id$", r"^key$"],
    "rating":    [r"rating", r"score", r"review", r"rank", r"star"],
    "status":    [r"status", r"state", r"flag", r"active", r"enabled"],
}


def _match_role(col: str) -> str:
    col_lower = col.lower().replace(" ", "_")
    for role, patterns in ROLE_PATTERNS.items():
        for pat in patterns:
            if re.search(pat, col_lower):
                return role
    return "other"


def detect_schema(df: pd.DataFrame) -> Dict[str, Any]:
    schema = {}
    for col in df.columns:
        dtype = str(df[col].dtype)
        role = _match_role(col)

        # Override role based on dtype if pattern didn't match well
        if role == "other":
            if pd.api.types.is_numeric_dtype(df[col]):
                role = "numeric"
            elif pd.api.types.is_datetime64_any_dtype(df[col]):
                role = "date"

        # Try to parse date columns
        if role == "date" and not pd.api.types.is_datetime64_any_dtype(df[col]):
            try:
                pd.to_datetime(df[col], infer_datetime_format=True)
                role = "date"
            except Exception:
                pass

        n_unique = int(df[col].nunique())
        sample_values = df[col].dropna().unique()[:5].tolist()
        try:
            sample_values = [str(v) for v in sample_values]
        except Exception:
            sample_values = []

        schema[col] = {
            "dtype": dtype,
            "role": role,
            "n_unique": n_unique,
            "sample_values": sample_values,
            "null_count": int(df[col].isnull().sum()),
        }

    # Identify primary numeric, date, and category columns
    numeric_cols = [c for c, v in schema.items() if v["role"] in ("revenue", "cost", "quantity", "profit", "numeric", "rating")]
    date_cols    = [c for c, v in schema.items() if v["role"] == "date"]
    cat_cols     = [c for c, v in schema.items() if v["role"] in ("region", "category", "product", "customer", "status")]

    return {
        "columns": schema,
        "numeric_columns": numeric_cols,
        "date_columns": date_cols,
        "categorical_columns": cat_cols,
    }