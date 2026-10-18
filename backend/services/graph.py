from langgraph.graph import StateGraph, END
from services.nodes.classify_intent  import classify_intent
from services.nodes.resolve_schema   import resolve_schema
from services.nodes.run_pandas_ops   import run_pandas_ops
from services.nodes.retrieve_embeddings import retrieve_embeddings
from services.nodes.synthesize_answer   import synthesize_answer
from services.nodes.decide_chart     import decide_chart
from services.nodes.direct_llm_answer   import direct_llm_answer
from typing import TypedDict, Any


class GraphState(TypedDict, total=False):
    question: str
    datasets: dict
    intent: str
    active_datasets: dict
    active_fname: str
    pandas_results: list
    embedding_context: str
    answer: str
    source: str
    chart: Any


def _route(state: GraphState) -> str:
    return "data" if state.get("intent") == "data_query" else "general"


async def run_graph(question: str, datasets: dict) -> dict:
    graph = StateGraph(GraphState)

    graph.add_node("classify_intent",      classify_intent)
    graph.add_node("resolve_schema",       resolve_schema)
    graph.add_node("run_pandas_ops",       run_pandas_ops)
    graph.add_node("retrieve_embeddings",  retrieve_embeddings)
    graph.add_node("synthesize_answer",    synthesize_answer)
    graph.add_node("decide_chart",         decide_chart)
    graph.add_node("direct_llm_answer",    direct_llm_answer)

    graph.set_entry_point("classify_intent")

    graph.add_conditional_edges(
        "classify_intent",
        _route,
        {"data": "resolve_schema", "general": "direct_llm_answer"},
    )

    graph.add_edge("resolve_schema",      "run_pandas_ops")
    graph.add_edge("run_pandas_ops",      "retrieve_embeddings")
    graph.add_edge("retrieve_embeddings", "synthesize_answer")
    graph.add_edge("synthesize_answer",   "decide_chart")
    graph.add_edge("decide_chart",        END)
    graph.add_edge("direct_llm_answer",   END)

    compiled = graph.compile()

    initial_state: GraphState = {"question": question, "datasets": datasets}
    final = await compiled.ainvoke(initial_state)

    return {
        "answer":  final.get("answer", ""),
        "source":  final.get("source", ""),
        "chart":   final.get("chart"),
        "ops":     [r.get("op") for r in final.get("pandas_results", [])],
    }