import os
import httpx
from dotenv import load_dotenv

load_dotenv()

BASE_URL = os.getenv("OLLAMA_BASE_URL", "http://localhost:11434")
MODEL    = os.getenv("OLLAMA_MODEL", "llama3")

# When a Groq key is set, use Groq's hosted open models instead of a local
# Ollama server, because free hosting tiers cannot run Ollama at usable speed.
GROQ_API_KEY = os.getenv("GROQ_API_KEY", "").strip()
GROQ_MODEL   = os.getenv("GROQ_MODEL", "openai/gpt-oss-20b")
GROQ_URL     = "https://api.groq.com/openai/v1/chat/completions"
# gpt-oss is a reasoning model and its hidden reasoning counts against
# max_tokens; "low" keeps nearly the whole budget for the visible answer.
# Set it empty when using a model that does not accept this parameter.
GROQ_REASONING_EFFORT = os.getenv("GROQ_REASONING_EFFORT", "low").strip()


def active_provider() -> str:
    return "groq" if GROQ_API_KEY else "ollama"


async def _chat_groq(system: str, user: str, max_tokens: int) -> str:
    payload = {
        "model": GROQ_MODEL,
        "messages": [
            {"role": "system", "content": system},
            {"role": "user", "content": user},
        ],
        "max_tokens": max_tokens,
        "temperature": 0.2,
    }
    if GROQ_REASONING_EFFORT:
        payload["reasoning_effort"] = GROQ_REASONING_EFFORT
    headers = {"Authorization": f"Bearer {GROQ_API_KEY}"}
    async with httpx.AsyncClient(timeout=60) as client:
        r = await client.post(GROQ_URL, json=payload, headers=headers)
        if r.status_code != 200:
            raise RuntimeError(f"Groq request failed ({r.status_code}): {r.text[:300]}")
        return r.json()["choices"][0]["message"]["content"].strip()


async def _chat_ollama(system: str, user: str, max_tokens: int) -> str:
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


async def chat(system: str, user: str, max_tokens: int = 512) -> str:
    if GROQ_API_KEY:
        return await _chat_groq(system, user, max_tokens)
    return await _chat_ollama(system, user, max_tokens)
