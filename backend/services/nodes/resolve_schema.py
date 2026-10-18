async def resolve_schema(state: dict, config=None) -> dict:
    """Pick the most relevant dataset(s) for the question."""
    datasets = state["datasets"]
    question = state["question"].lower()

    scored = []
    for fname, info in datasets.items():
        score = 0
        schema = info["schema"]
        # Score by column name overlap with question words
        for col in info["df"].columns:
            if col.lower() in question:
                score += 3
            for word in question.split():
                if len(word) > 3 and word in col.lower():
                    score += 1
        # Prefer datasets with more matching roles
        if any(r in ("revenue", "cost", "profit") for r in [v["role"] for v in schema["columns"].values()]):
            score += 1
        scored.append((score, fname, info))

    scored.sort(key=lambda x: -x[0])
    # Use top dataset (or all if tied at 0)
    if scored[0][0] > 0:
        state["active_datasets"] = {scored[0][1]: scored[0][2]}
    else:
        state["active_datasets"] = datasets

    state["active_fname"] = scored[0][1]
    return state