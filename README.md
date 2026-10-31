<div align="center">

# NakedData

## Drop a Dataset. Ask a Question. Get the Truth.

Upload any CSV, Excel, or connect MongoDB — get grounded, citation-backed insights powered by a local LangGraph + Ollama pipeline. No cloud keys. No lock-in. No hallucinations.

[![Python](https://img.shields.io/badge/Python-3.10+-3776AB?style=for-the-badge&logo=python&logoColor=white)](#tech-stack)
[![FastAPI](https://img.shields.io/badge/FastAPI-Backend-009688?style=for-the-badge&logo=fastapi&logoColor=white)](#tech-stack)
[![React](https://img.shields.io/badge/React-18-61DAFB?style=for-the-badge&logo=react&logoColor=111827)](#tech-stack)
[![LangGraph](https://img.shields.io/badge/LangGraph-Agentic%20Pipeline-FF6B35?style=for-the-badge)](#pipeline-architecture)
[![Ollama](https://img.shields.io/badge/Ollama-Local%20LLM-111827?style=for-the-badge)](#tech-stack)
[![MongoDB](https://img.shields.io/badge/MongoDB-Embeddings%20%26%20Memory-47A248?style=for-the-badge&logo=mongodb&logoColor=white)](#tech-stack)

**Built by [Anshuman Prakash](#author)** · [Live Demo](https://talk-to-data-8vhl.vercel.app/)

</div>

---

## What This Does, in One Paragraph

NakedData accepts any structured dataset — CSV, Excel (single or multi-sheet), or a MongoDB collection URI — and lets non-technical users interrogate it in plain English. Under the hood a **LangGraph agentic pipeline** routes each question through schema detection, pandas computation, semantic retrieval from MongoDB embeddings, and a local **Ollama LLM** that writes a grounded, jargon-free answer. Charts appear only when a visual genuinely adds meaning. Every response cites the row count, column, and file it drew from, so the user always knows *why* the answer is what it is. Your data, stripped of noise — nothing hidden, nothing invented.

---

## Core Pillars (Mapped to the Challenge Brief)

| Pillar | How NakedData delivers it |
|--------|---------------------------|
| **Clarity** | Ollama is prompted to write for a non-expert audience — no jargon, no raw numbers without context, bold highlights on the single most important figure |
| **Trust** | Every answer includes a source footer: filename · row count · column used · computation applied. MongoDB stores past Q&A pairs so recurring questions get consistent, reproducible answers |
| **Speed** | Schema detection and embedding lookup run in parallel inside the LangGraph graph. Ollama (llama3) runs locally — no network round-trips to a cloud LLM |

---

## What's In It

- **Ollama-powered local LLM.** No API key required — runs entirely on your machine with Ollama.

- **LangGraph-based intelligent pipeline.** Each query flows through structured nodes: intent classification, schema resolution, pandas computation, embedding retrieval, answer synthesis, and optional chart generation.

- **Flexible multi-dataset support.** Upload one or multiple datasets at startup. Automatically detects column roles for each dataset — no hardcoding required.

- **MongoDB-backed embeddings & memory.** Stores dataset embeddings using MongoDB Atlas Vector Search (or local MongoDB). Previously asked queries are cached for faster and more consistent follow-ups.

- **Smart visualization engine.** Charts are generated only when they add value. Simple queries return clean textual responses without unnecessary visuals.

## Feature Breakdown

### Upload Splash Screen
When no dataset is loaded the app renders a full-screen drop zone before the chat interface appears. Users can:
- Drag-and-drop one or multiple CSV / XLSX / XLS files
- Paste a MongoDB connection URI (the backend connects, samples the collection, and treats it like any uploaded file)
- Switch datasets mid-session from the sidebar without losing chat history

### Generic Schema Detection (Zero Hardcoding)
`schema_detector.py` inspects column names and dtypes using regex pattern banks for roles like `revenue`, `date`, `region`, `category`, `product`, `quantity`, and `cost`. The detected schema is stored per-session in MongoDB so subsequent questions about the same file skip re-detection. Works identically for an Adidas sales file, a hospital admissions CSV, or a MongoDB collection of IoT sensor readings.

### MongoDB Embedding Store
When a file is uploaded:
1. The dataset is chunked into summary-level documents (per-column statistics, unique value lists, top-N breakdowns).
2. Each chunk is embedded via a sentence-transformer model running locally.
3. Embeddings and metadata are written to a MongoDB collection (`nakeddata_embeddings`).
4. Past user queries and their verified answers are stored in a second collection (`nakeddata_query_history`).

At query time, the LangGraph retrieval node performs a vector similarity search to pull the most relevant context chunks before the LLM sees anything.

### LangGraph Agentic Pipeline
The backend replaces the single `analyze → generate` call with a directed graph:

```
classify_intent
      │
      ├─── is_data_query ──► resolve_schema ──► run_pandas_ops ──► retrieve_embeddings ──► synthesize_answer ──► decide_chart
      │
      └─── is_general ──────────────────────────────────────────────────────────────────► direct_llm_answer
```

Each node is a pure Python function. LangGraph handles state threading, so any node can read what any earlier node produced. The `run_pandas_ops` node can chain multiple operations (groupby, rolling average, percentage share, rank, correlation) based on what the question requires — it is not limited to a single aggregation strategy.

### Ollama LLM Integration
The `synthesize_answer` and `direct_llm_answer` nodes call Ollama via its REST API (`http://localhost:11434`). Model is configurable via `.env`. Default is `llama3`. The system prompt instructs the model to:
- Answer using only the pandas computation results and retrieved embedding context
- Bold the single most important number
- Keep the answer to two or three sentences for data queries
- Cite the source column and file at the end of every data answer

### Pandas Computation Engine
`analysis.py` exposes a library of named operations the LangGraph node can compose:
- Grouped aggregations (sum, mean, count, median)
- Time-series resampling (monthly, quarterly, yearly)
- Percentage share / contribution analysis
- Top-N / Bottom-N ranking
- Period-over-period delta (WoW, MoM, YoY)
- Correlation between numeric columns
- Outlier detection (IQR-based)
- Decomposition (breakdown of a total into its constituent parts)

The intent parser maps natural language phrases to one or more of these operations. Complex questions ("Why did sales drop last month and which category was most affected?") trigger multiple chained operations.

### Conditional Chart Rendering
The `decide_chart` node evaluates whether the answer warrants a visual:
- **Render a chart** when: the answer involves a ranked list, a time trend, or a share/breakdown
- **Skip the chart** when: the answer is a single scalar, a comparison of two numbers, or a general explanation

Chart type (bar, line, pie) is also decided by this node, not hardcoded by the intent parser.

---

## Pipeline Architecture

```mermaid
flowchart TD
    U[User] --> FE[React Frontend\nVite + Tailwind]
    FE -->|POST /api/ask| API[FastAPI]
    FE -->|POST /api/upload| API
    FE -->|POST /api/connect-mongo| API

    API --> LG[LangGraph Runtime]

    LG --> CI[classify_intent node]
    CI -->|data query| RS[resolve_schema node]
    CI -->|general chat| DL[direct_llm_answer node]

    RS --> RP[run_pandas_ops node]
    RP --> RE[retrieve_embeddings node]
    RE --> SA[synthesize_answer node\nOllama REST]
    SA --> DC[decide_chart node]

    DL --> OUT[Response]
    DC --> OUT

    RE <-->|vector search| MDB[(MongoDB\nEmbeddings + Query History)]
    RP --> DF[(In-memory DataFrame\nper session)]
    API --> FS[(File Storage\ndata/uploads/)]
```

---

## API Reference

### Data Ingestion
| Method | Endpoint | Description |
|--------|----------|-------------|
| `POST` | `/api/upload` | Upload one or more CSV / XLSX / XLS files |
| `POST` | `/api/connect-mongo` | Connect via URI and sample a collection |
| `DELETE` | `/api/upload/{filename}` | Remove an uploaded file |

### Query
| Method | Endpoint | Description |
|--------|----------|-------------|
| `POST` | `/api/ask` | Submit a natural-language question |
| `GET` | `/api/schema` | Retrieve detected schema for the active dataset |
| `GET` | `/api/history` | Retrieve past queries from MongoDB |

### Health
| Method | Endpoint | Description |
|--------|----------|-------------|
| `GET` | `/` | Root ping |
| `GET` | `/api/health` | Health check (confirms Ollama reachability) |

---

## Project Structure

```
nakeddata/
├── backend/
│   ├── main.py                  # FastAPI app, CORS, router registration
│   ├── requirements.txt
│   ├── .env.example
│   ├── data/
│   │   └── uploads/             # Uploaded files land here
│   ├── routes/
│   │   ├── ask.py               # POST /api/ask — triggers LangGraph
│   │   ├── upload.py            # POST /api/upload, /api/connect-mongo
│   │   └── schema.py            # GET /api/schema, /api/history
│   ├── services/
│   │   ├── graph.py             # LangGraph graph definition and node wiring
│   │   ├── nodes/
│   │   │   ├── classify_intent.py
│   │   │   ├── resolve_schema.py
│   │   │   ├── run_pandas_ops.py
│   │   │   ├── retrieve_embeddings.py
│   │   │   ├── synthesize_answer.py
│   │   │   ├── decide_chart.py
│   │   │   └── direct_llm_answer.py
│   │   ├── schema_detector.py   # Generic column role detection
│   │   ├── embedding_store.py   # MongoDB vector upsert + similarity search
│   │   ├── query_history.py     # MongoDB query cache read/write
│   │   └── ollama_client.py     # Ollama REST wrapper
│   └── utils/
│       └── helpers.py           # Number formatting, delta calculation
│
└── frontend/
    ├── index.html
    ├── package.json             # React 18, Recharts, Lucide, Tailwind
    ├── vite.config.js
    └── src/
        ├── App.jsx              # Root layout, routing, session state
        ├── pages/
        │   ├── UploadSplash.jsx # First-load dataset picker
        │   ├── ChatPage.jsx     # Conversation view
        │   ├── DatasetPage.jsx  # Schema inspector
        │   └── HistoryPage.jsx  # Past query browser
        ├── components/
        │   ├── InputBar.jsx
        │   ├── Sidebar.jsx
        │   └── charts/
        │       ├── BarViz.jsx
        │       ├── LineViz.jsx
        │       └── PieViz.jsx
        └── api/
            └── client.js        # fetch wrappers for all backend endpoints
```

---

## Quick Start

### Prerequisites

- Python 3.10 or later
- [Ollama](https://ollama.com/) installed and running locally
- MongoDB (MongoDB Atlas free tier)

### 1 — Pull an Ollama model

```bash
ollama pull llama3
```

### 2 — Install backend dependencies

```bash
cd backend
pip install -r requirements.txt
```

### 3 — Configure environment

Copy `.env.example` to `.env` and fill in your values:

```env
# MongoDB
MONGO_URI=mongodb://localhost:27017
MONGO_DB_NAME=nakeddata

# Ollama
OLLAMA_BASE_URL=http://localhost:11434
OLLAMA_MODEL=llama3

# Embedding model (runs locally via sentence-transformers)
EMBEDDING_MODEL=all-MiniLM-L6-v2

# File upload limits
MAX_UPLOAD_BYTES=20971520
```

### 4 — Start the backend

```bash
cd backend
uvicorn main:app --reload --port 8000
```

### 5 — Start the frontend

```bash
cd frontend
npm install
npm run dev
```

Frontend is available at `http://localhost:5173`.

---

## Supported Data Sources

| Source | Format / Detail |
|--------|-----------------|
| CSV | Any delimiter, auto-detected encoding |
| Excel | `.xlsx` and `.xls`, all sheets loaded as separate queryable tables |
| MongoDB | Paste a connection URI + collection name; the backend samples and embeds the collection |

Multiple files can be uploaded in a single session. The schema inspector shows all loaded datasets and their detected column roles.

---

## Example Questions That Showcase the Pipeline

- *"Which product category drove the biggest revenue decline last quarter?"* — triggers decomposition + period delta + Ollama narrative
- *"Show me the monthly trend for units sold in the North region"* — triggers time-series aggregation + line chart
- *"What percentage of total orders came from repeat customers?"* — triggers share computation, returns text only (no chart needed)
- *"Compare Region A and Region B across all numeric columns"* — triggers parallel grouped aggregations + bar chart
- *"Why did customer complaints spike in March?"* — triggers anomaly detection + embedding retrieval for context

---

## Requirements File (Backend)

```
fastapi==0.111.1
uvicorn[standard]==0.30.1
python-multipart==0.0.9
pandas==2.2.3
numpy==1.26.4
openpyxl==3.1.5
python-dotenv==1.0.1
httpx==0.27.0
pymongo==4.7.3
motor==3.4.0
langgraph==0.1.5
langchain-core==0.2.5
sentence-transformers==3.0.1
scikit-learn==1.5.0
```

---

## Design Decisions

**Why "NakedData"?**
The name is the promise: data with nothing hiding it. No black-box summaries, no numbers the model made up, no insight you can't trace back to a row and a column. Every answer shows exactly what it is made of.

**Why Ollama instead of a cloud LLM?**
The challenge brief asks for free-tier AI. Ollama runs open-weight models (Llama 3, Mistral, Gemma) fully locally, with no rate limits, no API keys, and no data leaving the machine — important when datasets may contain sensitive business figures.

**Why LangGraph instead of a single prompt?**
A single prompt that receives both the full dataset context and the user question tends to produce verbose, unfocused answers. Breaking the pipeline into nodes means each step does one thing well: schema resolution does not guess about intent, pandas computation does not hallucinate numbers, and the LLM only synthesises — it never does arithmetic.

**Why MongoDB for embeddings?**
MongoDB Atlas Vector Search (and its local equivalent via `$vectorSearch`) is accessible on the free tier and integrates naturally with the document store already needed for query history. Keeping embeddings and history in the same database simplifies the stack.

**Why conditional charts?**
Rendering a bar chart for a question like "what is the average order value?" adds no information. The `decide_chart` node applies a simple rule: if the answer contains a ranked or time-ordered list of three or more items, a chart is produced. Otherwise the answer is text only. This makes the UI feel like an analyst rather than a dashboard.

---

## Hackathon Use Case Coverage

| Use Case | NakedData Behaviour |
|----------|---------------------|
| **Understand what changed** | `run_pandas_ops` computes period-over-period deltas; `retrieve_embeddings` pulls prior period context; Ollama names the top contributing dimension |
| **Compare** | Parallel grouped aggregations across dimensions; consistent metric definitions enforced by schema detection; ambiguous time references resolved by date column parsing |
| **Breakdown / Decomposition** | Contribution analysis node decomposes a total into its parts, sorted by share; returns both a table and an Ollama-written narrative |
| **Summarise** | `retrieve_embeddings` pulls the full-context summary chunk stored at upload time; Ollama writes a concise leadership-ready update |

---

## Deployed Link

**https://talk-to-data-8vhl.vercel.app/**

---

## Author

**Anshuman Prakash**

Designed, built, and shipped solo for the NatWest Group Hackathon — *Talk to Data: Seamless Self-Service Intelligence*.

Feedback, issues, and pull requests are welcome.
