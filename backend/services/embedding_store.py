import os
import hashlib
import pandas as pd
from typing import Dict, Any, List
from dotenv import load_dotenv

load_dotenv()

MONGO_URI    = os.getenv("MONGO_URI", "mongodb://localhost:27017")
MONGO_DB     = os.getenv("MONGO_DB_NAME", "nakeddata")
EMBED_MODEL  = os.getenv("EMBEDDING_MODEL", "sentence-transformers/all-MiniLM-L6-v2")

_embed_model = None


def _get_model():
    # fastembed runs the model on ONNX Runtime instead of PyTorch, which keeps
    # the backend inside the 512 MB memory limit of Render's free tier.
    global _embed_model
    if _embed_model is None:
        from fastembed import TextEmbedding
        _embed_model = TextEmbedding(model_name=EMBED_MODEL)
    return _embed_model


# fastembed's default batch of 256 makes ONNX Runtime reserve ~300 MB of working
# memory, which got the service killed on Render's 512 MB free tier. A file
# yields only a few dozen chunks, so batches of 4 cost no noticeable time and
# keep the model under ~120 MB.
EMBED_BATCH_SIZE = 4


def _embed(texts: List[str]) -> List[List[float]]:
    return [vec.tolist() for vec in _get_model().embed(texts, batch_size=EMBED_BATCH_SIZE)]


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
    col = _get_collection("nakeddata_embeddings")
    chunks = _build_chunks(filename, df, schema)
    embeddings = _embed([chunk["text"] for chunk in chunks])

    docs = []
    for chunk, embedding in zip(chunks, embeddings):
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
    q_emb = _embed([query])[0]
    col = _get_collection("nakeddata_embeddings")

    filt = {}
    if filename:
        filt["filename"] = filename

    docs = list(col.find(filt, {"text": 1, "embedding": 1}))
    if not docs:
        return []

    import numpy as np

    # Plain numpy instead of scikit-learn: importing sklearn (and scipy) costs
    # tens of MB of RAM for what is one matrix-vector product.
    embeddings = np.array([d["embedding"] for d in docs])
    q = np.array(q_emb)
    sims = embeddings @ q / (np.linalg.norm(embeddings, axis=1) * np.linalg.norm(q) + 1e-12)
    top_idx = np.argsort(sims)[::-1][:top_k]
    return [docs[i]["text"] for i in top_idx]