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
| **Trust** | Every answer includes a source footer: filename · row count · column used · computation applied. Every question and answer is logged to MongoDB and can be reviewed on the History page |
| **Speed** | pandas does all the arithmetic, so the LLM only has to write a short explanation. Ollama (llama3) runs locally — no network round-trips to a cloud LLM |

---

## What's In It

- **Ollama-powered local LLM.** No API key required — runs entirely on your machine with Ollama.

- **LangGraph-based intelligent pipeline.** Each query flows through structured nodes: intent classification, schema resolution, pandas computation, embedding retrieval, answer synthesis, and optional chart generation.

- **Flexible multi-dataset support.** Upload one or multiple datasets at startup. Automatically detects column roles for each dataset — no hardcoding required.

- **MongoDB-backed embeddings & memory.** Stores dataset embeddings in MongoDB (Atlas free tier or a local instance) and ranks them against each question by cosine similarity. Every question and answer is logged for the History page.

- **Smart visualization engine.** Charts are generated only when they add value. Simple queries return clean textual responses without unnecessary visuals.

## Feature Breakdown

### Upload Splash Screen
When no dataset is loaded the app renders a full-screen drop zone before the chat interface appears. Users can:
- Drag-and-drop one or multiple CSV / XLSX / XLS files
- Paste a MongoDB connection URI (the backend connects, samples the collection, and treats it like any uploaded file)
- Switch datasets mid-session from the sidebar without losing chat history

### Generic Schema Detection (Zero Hardcoding)
`schema_detector.py` inspects column names and dtypes using regex pattern banks for roles like `revenue`, `date`, `region`, `category`, `product`, `quantity`, and `cost`. The detected schema is kept in memory alongside the uploaded file, so later questions about the same file skip re-detection. Works identically for an Adidas sales file, a hospital admissions CSV, or a MongoDB collection of IoT sensor readings.

### MongoDB Embedding Store
When a file is uploaded:
1. The dataset is chunked into summary-level documents (per-column statistics, unique value lists, top-N breakdowns).
2. Each chunk is embedded locally with `all-MiniLM-L6-v2` via fastembed (ONNX Runtime, no PyTorch).
3. Embeddings and metadata are written to a MongoDB collection (`nakeddata_embeddings`).
4. Every question and its answer is stored in a second collection (`nakeddata_query_history`), which backs the History page.

At query time, the `retrieve_embeddings` node loads that file's chunks from MongoDB, ranks them by cosine similarity to the question (numpy), and passes the top five to the LLM.

### LangGraph Agentic Pipeline
The backend replaces the single `analyze → generate` call with a directed graph:

```
classify_intent
      │
      ├─── is_data_query ──► resolve_schema ──► run_pandas_ops ──► retrieve_embeddings ──► synthesize_answer ──► decide_chart
      │
      └─── is_general ──────────────────────────────────────────────────────────────────► direct_llm_answer
```

Each node is a plain Python function. LangGraph handles state threading, so any node can read what any earlier node produced. The `run_pandas_ops` node can run several operations for one question (for example a ranking and a percentage share) — it is not limited to a single aggregation.

### Ollama LLM Integration
The `synthesize_answer` and `direct_llm_answer` nodes call Ollama via its REST API (`http://localhost:11434`). Model is configurable via `.env`. Default is `llama3`.

When `GROQ_API_KEY` is set, the same nodes call Groq's hosted open models instead (default `openai/gpt-oss-20b`); this is what the deployed version uses, since free hosting tiers cannot run Ollama. Groq's free tier allows 8,000 tokens per minute, so long computation results are trimmed to their top 25 rows before they reach the model (charts still use the full result).

The system prompt instructs the model to:
- Answer using only the pandas computation results and retrieved embedding context
- Bold the single most important number
- Keep the answer to two or three sentences for data queries
- Cite the source column and file at the end of every data answer

### Pandas Computation Engine
`services/nodes/run_pandas_ops.py` matches keywords in the question to these operations:

| Operation | Triggered by words like |
|-----------|-------------------------|
| Top-N / bottom-N ranking | "top 5", "bottom 3", "best", "worst", "highest", "lowest", "rank" |
| Time series (weekly, monthly, quarterly, yearly) | "trend", "monthly", "over time" |
| Percentage share | "percentage", "share", "contribution", "breakdown" |
| Average (overall or per category) | "average", "mean", "avg" |
| Total | "total", "sum" |
| Count (overall or per category) | "how many", "count" |
| Correlation between numeric columns | "correlation" |
| Outliers (IQR method) | "outlier", "anomaly", "spike", "unusual" |
| Latest month vs previous month | "growth", "change", "increase", "decrease", "MoM" |

If no keyword matches, it falls back to summary statistics (`describe()`) for the relevant numeric column. A question can match several rows, and every operation that matches is run.

