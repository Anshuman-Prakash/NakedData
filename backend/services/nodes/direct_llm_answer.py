from services.ollama_client import chat

SYSTEM = """You are IntelliQuery, a helpful assistant. Answer the user's general question clearly and concisely."""


async def direct_llm_answer(state: dict, config=None) -> dict:
    answer = await chat(SYSTEM, state["question"], max_tokens=256)
    state["answer"] = answer
    state["source"] = ""
    state["chart"] = None
    state["pandas_results"] = []
    return state