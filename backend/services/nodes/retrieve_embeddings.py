from services.embedding_store import similarity_search


async def retrieve_embeddings(state: dict, config=None) -> dict:
    question = state["question"]
    fname = state.get("active_fname")
    contexts = await similarity_search(question, filename=fname, top_k=4)
    state["embedding_context"] = "\n\n".join(contexts)
    return state