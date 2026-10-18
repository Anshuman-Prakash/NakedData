import os
import hashlib
import pandas as pd
from typing import Dict, Any, List
from dotenv import load_dotenv

load_dotenv()

MONGO_URI    = os.getenv("MONGO_URI", "mongodb://localhost:27017")
MONGO_DB     = os.getenv("MONGO_DB_NAME", "intelliquery")
EMBED_MODEL  = os.getenv("EMBEDDING_MODEL", "all-MiniLM-L6-v2")

_embed_model = None


def _get_model():
    global _embed_model
    if _embed_model is None:
        from sentence_transformers import SentenceTransformer
        _embed_model = SentenceTransformer(EMBED_MODEL)
    return _embed_model


def _get_collection(name: str):
    from pymongo import MongoClient
    import certifi
    client = MongoClient(MONGO_URI, tlsCAFile=certifi.where())
    return client[MONGO_DB][name]


def _build_chunks(filename: str, df: pd.DataFrame, schema: Dict) -> List[Dict]:
    chunks = []

    # Chunk 1: overall summary
    summary_lines = [f"Dataset: {filename}", f"Rows: {len(df)}", f"Columns: {', '.join(df.columns)}"]
    for col, info in schema["columns"].items():
        summary_lines.append(f"{col} [{info['role']}]: {info['n_unique']} unique values, sample={info['sample_values'][:3]}")
    chunks.append({"type": "summary", "text": "\n".join(summary_lines)})

    # Chunk per numeric column: stats
    for col in schema["numeric_columns"]:
        if col not in df.columns:
            continue
        try:
            stats = df[col].describe().to_dict()
            text = f"Column '{col}' stats in {filename}: " + ", ".join(f"{k}={round(v,2)}" for k, v in stats.items())
            chunks.append({"type": "column_stats", "col": col, "text": text})
        except Exception:
            pass

    # Chunk per categorical: top values
    for col in schema["categorical_columns"]:
        if col not in df.columns:
            continue
        try:
            top = df[col].value_counts().head(10).to_dict()
            text = f"Top values for '{col}' in {filename}: " + ", ".join(f"{k}={v}" for k, v in top.items())
            chunks.append({"type": "top_values", "col": col, "text": text})
        except Exception:
            pass

    return chunks


async def store_embeddings(filename: str, df: pd.DataFrame, schema: Dict):
    col = _get_collection("intelliquery_embeddings")
    model = _get_model()
    chunks = _build_chunks(filename, df, schema)

    docs = []
    for chunk in chunks:
        embedding = model.encode(chunk["text"]).tolist()
        doc_id = hashlib.md5((filename + chunk["text"]).encode()).hexdigest()
        docs.append({
            "_id": doc_id,
            "filename": filename,
            "chunk_type": chunk["type"],
            "text": chunk["text"],
            "embedding": embedding,
        })

    for doc in docs:
        col.replace_one({"_id": doc["_id"]}, doc, upsert=True)


async def similarity_search(query: str, filename: str = None, top_k: int = 5) -> List[str]:
    model = _get_model()
    q_emb = model.encode(query).tolist()
    col = _get_collection("intelliquery_embeddings")

    filt = {}
    if filename:
        filt["filename"] = filename

    docs = list(col.find(filt, {"text": 1, "embedding": 1}))
    if not docs:
        return []

    from sklearn.metrics.pairwise import cosine_similarity
    import numpy as np

    embeddings = [d["embedding"] for d in docs]
    sims = cosine_similarity([q_emb], embeddings)[0]
    top_idx = np.argsort(sims)[::-1][:top_k]
    return [docs[i]["text"] for i in top_idx]