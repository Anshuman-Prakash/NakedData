import json
from services.ollama_client import chat


SYSTEM = """You are IntelliQuery, an expert data analyst. You answer questions about datasets clearly and concisely for non-technical users.

Rules:
- Use ONLY the computation results and context provided — never invent numbers.
- Bold the single most important number using **number** markdown.
- Keep data answers to 2–3 sentences max.
- At the end of every data answer, add a source line: `Source: {filename} · {rows} rows · column: {col}`
- If the user asks about trends, mention the direction clearly.
- Do not use jargon. Write for a business user, not an engineer.
"""


async def synthesize_answer(state: dict, config=None) -> dict:
    question = state["question"]
    pandas_results = state.get("pandas_results", [])
    embedding_context = state.get("embedding_context", "")

    computation_str = json.dumps(pandas_results, indent=2, default=str)

    user_prompt = f"""Question: {question}

Computation Results:
{computation_str}

Background Context from Dataset:
{embedding_context}

Write a clear, grounded answer based only on the above."""

    answer = await chat(SYSTEM, user_prompt, max_tokens=512)

    source = ""
    if pandas_results:
        p = pandas_results[0]
        source = p.get("filename", "")

    state["answer"] = answer
    state["source"] = source
    return state