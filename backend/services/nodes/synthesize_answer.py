import json
from services.ollama_client import chat


SYSTEM = """You are NakedData, an expert data analyst. You answer questions about datasets clearly and concisely for non-technical users.

Rules:
- Use ONLY the computation results and context provided — never invent numbers.
- Bold the single most important number using **number** markdown.
- Keep data answers to 2–3 sentences max.
- Do not add a source or citation line; the app adds one itself.
- If the user asks about trends, mention the direction clearly.
- Do not use jargon. Write for a business user, not an engineer.
"""


# Groq's free tier allows 8,000 tokens per minute, and a grouped result over a
# high-cardinality column (e.g. ~800 customers) alone exceeds that. The LLM
# only needs the leading rows to write a 2-3 sentence answer; charts still get
# the full result because this trims a copy.
MAX_ROWS_FOR_LLM = 25


def _trim_for_prompt(result: dict) -> dict:
    rows = result.get("data")
    if not isinstance(rows, list) or len(rows) <= MAX_ROWS_FOR_LLM:
        return result

    if result.get("op") == "time_series":
        kept = rows[-MAX_ROWS_FOR_LLM:]
        note = f"showing the latest {MAX_ROWS_FOR_LLM} of {len(rows)} periods"
    else:
        value_key = next(
            (k for k in (result.get("num_col"), "percentage", "count") if k and k in rows[0]),
            None,
        )
        if value_key:
            rows = sorted(rows, key=lambda r: r[value_key], reverse=True)
        kept = rows[:MAX_ROWS_FOR_LLM]
        note = f"showing the top {MAX_ROWS_FOR_LLM} of {len(rows)} rows"

    return {**result, "data": kept, "rows_note": note}


async def synthesize_answer(state: dict, config=None) -> dict:
    question = state["question"]
    pandas_results = state.get("pandas_results", [])
    embedding_context = state.get("embedding_context", "")

    trimmed = [_trim_for_prompt(r) for r in pandas_results]
    computation_str = json.dumps(trimmed, default=str)

    user_prompt = f"""Question: {question}

Computation Results:
{computation_str}

Background Context from Dataset:
{embedding_context}

Write a clear, grounded answer based only on the above."""

    answer = await chat(SYSTEM, user_prompt, max_tokens=512)

    state["answer"] = _strip_source_lines(answer)
    state["source"] = _build_source(pandas_results)
    return state


def _strip_source_lines(answer: str) -> str:
    # The model sometimes writes its own "Source:" line despite the prompt, and
    # it guesses the row count; drop it so only the computed citation is shown.
    kept = [line for line in answer.splitlines() if not line.strip().lower().startswith("source:")]
    return "\n".join(kept).strip()


def _build_source(pandas_results: list) -> str:
    # Built from the computation itself so the row count and column are exact,
    # not whatever the LLM chose to write.
    if not pandas_results:
        return ""
    first = pandas_results[0]
    parts = [first.get("filename", "")]
    if "rows" in first:
        parts.append(f"{first['rows']:,} rows")
    columns = sorted({c for r in pandas_results for c in (r.get("num_col"), r.get("cat_col")) if c})
    if columns:
        parts.append("column" + ("s" if len(columns) > 1 else "") + ": " + ", ".join(columns))
    return " · ".join(p for p in parts if p)