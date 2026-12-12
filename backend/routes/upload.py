from fastapi import APIRouter, UploadFile, File, HTTPException
from fastapi.responses import JSONResponse
from typing import List
import os, shutil
from dotenv import load_dotenv
import pandas as pd
from services.schema_detector import detect_schema
from services.embedding_store import store_embeddings

load_dotenv()

router = APIRouter()
UPLOAD_DIR = os.path.join(os.path.dirname(__file__), "..", "data", "uploads")
os.makedirs(UPLOAD_DIR, exist_ok=True)
MAX_BYTES = int(os.getenv("MAX_UPLOAD_BYTES", 20971520))

# In-memory session store: filename -> {"df": DataFrame, "schema": {...}, "sheets": {...}}
SESSION: dict = {}


HEADER_SCAN_ROWS = 20


def _find_header_row(raw: pd.DataFrame) -> int:
    # Exported reports often put a title and blank lines above the table. The
    # header is the first row that is about as wide as the widest row nearby;
    # a title row fills only one or two cells.
    filled = raw.head(HEADER_SCAN_ROWS).notna().sum(axis=1)
    if filled.empty or filled.max() == 0:
        return 0
    return int((filled >= 0.8 * filled.max()).idxmax())


def _clean(df: pd.DataFrame) -> pd.DataFrame:
    # Drop columns and rows that are entirely empty, such as a blank left margin.
    df = df.dropna(axis=1, how="all").dropna(axis=0, how="all")
    return df.reset_index(drop=True)


def _read_csv(path: str) -> pd.DataFrame:
    raw = pd.read_csv(path, header=None, encoding="utf-8", on_bad_lines="skip",
                      nrows=HEADER_SCAN_ROWS)
    header = _find_header_row(raw)
    return _clean(pd.read_csv(path, header=header, encoding="utf-8", on_bad_lines="skip"))


def _read_sheet(xf: pd.ExcelFile, sheet: str) -> pd.DataFrame:
    raw = xf.parse(sheet, header=None, nrows=HEADER_SCAN_ROWS)
    return _clean(xf.parse(sheet, header=_find_header_row(raw)))


def _load_file(path: str, filename: str) -> dict:
    ext = filename.rsplit(".", 1)[-1].lower()
    if ext == "csv":
        df = _read_csv(path)
        sheets = {"default": df}
    elif ext in ("xlsx", "xls"):
        xf = pd.ExcelFile(path)
        sheets = {sh: _read_sheet(xf, sh) for sh in xf.sheet_names}
        df = list(sheets.values())[0]
    else:
        raise ValueError(f"Unsupported file type: {ext}")
    schema = detect_schema(df)
    return {"df": df, "schema": schema, "sheets": sheets, "filename": filename}


@router.post("/upload")
async def upload_files(files: List[UploadFile] = File(...)):
    results = []
    for file in files:
        dest = os.path.join(UPLOAD_DIR, file.filename)
        size = 0
        with open(dest, "wb") as f:
            while chunk := await file.read(65536):
                size += len(chunk)
                if size > MAX_BYTES:
                    raise HTTPException(413, "File too large")
                f.write(chunk)
        try:
            info = _load_file(dest, file.filename)
            SESSION[file.filename] = info
            await store_embeddings(file.filename, info["df"], info["schema"])
            results.append({
                "filename": file.filename,
                "rows": len(info["df"]),
                "columns": list(info["df"].columns),
                "schema": info["schema"],
                "sheets": list(info["sheets"].keys()),
            })
        except Exception as e:
            raise HTTPException(400, f"Failed to parse {file.filename}: {e}")
    return {"uploaded": results, "session_files": list(SESSION.keys())}


@router.post("/connect-mongo")
async def connect_mongo(payload: dict):
    uri = payload.get("uri")
    collection = payload.get("collection")
    db_name = payload.get("db", "nakeddata")
    if not uri or not collection:
        raise HTTPException(400, "uri and collection required")
    try:
        from pymongo import MongoClient
        import certifi
        client = MongoClient(uri, serverSelectionTimeoutMS=5000, tlsCAFile=certifi.where())
        db = client[db_name]
        docs = list(db[collection].find({}, {"_id": 0}).limit(5000))
        if not docs:
            raise HTTPException(400, "Collection is empty or not found")
        df = pd.DataFrame(docs)
        schema = detect_schema(df)
        key = f"mongo::{collection}"
        SESSION[key] = {"df": df, "schema": schema, "sheets": {"default": df}, "filename": key}
        await store_embeddings(key, df, schema)
        return {
            "filename": key,
            "rows": len(df),
            "columns": list(df.columns),
            "schema": schema,
        }
    except Exception as e:
        raise HTTPException(500, str(e))


@router.delete("/upload/{filename:path}")
async def delete_file(filename: str):
    SESSION.pop(filename, None)
    dest = os.path.join(UPLOAD_DIR, filename)
    if os.path.exists(dest):
        os.remove(dest)
    return {"deleted": filename, "session_files": list(SESSION.keys())}


def get_session() -> dict:
    return SESSION