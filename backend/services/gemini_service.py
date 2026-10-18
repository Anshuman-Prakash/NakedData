"""
Gemini API integration.
- For data queries: uses full_context (all columns × all metrics) so Gemini
  can answer any question about the dataset, not just the displayed chart.
- For general queries: answers as a helpful AI assistant.
"""

import os
import textwrap
import httpx

_URL = "https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent?key={key}"


def _get_api_key() -> str:
    return os.getenv("GEMINI_API_KEY", "").strip()


def _get_model() -> str:
    return os.getenv("GEMINI_MODEL", "gemini-1.5-flash").strip()


def _safe_preview(data, limit=5):
    if isinstance(data, list):
        return data[:limit]
    if isinstance(data, dict):
        return {k: data[k] for k in list(data)[:limit]}
    return data


def _build_data_prompt(query: str, analysis: dict) -> str:
    """
    Prompt that gives Gemini the FULL dataset context — every categorical column
    broken down by every numeric column — so it can answer any question regardless
    of which dimension was chosen for the display chart.
    """
    full_ctx  = analysis.get("full_context", {})
    schema    = analysis.get("schema", {})

    # What was shown in the chart (for reference)
    display_info = {
        "chart_type": analysis.get("chart_type"),
        "metrics":    analysis.get("metrics", []),
        "summary":    analysis.get("summary", {}),
        "top_rows":   _safe_preview((analysis.get("table_data") or {}).get("rows", []), 5),
    }

    # Full breakdowns across ALL columns
    breakdowns   = full_ctx.get("breakdowns", {})
    totals       = full_ctx.get("totals", {})
    unique_vals  = full_ctx.get("unique_values", {})
    monthly      = full_ctx.get("monthly_trend", {})

    return textwrap.dedent(f"""
        You are a skilled data analyst assistant with access to the user's full dataset.

        User question: "{query}"

        ═══ DATASET OVERVIEW ═══
        Total rows: {full_ctx.get("total_rows", "?")}
        Columns: {schema.get("all_cols", [])}
        Numeric columns: {schema.get("numeric_cols", [])}
        Categorical columns: {schema.get("categorical_cols", [])}

        Overall totals (sum of entire dataset):
        {totals}

        ═══ FULL BREAKDOWNS (every categorical × every numeric) ═══
        {breakdowns}

        ═══ UNIQUE VALUES PER COLUMN ═══
        {unique_vals}

        ═══ MONTHLY TREND ═══
        {monthly if monthly else "No date column found"}

        ═══ WHAT WAS DISPLAYED IN THE CHART ═══
        {display_info}

        ═══ DATA SOURCE ═══
        {analysis.get("source", "unknown")}

        ═══ INSTRUCTIONS ═══
        - Answer the user's question "{query}" DIRECTLY using the data above.
        - Use the breakdowns to find EXACT values (e.g. if asked "sales for Furniture",
          look in breakdowns → Category/Sub-Category → Sales column for "Furniture").
        - Use **bold** to highlight key numbers and names.
        - Keep your answer to 2-3 sentences maximum.
        - Use ACTUAL column names and values from the data — never say "the leading segment".
        - If the user asks for a specific value (like a category or product), look it up
          in the breakdowns and state it precisely.
        - Do NOT say you cannot find the data if it exists in the breakdowns above.
        - Do NOT mention charts, tables, or that you are an AI.
    """).strip()


def _build_general_prompt(query: str) -> str:
    return textwrap.dedent(f"""
        You are a helpful AI assistant embedded in a data analytics app.
        The user is asking a general question (not about their dataset).

        User message: "{query}"

        Answer naturally and helpfully in 1-3 sentences.
        If it is a greeting, respond warmly and mention you can also
        answer questions about their sales dataset.
    """).strip()


