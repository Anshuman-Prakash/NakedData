import re


CHART_OPS = {"top_n", "time_series", "share", "grouped_mean", "count_grouped"}


async def decide_chart(state: dict, config=None) -> dict:
    pandas_results = state.get("pandas_results", [])

    chart = None
    for res in pandas_results:
        op = res.get("op")

        if op == "time_series":
            chart = {
                "type": "line",
                "x": res["date_col"],
                "y": res["num_col"],
                "data": res["data"],
                "title": f"{res['num_col']} over time",
            }
            break

        if op in ("top_n", "grouped_mean", "count_grouped"):
            x_key = res.get("cat_col", list(res["data"][0].keys())[0]) if res.get("data") else "category"
            y_key = res.get("num_col", "count")
            chart = {
                "type": "bar",
                "x": x_key,
                "y": y_key,
                "data": res["data"],
                "title": f"{y_key} by {x_key}",
            }
            break

        if op == "share":
            chart = {
                "type": "pie",
                "nameKey": res.get("cat_col", "category"),
                "valueKey": "percentage",
                "data": res["data"],
                "title": f"Share by {res.get('cat_col', 'category')}",
            }
            break

    state["chart"] = chart
    return state