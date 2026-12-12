from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from routes import ask, upload, schema
from services.ollama_client import active_provider
import os, httpx
from dotenv import load_dotenv

load_dotenv()

app = FastAPI(title="NakedData API", version="1.0.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://localhost:3000"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(upload.router, prefix="/api")
app.include_router(ask.router,    prefix="/api")
app.include_router(schema.router, prefix="/api")


@app.get("/")
async def root():
    return {"status": "NakedData backend running"}


@app.get("/api/health")
async def health():
    if active_provider() == "groq":
        return {"status": "ok", "llm": "groq"}
    ollama_url = os.getenv("OLLAMA_BASE_URL", "http://localhost:11434")
    try:
        async with httpx.AsyncClient(timeout=3) as client:
            r = await client.get(f"{ollama_url}/api/tags")
            ollama_ok = r.status_code == 200
    except Exception:
        ollama_ok = False
    return {"status": "ok", "llm": "ollama", "ollama": ollama_ok}