async def _call_gemini(prompt: str) -> str:
    api_key = _get_api_key()
    model   = _get_model()
    is_thinking = "2.5" in model or "thinking" in model

    url = _URL.format(model=model, key=api_key)

    if is_thinking:
        payload = {
            "contents": [{"role": "user", "parts": [{"text": prompt}]}],
            "generationConfig": {
                "thinkingConfig": {"thinkingBudget": 0},
                "maxOutputTokens": 512,
            }
        }
    else:
        payload = {
            "contents": [{"parts": [{"text": prompt}]}],
            "generationConfig": {"maxOutputTokens": 512}
        }

    print(f"[gemini_service] POST {model} — thinking={is_thinking}")
    async with httpx.AsyncClient(timeout=45) as client:
        resp = await client.post(url, json=payload)

    print(f"[gemini_service] Status: {resp.status_code}")
    if resp.status_code != 200:
        print(f"[gemini_service] Error body: {resp.text[:600]}")
        resp.raise_for_status()

    data       = resp.json()
    candidates = data.get("candidates", [])
    if not candidates:
        raise ValueError("Gemini returned 0 candidates")

    parts = candidates[0]["content"].get("parts", [])
    text  = " ".join(p["text"] for p in parts if p.get("text") and not p.get("thought"))
    return text.strip()


async def generate_insight(query: str, analysis: dict, is_data_query: bool = True) -> str:
    api_key = _get_api_key()

    if not api_key:
        print("[gemini_service] No API key — using fallback")
        return _fallback_data_insight(query, analysis) if is_data_query else _fallback_general(query)

    prompt = _build_data_prompt(query, analysis) if is_data_query else _build_general_prompt(query)

    try:
        return await _call_gemini(prompt)
    except Exception as exc:
        print(f"[gemini_service] API call failed: {type(exc).__name__}: {exc}")
        return _fallback_data_insight(query, analysis) if is_data_query else _fallback_general(query)


# ── fallbacks ────────────────────────────────────────────────────────────────────

def _fallback_general(query: str) -> str:
    q = query.strip().lower()
    if any(g in q for g in ["hi", "hello", "hey", "hii"]):
        return (
            "Hello! I'm your AI data analyst. "
            "Feel free to ask me anything about your sales dataset — "
            "trends, comparisons, top performers, and more."
        )
    return (
        "I'm your data analyst assistant. I can answer questions about your dataset "
        "or help with general queries. Try asking something like "
        "'Show sales by region' or 'What is the revenue trend?'"
    )


def _fallback_data_insight(query: str, analysis: dict) -> str:
    """Template fallback using full_context when Gemini is unavailable."""
    full_ctx   = analysis.get("full_context", {})
    breakdowns = full_ctx.get("breakdowns", {})
    totals     = full_ctx.get("totals", {})
    chart_type = analysis.get("chart_type", "bar")
    summary    = analysis.get("summary", {})

    # Try to find a specific value the user asked about
    q = query.lower()
    for cat_col, num_breakdown in breakdowns.items():
        for num_col, values in num_breakdown.items():
            for val_name, val_amount in values.items():
                if str(val_name).lower() in q:
                    return (
                        f"**{val_name}** has a total **{num_col}** of "
                        f"**{val_amount:,.2f}** according to the dataset. "
                        f"This is computed by grouping **{cat_col}** and summing **{num_col}**."
                    )

    # Generic fallbacks by chart type
    if chart_type == "pie":
        top   = summary.get("top_category", "the leading category")
        share = summary.get("top_share", 0)
        return f"**{top}** leads with **{share:.1f}%** of the total."

    if chart_type == "line":
        first = summary.get("first_value", 0)
        last  = summary.get("last_value", 0)
        direction = "grown" if last >= first else "declined"
        pct = abs((last - first) / first * 100) if first else 0
        return f"The trend shows **{direction} by {pct:.1f}%** over the period shown."

    # Bar default
    for k, v in summary.items():
        if k.startswith("top_") and isinstance(v, str):
            total = summary.get("total")
            total_str = f" with **{total:,.2f}** total" if isinstance(total, (int,float)) else ""
            return f"**{v}** leads{total_str}."

    return "Data has been analysed. Please enable the Gemini API key for a detailed insight."
