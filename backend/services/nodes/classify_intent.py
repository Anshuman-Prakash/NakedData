from langchain_core.runnables import RunnableConfig
import re

DATA_KEYWORDS = re.compile(
    r"\b(top|bottom|trend|average|mean|sum|total|count|compare|breakdown|highest|lowest|"
    r"best|worst|growth|decline|increase|decrease|percentage|share|rank|correlation|"
    r"monthly|weekly|yearly|quarterly|spike|drop|outlier|anomaly|unusual|distribution|chart|show me|"
    r"which|what is the|how many|how much)\b",
    re.IGNORECASE,
)


async def classify_intent(state: dict, config: RunnableConfig = None) -> dict:
    question = state["question"]
    is_data = bool(DATA_KEYWORDS.search(question))
    state["intent"] = "data_query" if is_data else "general"
    return state