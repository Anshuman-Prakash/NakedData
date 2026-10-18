from fastapi import APIRouter, HTTPException
from services.graph import run_graph
from services.query_history import save_query
from routes.upload import get_session

router = APIRouter()


@router.post("/ask")
async def ask(payload: dict):
    question = payload.get("question", "").strip()
    active_file = payload.get("active_file")   # optional: target a specific dataset

    if not question:
        raise HTTPException(400, "question is required")

    session = get_session()
    if not session:
        raise HTTPException(400, "No dataset loaded. Please upload a file first.")

    # If caller specifies a file, use it; otherwise use all loaded datasets
    if active_file and active_file in session:
        datasets = {active_file: session[active_file]}
    else:
        datasets = session

    result = await run_graph(question, datasets)
    await save_query(question, result.get("answer", ""), result.get("source", ""))
    return result