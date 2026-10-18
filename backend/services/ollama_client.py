import os
import httpx
from dotenv import load_dotenv

load_dotenv()

BASE_URL = os.getenv("OLLAMA_BASE_URL", "http://localhost:11434")
MODEL    = os.getenv("OLLAMA_MODEL", "llama3")


async def chat(system: str, user: str, max_tokens: int = 512) -> str:
    payload = {
        "model": MODEL,
        "prompt": f"System: {system}\n\nUser: {user}\n\nAssistant:",
        "stream": False,
        "options": {"num_predict": max_tokens, "temperature": 0.2},
    }
    async with httpx.AsyncClient(timeout=None) as client:
        r = await client.post(f"{BASE_URL}/api/generate", json=payload)
        r.raise_for_status()
        return r.json().get("response", "").strip()