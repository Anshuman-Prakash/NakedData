# NakedData

Ask plain-English questions about a CSV, Excel file or MongoDB collection, and get answers computed from the data.

**Live app:** [naked-data.vercel.app](https://naked-data.vercel.app/) · Built by [Anshuman Prakash](#author)

Every number in an answer comes from pandas running on the full file. The language model never does arithmetic; it only explains a result that has already been computed, and each answer shows the file, row count and columns it used.

> The live backend runs on a free plan that sleeps after 15 minutes without traffic. The first request after that takes up to a minute, and files uploaded before it slept need to be uploaded again.

---

## What it does

1. **Upload** a CSV or Excel file (or load a MongoDB collection). Each column is classified as a metric, a label, a date or an identifier.
2. **Ask** a question such as "Which region has the highest sales?" or "Show the monthly trend of profit". The app suggests questions built from the file's own columns.
3. **Read** a two-to-three sentence answer, a chart when one helps, and a source line such as `sales_data.csv · 9,800 rows · columns: Sales, Segment`.

The app has three pages: **Ask** (question and answer thread), **Columns** (how every column was read) and **History** (the last 50 questions asked on the deployment).

## How an answer is produced

```
question
  │
  ▼
classify_intent ── general chat ──────────────────────────────────────────► direct_llm_answer
  │
  data question
  ▼
resolve_schema ─► run_pandas_ops ─► retrieve_embeddings ─► synthesize_answer ─► decide_chart
 pick the file     compute the        add summary context     LLM explains the      line, bar
                   numbers            from MongoDB            computed result       or none
```

The graph is built with LangGraph. Each node is a plain Python function in `backend/services/nodes/`.

### Reading the file
- **Header detection.** Exported reports often have a title and blank lines above the table. The loader finds the real header row and drops empty margin rows and columns, for CSV and for every Excel sheet.
- **Column roles** (`schema_detector.py`). Names are matched against patterns (sales, profit, region, date, ...) and checked against the values. A text column named like a metric ("Sales Method" holding "In-store") becomes a label. Postal codes, phone numbers and other codes are identifiers, never metrics. A date column is only a date if at least 80% of its values parse.
- **Dates** (`date_parse.py`). Day-first (`16/06/2017`) and month-first (`06/16/2017`) dates are told apart from the values before parsing. Without this, pandas silently drops every day-first date with a day above 12; on the sample file that was 60% of the rows.

### Matching the question to columns
`column_match.py` maps words in the question to column names. It handles plurals ("categories" matches Category), prefers the longest match ("sub-categories" matches Sub-Category, not Category) and prefers names over IDs ("products" matches Product Name). A word that chose the metric cannot also choose the grouping column, so in "average sales" the word "sales" means Total Sales, not Sales Method. When no metric is named, revenue is used first, then profit, quantity and cost.

### Computing
`run_pandas_ops.py` runs every operation whose keywords appear in the question:

| Operation | Triggered by words like | Chart |
|-----------|-------------------------|-------|
| Top-N / bottom-N ranking | "top 5", "bottom 3", "highest", "lowest", "best", "worst" | Bar |
| Time series (weekly, monthly, quarterly, yearly) | "trend", "monthly", "over time" | Line |
| Percentage share | "share", "percentage", "contribution", "breakdown" | Bar of percentages |
| Average, overall or per named column | "average", "mean" | Bar if grouped |
| Total | "total", "sum" | None |
| Count, overall or per named column | "how many", "count" | Bar if grouped |
| Correlation between numeric columns | "correlation" | None |
| Outliers (IQR method) | "outlier", "anomaly", "spike", "unusual" | None |
| Latest month vs previous month | "growth", "change", "increase", "decrease" | None |

Averages and counts are only split by a column the question names: "What is the average sales?" returns one number, while "average sales by region" returns one per region. If nothing matches, the node falls back to summary statistics for the main metric.

### Explaining
`synthesize_answer.py` sends the computed results to the LLM with instructions to use only those numbers, bold the most important one and keep to two or three sentences. Long results are trimmed to their top 25 rows for the prompt (charts still get every row), which keeps requests inside the Groq free tier's 8,000 tokens per minute. The source line is built in code from the computation, not written by the model, so the row count and columns are always exact.

### Context from embeddings
At upload, the file is summarised into a few dozen text chunks (per-column statistics and top values). They are embedded locally with `all-MiniLM-L6-v2` through fastembed (ONNX Runtime, no PyTorch) and stored in MongoDB. For each question the closest five chunks are found by cosine similarity and given to the LLM as background.

---

## Stack

| Part | Technology |
|------|------------|
| Frontend | React 18, Vite, Tailwind CSS, Recharts |
| Backend | FastAPI, pandas, LangGraph |
| LLM | Groq (`openai/gpt-oss-20b`) when `GROQ_API_KEY` is set, otherwise a local Ollama model |
| Embeddings | fastembed, `sentence-transformers/all-MiniLM-L6-v2` |
| Database | MongoDB (embeddings and question history) |
| Hosting | Vercel (frontend), Render (backend), MongoDB Atlas |

---

## Run it locally

You need Python 3.12, Node.js 18 or later, a MongoDB connection string (a free Atlas cluster works), and either a free [Groq API key](https://console.groq.com/keys) or [Ollama](https://ollama.com/) running locally.

**1. Backend**

```bash
cd backend
pip install -r requirements.txt
cp .env.example .env    # then fill in MONGO_URI and GROQ_API_KEY
uvicorn main:app --reload --port 8000
```

Without `GROQ_API_KEY`, answers come from Ollama at `OLLAMA_BASE_URL` (run `ollama pull llama3` first).

**2. Frontend**

```bash
cd frontend
npm install
npm run dev
```

Open `http://localhost:5173`. The dev server forwards `/api` to `http://localhost:8000`.

### Environment variables (`backend/.env`)

| Variable | Default | Purpose |
|----------|---------|---------|
| `MONGO_URI` | `mongodb://localhost:27017` | MongoDB connection string |
| `MONGO_DB_NAME` | `nakeddata` | Database for embeddings and history |
| `GROQ_API_KEY` | empty | Use Groq for answers when set |
| `GROQ_MODEL` | `openai/gpt-oss-20b` | Groq model |
| `GROQ_REASONING_EFFORT` | `low` | Keeps the reasoning model's hidden thinking short; set empty for non-reasoning models |
| `OLLAMA_BASE_URL` | `http://localhost:11434` | Used when no Groq key is set |
| `OLLAMA_MODEL` | `llama3` | Ollama model |
| `EMBEDDING_MODEL` | `sentence-transformers/all-MiniLM-L6-v2` | fastembed model name |
| `MAX_UPLOAD_BYTES` | `20971520` | Upload size limit (20 MB) |

Two sample files are included in `backend/data/`: `sales_data.csv` (9,800 orders, day-first dates) and `Adidas US Sales Datasets.csv` (9,648 rows with a title block above the table).

---

## Deployment

| Part | Host | Configuration |
|------|------|---------------|
| Frontend | Vercel, root directory `frontend` | `frontend/vercel.json` forwards `/api/*` to the backend and serves `index.html` for every other path |
| Backend | Render free web service (512 MB RAM) | `render.yaml` blueprint; set `GROQ_API_KEY` and `MONGO_URI` in the Render dashboard |
| Database | MongoDB Atlas free M0 cluster | Network Access must allow `0.0.0.0/0`, since Render has no fixed IP |
| LLM | Groq free tier | `GROQ_API_KEY` |

Two choices keep the backend inside Render's 512 MB: fastembed instead of sentence-transformers (no PyTorch), and embedding in batches of 4 instead of 256, which cut the embedding step from about 300 MB to about 120 MB.

---

## API

| Method | Endpoint | Description |
|--------|----------|-------------|
| `POST` | `/api/upload` | Upload one or more CSV / XLSX / XLS files |
| `POST` | `/api/connect-mongo` | Load up to 5,000 documents from a MongoDB collection |
| `DELETE` | `/api/upload/{filename}` | Remove a loaded file |
| `POST` | `/api/ask` | Ask a question; returns `answer`, `chart` and `source` |
| `GET` | `/api/schema` | Loaded files with their detected column roles |
| `GET` | `/api/history` | The last 50 questions and answers |
| `GET` | `/api/health` | Reports which LLM provider is in use |

---

## Project structure

```
render.yaml                    Render blueprint for the backend

backend/
├── main.py                    FastAPI app and routers
├── routes/
│   ├── upload.py              Upload, header detection, MongoDB import
│   ├── ask.py                 Runs the graph and saves the answer to history
│   └── schema.py              /schema and /history
├── services/
│   ├── graph.py               LangGraph wiring
│   ├── nodes/                 One file per graph step
│   ├── schema_detector.py     Column roles
│   ├── column_match.py        Question words to column names
│   ├── date_parse.py          Day-first / month-first detection
│   ├── embedding_store.py     fastembed + MongoDB, cosine similarity
│   ├── query_history.py       History collection
│   └── ollama_client.py       LLM client: Groq or Ollama
└── data/                      Sample datasets

frontend/src/
├── App.jsx                    Layout and routing; restores loaded files after a refresh
├── pages/                     Upload, Ask, Columns, History
├── components/                Sidebar, question box, answer renderer, charts, page states
├── lib/                       Number and date formatting, suggested questions, error messages
└── api/client.js              Backend calls
```

`backend/services/analysis.py`, `query_parser.py`, `gemini_service.py` and `backend/test_api.py` are from an earlier version and are not used.

---

## Design decisions

**Why the LLM never calculates.** Language models are unreliable at arithmetic over thousands of rows. pandas computes every figure; the model only turns a small, already-computed result into a sentence. The source line is generated in code for the same reason.

**Why a graph instead of one prompt.** Sending the whole dataset and the question in one prompt gives long, unfocused answers and does not fit in a free-tier token budget. Separate steps keep each one simple: choosing the file, choosing columns, computing, explaining.

**Why Groq for the live app and Ollama locally.** Free hosting cannot run a local model at a usable speed, so the deployed backend calls Groq's hosted open-weight model. Locally, the same code falls back to Ollama, so the project runs with no API key at all.

**Why MongoDB for embeddings.** MongoDB is already needed for history, and the free Atlas tier is enough. A file produces only a few dozen chunks, so cosine similarity in numpy is fast and needs no vector index.

**Why bars instead of pies.** Percentage shares are shown as sorted horizontal bars: lengths are easier to compare than angles, and long category names stay readable.

---

## Author

**Anshuman Prakash**

Built for the NatWest Group Hackathon, *Talk to Data: Seamless Self-Service Intelligence*.
