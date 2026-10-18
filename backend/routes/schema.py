from fastapi import APIRouter
from routes.upload import get_session
from services.query_history import get_history

router = APIRouter()


@router.get("/schema")
async def get_schema():
    session = get_session()
    return {
        fname: {
            "rows": len(info["df"]),
            "columns": list(info["df"].columns),
            "schema": info["schema"],
            "sheets": list(info["sheets"].keys()),
        }
        for fname, info in session.items()
    }


@router.get("/history")
async def history(limit: int = 50):
    return await get_history(limit)