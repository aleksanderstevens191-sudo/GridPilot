"""Generate synthetic-but-realistic 7-day hourly grid data for ERCOT/CAISO/PJM.

Curves are modeled on publicly known patterns:
  - ERCOT: wind-heavy nights (cheap), summer afternoon scarcity peaks 4-7 PM.
  - CAISO: solar duck curve — cheap/clean midday, expensive/dirty evening ramp.
  - PJM:   gas-and-coal mix, two daily peaks (morning + evening), higher carbon floor.

Output: data/{ercot,caiso,pjm}_sample.csv with columns:
  timestamp, price_usd_mwh, carbon_g_kwh
"""
from __future__ import annotations

from datetime import datetime, timedelta
from pathlib import Path

import numpy as np
import pandas as pd

HORIZON_HOURS = 168  # 7 days
RNG = np.random.default_rng(seed=20260427)


def _diurnal(amp: float, peak_hour: float, hours: np.ndarray) -> np.ndarray:
    return amp * np.cos((hours - peak_hour) * 2 * np.pi / 24.0)


def _daily_solar(hours: np.ndarray) -> np.ndarray:
    """Returns 0..1 solar generation curve (peaks at noon, zero at night)."""
    sun = np.cos((hours - 12) * np.pi / 12.0)
    return np.clip(sun, 0.0, 1.0) ** 2


def ercot(hours: np.ndarray) -> tuple[np.ndarray, np.ndarray]:
    # Price: nightly wind floor ~$18, midday ~$32, late-afternoon scarcity peak ~$95.
    base = 32 + _diurnal(amp=-10, peak_hour=3, hours=hours)  # cheap at 3 AM
    afternoon_spike = 60 * np.exp(-((hours % 24 - 17) ** 2) / 4.0)
    weekday = (hours // 24 % 7) < 5
    afternoon_spike = afternoon_spike * np.where(weekday, 1.0, 0.55)
    noise = RNG.normal(0, 4, size=hours.shape)
    price = np.clip(base + afternoon_spike + noise, 8, 220)

    # Carbon: wind-heavy nights => low; afternoons gas peakers => high.
    carbon_base = 380 + _diurnal(amp=-90, peak_hour=4, hours=hours)
    carbon_spike = 120 * np.exp(-((hours % 24 - 17) ** 2) / 6.0)
    carbon = np.clip(carbon_base + carbon_spike + RNG.normal(0, 12, size=hours.shape), 180, 650)
    return price, carbon


def caiso(hours: np.ndarray) -> tuple[np.ndarray, np.ndarray]:
    # Solar duck curve: low/negative midday, evening ramp peak ~7 PM.
    solar = _daily_solar(hours)
    base = 45 - 30 * solar  # midday cheap
    evening_peak = 70 * np.exp(-((hours % 24 - 19) ** 2) / 3.5)
    morning_bump = 18 * np.exp(-((hours % 24 - 7) ** 2) / 4.0)
    noise = RNG.normal(0, 3.5, size=hours.shape)
    price = np.clip(base + evening_peak + morning_bump + noise, 4, 200)

    # Carbon: very low midday (solar), high evening (gas ramp).
    carbon_base = 240 - 140 * solar
    carbon_evening = 180 * np.exp(-((hours % 24 - 19) ** 2) / 5.0)
    carbon = np.clip(
        carbon_base + carbon_evening + RNG.normal(0, 10, size=hours.shape), 60, 520
    )
    return price, carbon


def pjm(hours: np.ndarray) -> tuple[np.ndarray, np.ndarray]:
    # Two-peak structure: morning ~8 AM and evening ~6 PM.
    base = 42 + _diurnal(amp=-6, peak_hour=3, hours=hours)
    morning = 35 * np.exp(-((hours % 24 - 8) ** 2) / 3.0)
    evening = 45 * np.exp(-((hours % 24 - 18) ** 2) / 3.5)
    weekday = (hours // 24 % 7) < 5
    morning = morning * np.where(weekday, 1.0, 0.6)
    evening = evening * np.where(weekday, 1.0, 0.75)
    noise = RNG.normal(0, 3.5, size=hours.shape)
    price = np.clip(base + morning + evening + noise, 14, 180)

    # Carbon: higher floor (more gas/coal), peaks track demand.
    carbon_base = 420 + _diurnal(amp=-40, peak_hour=3, hours=hours)
    carbon_morning = 70 * np.exp(-((hours % 24 - 8) ** 2) / 3.5)
    carbon_evening = 90 * np.exp(-((hours % 24 - 18) ** 2) / 4.0)
    carbon = np.clip(
        carbon_base + carbon_morning + carbon_evening + RNG.normal(0, 10, size=hours.shape),
        260,
        700,
    )
    return price, carbon


REGIONS = {
    "ercot": ercot,
    "caiso": caiso,
    "pjm": pjm,
}


def generate(out_dir: Path) -> None:
    out_dir.mkdir(parents=True, exist_ok=True)
    hours = np.arange(HORIZON_HOURS)
    start = datetime(2026, 4, 27, 0, 0)
    timestamps = [start + timedelta(hours=int(h)) for h in hours]

    for code, fn in REGIONS.items():
        price, carbon = fn(hours)
        df = pd.DataFrame(
            {
                "timestamp": [ts.isoformat() for ts in timestamps],
                "price_usd_mwh": np.round(price, 2),
                "carbon_g_kwh": np.round(carbon, 1),
            }
        )
        path = out_dir / f"{code}_sample.csv"
        df.to_csv(path, index=False)
        print(f"wrote {path} ({len(df)} rows)")


if __name__ == "__main__":
    import os

    env = os.environ.get("DATA_DIR")
    if env:
        target = Path(env)
    else:
        target = Path(__file__).resolve().parents[2] / "data"
    generate(target)
