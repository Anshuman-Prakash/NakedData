import os
from datetime import datetime
from dotenv import load_dotenv

load_dotenv()

MONGO_URI = os.getenv("MONGO_URI", "mongodb://localhost:27017")
MONGO_DB  = os.getenv("MONGO_DB_NAME", "intelliquery")


def _col():
    from pymongo import MongoClient
    import certifi
    return MongoClient(MONGO_URI, tlsCAFile=certifi.where())[MONGO_DB]["intelliquery_query_history"]


async def save_query(question: str, answer: str, source: str = ""):
    _col().insert_one({
        "question": question,
        "answer": answer,
        "source": source,
        "timestamp": datetime.utcnow().isoformat(),
    })


async def get_history(limit: int = 50) -> list:
    docs = list(_col().find({}, {"_id": 0}).sort("timestamp", -1).limit(limit))
    return docs


async def find_similar_past(question: str) -> str | None:
    """Simple keyword overlap to find a cached answer."""
    q_words = set(question.lower().split())
    docs = list(_col().find({}, {"_id": 0, "question": 1, "answer": 1}).sort("timestamp", -1).limit(200))
    best, best_score = None, 0
    for d in docs:
        d_words = set(d["question"].lower().split())
        score = len(q_words & d_words) / max(len(q_words | d_words), 1)
        if score > best_score:
            best_score, best = score, d
    if best and best_score > 0.7:
        return best["answer"]
    return None