import re
import pandas as pd

_NUMERIC_DATE = re.compile(r"^\s*(\d{1,2})[/.-](\d{1,2})[/.-]\d{2,4}")
_SAMPLE_SIZE = 500


def is_day_first(series: pd.Series) -> bool:
    # "16/06/2017" can only be day-first and "06/16/2017" only month-first.
    # pandas assumes month-first, and with errors="coerce" it silently turns
    # every day-first date with a day above 12 into NaT, so the order is
    # decided from the values before parsing.
    for value in series.dropna().astype(str).head(_SAMPLE_SIZE):
        match = _NUMERIC_DATE.match(value)
        if not match:
            continue
        first, second = int(match.group(1)), int(match.group(2))
        if first > 12:
            return True
        if second > 12:
            return False
    return False


def parse_dates(series: pd.Series) -> pd.Series:
    if pd.api.types.is_datetime64_any_dtype(series):
        return series
    return pd.to_datetime(series, dayfirst=is_day_first(series), errors="coerce")
