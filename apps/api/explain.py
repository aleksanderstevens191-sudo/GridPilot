"""Templated explanations for why each job moved between baseline and optimized."""
from __future__ import annotations

import pandas as pd

from models import Explanation, JobSchedule, Workload


def _avg_at_hours(series: pd.Series, hours: list[int]) -> float:
    if not hours:
        return 0.0
    return float(series.iloc[hours].mean())


def _hours_of(sched: JobSchedule) -> list[int]:
    return [a.hour for a in sched.assignments]


def explain(
    workloads: list[Workload],
    baseline: list[JobSchedule],
    optimized: list[JobSchedule],
    grid: pd.DataFrame,
) -> list[Explanation]:
    by_id_b = {s.job_id: s for s in baseline}
    by_id_o = {s.job_id: s for s in optimized}
    out: list[Explanation] = []

    for job in workloads:
        b = by_id_b[job.id]
        o = by_id_o[job.id]
        bh, oh = _hours_of(b), _hours_of(o)

        b_price = _avg_at_hours(grid["price_usd_mwh"], bh)
        o_price = _avg_at_hours(grid["price_usd_mwh"], oh)
        b_carbon = _avg_at_hours(grid["carbon_g_kwh"], bh)
        o_carbon = _avg_at_hours(grid["carbon_g_kwh"], oh)
        slack = max(0, job.deadline_hour - (o.end_hour))

        if not oh:
            summary = (
                f"No feasible window found for {job.name} within its deadline "
                f"(deadline hour {job.deadline_hour}); job not scheduled."
            )
        elif b_price == 0 and o_price == 0:
            summary = f"{job.name} kept at its original window (no shift was beneficial)."
        else:
            price_delta_pct = (
                ((b_price - o_price) / b_price * 100.0) if b_price > 0 else 0.0
            )
            carbon_delta_pct = (
                ((b_carbon - o_carbon) / b_carbon * 100.0) if b_carbon > 0 else 0.0
            )
            shift = oh[0] - bh[0] if bh and oh else 0
            direction = "later" if shift > 0 else ("earlier" if shift < 0 else "in place")
            if shift == 0:
                summary = (
                    f"{job.name} kept at hour {oh[0]} — already in a low-cost window. "
                    f"Avg price ${o_price:.2f}/MWh, carbon {o_carbon:.0f} gCO₂/kWh. "
                    f"{slack}h of deadline slack remaining."
                )
            else:
                summary = (
                    f"{job.name} shifted {abs(shift)}h {direction} "
                    f"(hour {bh[0]} → {oh[0]}). "
                    f"Avg price ${b_price:.2f} → ${o_price:.2f}/MWh "
                    f"({price_delta_pct:+.1f}%), carbon "
                    f"{b_carbon:.0f} → {o_carbon:.0f} gCO₂/kWh "
                    f"({carbon_delta_pct:+.1f}%). "
                    f"{slack}h of deadline slack preserved."
                )

        out.append(
            Explanation(
                job_id=job.id,
                name=job.name,
                summary=summary,
                baseline_avg_price=round(b_price, 2),
                optimized_avg_price=round(o_price, 2),
                baseline_avg_carbon=round(b_carbon, 1),
                optimized_avg_carbon=round(o_carbon, 1),
                deadline_slack_hours=slack,
            )
        )
    return out
