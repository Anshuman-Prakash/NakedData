import re
import pandas as pd
from typing import Dict, Any
from services.date_parse import parse_dates


def _word(w: str) -> str:
    # Short words must match whole words: "count" is inside "country" and
    # "discount", "net" inside "internet", "star" inside "start".
    return rf"(?:^|_){w}s?(?:_|$)"


ROLE_PATTERNS: Dict[str, list] = {
    "revenue":   [r"revenue", r"sales", r"income", r"earning", r"turnover", r"gross"],
    "cost":      [r"cost", r"expense", r"expenditure", r"spend", r"price", r"cogs"],
    "quantity":  [r"qty", r"quantity", r"units", r"volume", _word("count"), _word("num")],
    "profit":    [r"profit", r"margin", _word("net"), r"ebit", r"ebitda"],
    "date":      [r"date", r"time", r"month", r"year", r"day", r"period", r"week", r"quarter"],
    "region":    [r"region", r"area", r"zone", r"territory", _word("geo"), r"country", r"state", r"city", r"location"],
    "category":  [r"categor", r"type", r"segment", r"class", r"group", r"tier"],
    "product":   [r"product", r"item", r"sku", _word("good"), r"service", r"model"],
    "customer":  [r"customer", r"client", r"user", r"account", r"buyer", r"member"],
    # Postal codes and phone numbers are stored as numbers but are identifiers:
    # summing or averaging them is meaningless.
    "id":        [r"^id$", r"_id$", r"^key$", r"postal", r"zip", r"pincode", _word("pin"),
                  r"phone", r"mobile", _word("code")],
    "rating":    [r"rating", r"score", r"review", r"rank", _word("star")],
    "status":    [r"status", r"state", r"flag", r"active", r"enabled"],
}


NUMERIC_ROLES = ("revenue", "cost", "quantity", "profit", "numeric", "rating")
MIN_PARSED_DATE_SHARE = 0.8


def _match_role(col: str) -> str:
    col_lower = re.sub(r"[^a-z0-9]+", "_", col.lower()).strip("_")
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

        is_numeric = pd.api.types.is_numeric_dtype(df[col])

        # A name can suggest a metric while the values are text ("Sales Method"
        # holds "In-store"); summing those would fail, so treat them as labels.
        if role in NUMERIC_ROLES and not is_numeric:
            role = "label"

        # Override role based on dtype if pattern didn't match well
        if role == "other":
            if is_numeric:
                role = "numeric"
            elif pd.api.types.is_datetime64_any_dtype(df[col]):
                role = "date"
            else:
                # Unrecognised text columns ("Retailer", "Ship Mode") are still
                # labels a user may group by when they name them.
                role = "label"

        # A column named like a date ("Delivery Time" holding "2 days") is only
        # a date if most of its values actually parse as one.
        if role == "date" and parse_dates(df[col]).notna().mean() < MIN_PARSED_DATE_SHARE:
            role = "label"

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
    numeric_cols = [c for c, v in schema.items() if v["role"] in NUMERIC_ROLES]
    date_cols    = [c for c, v in schema.items() if v["role"] == "date"]
    cat_cols     = [c for c, v in schema.items() if v["role"] in ("region", "category", "product", "customer", "status", "label")]

    return {
        "columns": schema,
        "numeric_columns": numeric_cols,
        "date_columns": date_cols,
        "categorical_columns": cat_cols,
    }