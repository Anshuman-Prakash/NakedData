import re
from typing import Iterable, List, Optional

# Tokens that identify rather than describe a column: "Product ID" and
# "Product Name" both mean "product", and the name is the useful one to group by.
_IDENTIFIER_TOKENS = {"id", "code", "no", "number", "key", "name"}
_ID_LIKE_TOKENS = {"id", "code", "no", "number", "key"}

# When the question names no metric, use the most business-relevant one rather
# than whichever numeric column comes first (which can be a postal code).
_NUMERIC_ROLE_PRIORITY = ("revenue", "profit", "quantity", "cost", "rating", "numeric")

# When a ranking or share needs a grouping column the question did not name,
# fall back to a low-cardinality descriptive column, never a per-row identifier.
_CATEGORY_ROLE_PRIORITY = ("category", "region", "product", "status", "customer", "label")
_MAX_DEFAULT_CATEGORY_VALUES = 50


def _singular(token: str) -> str:
    if len(token) > 4 and token.endswith("ies"):
        return token[:-3] + "y"
    if len(token) > 3 and token.endswith("s") and not token.endswith("ss"):
        return token[:-1]
    return token


def tokenize(text: str) -> List[str]:
    return [_singular(t) for t in re.findall(r"[a-z0-9]+", text.lower())]


def _contains_phrase(haystack: List[str], phrase: List[str]) -> bool:
    n = len(phrase)
    return any(haystack[i:i + n] == phrase for i in range(len(haystack) - n + 1))


def _score(column: str, question_tokens: List[str]) -> float:
    col_tokens = tokenize(column)
    if not col_tokens:
        return 0
    # The whole column name appears: longer names win, so "sub category"
    # beats "category" for a question about sub-categories.
    if _contains_phrase(question_tokens, col_tokens):
        return 100 + len(col_tokens)
    descriptive = [t for t in col_tokens if t not in _IDENTIFIER_TOKENS]
    matched = sum(1 for t in descriptive if t in question_tokens)
    if matched == 0:
        return 0
    has_id_token = any(t in _ID_LIKE_TOKENS for t in col_tokens)
    return matched - (0.5 if has_id_token else 0)


def match_column(columns: Iterable[str], question: str, already_used: Optional[str] = None) -> Optional[str]:
    # Words that picked the metric must not also pick the grouping column:
    # in "average sales", "sales" means "Total Sales", not "Sales Method".
    used = set(tokenize(already_used)) if already_used else set()
    question_tokens = [t for t in tokenize(question) if t not in used]
    best, best_score = None, 0.0
    for col in columns:
        score = _score(col, question_tokens)
        if score > best_score:
            best, best_score = col, score
    return best


def default_numeric(schema: dict) -> Optional[str]:
    numeric = schema["numeric_columns"]
    for role in _NUMERIC_ROLE_PRIORITY:
        for col in numeric:
            if schema["columns"][col]["role"] == role:
                return col
    return None


def default_category(schema: dict) -> Optional[str]:
    for role in _CATEGORY_ROLE_PRIORITY:
        for col in schema["categorical_columns"]:
            info = schema["columns"][col]
            if info["role"] == role and 2 <= info["n_unique"] <= _MAX_DEFAULT_CATEGORY_VALUES:
                return col
    return None
