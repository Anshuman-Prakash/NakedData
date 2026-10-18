"""
Lightweight intent parser — no ML needed.
Maps a natural-language query to a structured intent dict that drives analysis.
Also detects whether a query is data-related or a general conversation question.
"""

from dataclasses import dataclass, field


@dataclass
class Intent:
    dimension: str          # "region" | "category" | "month" | "product" | "auto"
    metric: str             # "sales" | "revenue" | "profit" | "expenses" | "auto"
    chart_type: str         # "bar" | "line" | "pie"
    time_scope: str         # "monthly" | "yearly" | "all"
    is_data_query: bool     # True = run dataset analysis; False = answer as general LLM
    keywords: list[str] = field(default_factory=list)


# ── keyword maps ────────────────────────────────────────────────────────────────

_DIMENSION_HINTS = {
    "region":   ["region", "north", "south", "east", "west", "geographic", "area",
                 "zone", "country", "city", "state", "location"],
    "category": ["category", "product category", "segment", "electronics", "apparel",
                 "sports", "kitchen", "portfolio"],
    "month":    ["month", "monthly", "trend", "over time", "ytd", "year", "quarter",
                 "q1", "q2", "q3", "q4", "jan", "feb", "mar", "apr", "may", "jun",
                 "jul", "aug", "sep", "oct", "nov", "dec"],
    "product":  ["product", "item", "sku", "top product", "best seller"],
}

_METRIC_HINTS = {
    "revenue":  ["revenue", "income", "earning", "turnover", "sales revenue"],
    "profit":   ["profit", "margin", "net", "earnings", "bottom line"],
    "expenses": ["expense", "cost", "spending", "cogs", "expenditure"],
    "sales":    ["sale", "sold", "unit", "volume", "quantity"],
}

_CHART_HINTS = {
    "pie":  ["share", "mix", "proportion", "breakdown", "distribution", "percentage",
             "most profitable", "which category", "which product"],
    "line": ["trend", "over time", "monthly", "ytd", "growth", "forecast",
             "timeline", "quarter", "last year", "this year"],
    "bar":  ["compare", "comparison", "drop", "fall", "decline", "increase",
             "region", "vs", "versus", "rank", "top", "best", "worst"],
}

# Strong signals that this IS a data query
_DATA_QUERY_HINTS = [
    "sale", "sales", "revenue", "profit", "expense", "cost",
    "trend", "region", "category", "product", "monthly", "yearly",
    "quarter", "dataset", "data", "chart", "graph", "show", "compare",
    "analysis", "analyse", "analyze", "performance", "growth", "decline",
    "top", "bottom", "best", "worst", "rank", "breakdown", "distribution",
    "segment", "forecast", "ytd", "q1", "q2", "q3", "q4",
]

# Strong signals that this is NOT a data query
_GENERAL_QUERY_HINTS = [
    "hi", "hii", "hello", "hey", "how are you", "what is", "who is",
    "tell me about", "explain", "define", "what do you think", "help me",
    "can you", "thanks", "thank you", "good morning", "good evening",
    "who are you", "what can you do", "joke", "poem", "write",
]


def _is_data_query(q: str) -> bool:
    """
    Determine if the query is about the loaded dataset or a general question.
    Returns True if it's dataset-related, False if it's a general/conversational query.
    """
    # Check for strong general-chat signals first
    for hint in _GENERAL_QUERY_HINTS:
        if hint in q:
            # Only treat as general if no data keyword overrides it
            has_data_override = any(d in q for d in _DATA_QUERY_HINTS)
            if not has_data_override:
                return False

    # Check for any data-related keywords
    if any(hint in q for hint in _DATA_QUERY_HINTS):
        return True

    # Check for dimension or metric hints
    all_hints = (
        [h for hints in _DIMENSION_HINTS.values() for h in hints] +
        [h for hints in _METRIC_HINTS.values() for h in hints] +
        [h for hints in _CHART_HINTS.values() for h in hints]
    )
    if any(h in q for h in all_hints):
        return True

    # Short queries with no data keywords are likely general chat
    if len(q.split()) <= 4:
        return False

    # Default: treat longer unknown queries as data queries
    return True


def parse_intent(query: str) -> Intent:
    q = query.lower()

    # ── is this even a data query? ───────────────────────────────────────────────
    is_data = _is_data_query(q)

    # ── dimension ────────────────────────────────────────────────────────────────
    dimension = "auto"
    for dim, hints in _DIMENSION_HINTS.items():
        if any(h in q for h in hints):
            dimension = dim
            break

    # ── metric ───────────────────────────────────────────────────────────────────
    metric = "auto"
    for met, hints in _METRIC_HINTS.items():
        if any(h in q for h in hints):
            metric = met
            break

    # ── chart type ───────────────────────────────────────────────────────────────
    chart_type = "bar"
    for ct, hints in _CHART_HINTS.items():
        if any(h in q for h in hints):
            chart_type = ct
            break

    # Override chart type based on dimension when not explicit
    if chart_type == "bar":
        if dimension == "month":
            chart_type = "line"
        elif dimension == "category":
            chart_type = "pie"

    # ── time scope ───────────────────────────────────────────────────────────────
    time_scope = "all"
    if any(w in q for w in ["this year", "ytd", "fy"]):
        time_scope = "yearly"
    elif any(w in q for w in ["month", "monthly", "last month", "this month"]):
        time_scope = "monthly"

    keywords = [w for w in q.split() if len(w) > 3]

    return Intent(
        dimension=dimension,
        metric=metric,
        chart_type=chart_type,
        time_scope=time_scope,
        is_data_query=is_data,
        keywords=keywords,
    )
