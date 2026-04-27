"""Loads regional grid data from CSVs in DATA_DIR."""
from __future__ import annotations

import os
from pathlib import Path

import pandas as pd

REGIONS = ("ERCOT", "CAISO", "PJM")


def data_dir() -> Path:
    env = os.environ.get("DATA_DIR")
    if env:
        return Path(env)
    here = Path(__file__).resolve()
    # Walk up looking for a sibling "data" directory; fall back to /app/data.
    for ancestor in [here.parent, *here.parents]:
        candidate = ancestor / "data"
        if candidate.exists():
            return candidate
    return Path("/app/data")


def load_region(region: str, horizon_hours: int = 168) -> pd.DataFrame:
    if region not in REGIONS:
        raise ValueError(f"Unknown region: {region}")
    path = data_dir() / f"{region.lower()}_sample.csv"
    if not path.exists():
        raise FileNotFoundError(
            f"Missing sample data for {region} at {path}. "
            "Run `python generate_data.py` from apps/api to create it."
        )
    df = pd.read_csv(path)
    df = df.head(horizon_hours).reset_index(drop=True)
    df["hour"] = df.index.astype(int)
    return df[["hour", "price_usd_mwh", "carbon_g_kwh"]]