### Conditional Chart Rendering
The `decide_chart` node evaluates whether the answer warrants a visual:
- **Line chart** for a time series
- **Bar chart** for a ranking, or an average or count per category
- **Pie chart** for a percentage share
- **No chart** for a single number (total, overall average, count), a month-over-month change, a correlation, an outlier list, or a general question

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
│   ├── test_api.py              # Manual script to check the Gemini API (not used by the app)
│   ├── data/
│   │   ├── sales_data.csv       # Sample datasets
│   │   ├── Adidas US Sales Datasets.csv
│   │   └── uploads/             # Uploaded files land here (git-ignored)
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
│   │   ├── column_match.py      # Maps words in a question to column names
│   │   ├── embedding_store.py   # MongoDB vector upsert + similarity search
│   │   ├── query_history.py     # MongoDB query history read/write
│   │   ├── ollama_client.py     # Ollama REST wrapper
│   │   ├── analysis.py          # Earlier pipeline, not used by the graph
│   │   ├── query_parser.py      # Earlier pipeline, not used by the graph
│   │   └── gemini_service.py    # Earlier Gemini integration, not used by the graph
│   └── utils/
│       └── helpers.py           # Number formatting, delta calculation
│
└── frontend/
    ├── index.html
    ├── package.json             # React 18, Recharts, Lucide, Tailwind
    ├── tailwind.config.js       # Colour and font tokens
    ├── vite.config.js
    └── src/
        ├── App.jsx              # Layout, routing, restores loaded files after a refresh
        ├── index.css            # Design tokens applied: base styles, buttons, inputs
        ├── pages/
        │   ├── UploadSplash.jsx # Upload or MongoDB connect, shown when nothing is loaded
        │   ├── ChatPage.jsx     # Question and answer thread with suggested questions
        │   ├── DatasetPage.jsx  # How each column was read (metric, label, date)
        │   └── HistoryPage.jsx  # Past questions, expandable rows
        ├── components/
        │   ├── Sidebar.jsx      # Navigation and dataset list (add / remove files)
        │   ├── InputBar.jsx     # Auto-growing question box
        │   ├── AnswerText.jsx   # Renders the LLM's light markdown without raw HTML
        │   ├── ConnectingScreen.jsx
        │   ├── PageState.jsx    # Shared loading, error and empty states
        │   └── charts/
        │       ├── ChartView.jsx
        │       ├── BarViz.jsx   # Horizontal bars, also used for percentage shares
        │       └── LineViz.jsx
        ├── lib/
        │   ├── format.js        # Number and period formatting
        │   ├── suggestions.js   # Example questions built from the file's columns
        │   ├── errors.js        # API errors to one readable sentence
        │   └── chartTheme.js
        └── api/
            └── client.js        # Axios wrappers for the backend endpoints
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

# Embedding model (runs locally via fastembed / ONNX Runtime)
EMBEDDING_MODEL=sentence-transformers/all-MiniLM-L6-v2

# Groq (optional). When set, answers come from Groq instead of Ollama.
GROQ_API_KEY=
GROQ_MODEL=openai/gpt-oss-20b
GROQ_REASONING_EFFORT=low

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

- *"What are the top 5 products by total sales?"* — ranking + total, with a bar chart
- *"Show me the monthly trend for units sold"* — monthly time series, with a line chart
- *"What is the percentage share of revenue by region?"* — share computation, with a pie chart
- *"What is the average operating profit?"* — single number, text only (no chart needed)
- *"Are there any unusual spikes in sales?"* — IQR outlier check plus embedding context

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
fastembed==0.9.1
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
MongoDB is already needed for query history, and the Atlas free tier is enough for this project. Keeping embeddings and history in one database simplifies the stack. Each uploaded file produces only a few dozen summary chunks, so ranking them with cosine similarity in Python is fast enough and needs no vector index. Atlas Vector Search would be the next step for much larger datasets.

**Why conditional charts?**
Rendering a bar chart for a question like "what is the average order value?" adds no information. The `decide_chart` node applies a simple rule: a chart is produced only when the computation returned a list (a ranking, a time series, a per-category breakdown or a share). Otherwise the answer is text only. This makes the UI feel like an analyst rather than a dashboard.

---

## Hackathon Use Case Coverage

| Use Case | NakedData Behaviour |
|----------|---------------------|
| **Understand what changed** | `run_pandas_ops` compares the latest month with the previous one; `retrieve_embeddings` adds dataset context; Ollama explains the change |
| **Compare** | Grouped averages, totals, counts and rankings across a category column; schema detection decides which columns are metrics and which are categories |
| **Breakdown / Decomposition** | Percentage share of a total by category, shown as a pie chart with an Ollama-written explanation |
| **Summarise** | `retrieve_embeddings` pulls the summary chunks stored at upload time; Ollama writes a short summary |

---

## Deployment

| Part | Host | Config |
|------|------|--------|
| Frontend | Vercel (root directory `frontend`) | `frontend/vercel.json` forwards `/api/*` to the backend and serves `index.html` for all other routes |
| Backend | Render free web service (512 MB RAM) | `render.yaml` blueprint; set `GROQ_API_KEY` and `MONGO_URI` in the Render dashboard |
| Database | MongoDB Atlas free M0 cluster | Network Access must allow `0.0.0.0/0` |
| LLM | Groq free tier | `GROQ_API_KEY` |

The free Render service sleeps after 15 minutes without traffic; the first request after that takes about a minute, and uploaded datasets (held in memory) must be uploaded again.

## Deployed Link

**https://talk-to-data-8vhl.vercel.app/**

---

## Author

**Anshuman Prakash**

Designed, built, and shipped solo for the NatWest Group Hackathon — *Talk to Data: Seamless Self-Service Intelligence*.

Feedback, issues, and pull requests are welcome.
