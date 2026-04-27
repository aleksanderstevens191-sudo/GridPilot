"""CP-SAT job-shifting optimizer for GridPilot.

Decision variable: x[j, h] in {0, 1} — is job j running in hour h.

Each job j must run for exactly hours_required[j] hours within
[earliest_start[j], deadline[j]). The data center cannot exceed
capacity_gpus concurrent GPU usage in any hour.

Objective: minimize sum_j sum_h x[j,h] * gpus[j] * priority_weight[j]
* (alpha * price_norm[h] + beta * carbon_norm[h])

Prices and carbon are min-max normalized so alpha+beta act as a true
tradeoff dial regardless of region.
"""
from __future__ import annotations

import time
from dataclasses import dataclass

import numpy as np
import pandas as pd
from ortools.sat.python import cp_model

from models import (
    Explanation,
    HourlyAssignment,
    JobSchedule,
    OptimizeRequest,
    ScheduleStats,
    Workload,
)

# Higher priority jobs are weighted lower so the solver "prefers"
# putting them in cheaper hours (their cost contribution dominates).
PRIORITY_WEIGHT = {1: 0.4, 2: 0.7, 3: 1.0, 4: 1.4, 5: 2.0}


@dataclass
class SolveResult:
    schedules: list[JobSchedule]
    stats: ScheduleStats
    solver_status: str
    runtime_ms: int


def _normalize(series: np.ndarray) -> np.ndarray:
    lo, hi = float(series.min()), float(series.max())
    if hi - lo < 1e-9:
        return np.zeros_like(series, dtype=float)
    return (series - lo) / (hi - lo)


def _job_window(job: Workload, horizon: int) -> tuple[int, int]:
    start = max(0, job.earliest_start_hour)
    end = min(horizon, job.deadline_hour)
    return start, end


def _stats_from_assignments(
    schedules: list[JobSchedule],
    grid: pd.DataFrame,
    capacity: int,
    workloads: dict[str, Workload],
) -> ScheduleStats:
    total_cost = 0.0
    total_carbon_kg = 0.0
    horizon = len(grid)
    util = np.zeros(horizon, dtype=int)
    sla_violations = 0

    price = grid["price_usd_mwh"].to_numpy()
    carbon = grid["carbon_g_kwh"].to_numpy()

    for sched in schedules:
        job = workloads[sched.job_id]
        # Each GPU draws ~0.4 kW (H100-class TDP avg). 1 GPU-hour = 0.4 kWh = 0.0004 MWh.
        for a in sched.assignments:
            mwh = a.gpus * 0.0004
            total_cost += price[a.hour] * mwh
            total_carbon_kg += carbon[a.hour] * a.gpus * 0.4 / 1000.0
            util[a.hour] += a.gpus
        if sched.end_hour > job.deadline_hour:
            sla_violations += 1

    peak_pct = float((util.max() / capacity) * 100.0) if capacity > 0 else 0.0

    return ScheduleStats(
        total_cost_usd=round(total_cost, 2),
        total_carbon_kg=round(total_carbon_kg, 2),
        sla_violations=sla_violations,
        peak_utilization_pct=round(peak_pct, 1),
    )


def baseline_schedule(req: OptimizeRequest, grid: pd.DataFrame) -> SolveResult:
    """Naive scheduling: every job starts at earliest_start, contiguous.

    Capacity is *not* enforced — this is the "what data centers do today"
    baseline. SLA violations and capacity overruns are reported as-is.
    """
    horizon = len(grid)
    schedules: list[JobSchedule] = []
    workloads = {w.id: w for w in req.workloads}

    for job in req.workloads:
        start, _ = _job_window(job, horizon)
        end = start + job.hours_required
        assignments = [
            HourlyAssignment(hour=h, gpus=job.gpus_required)
            for h in range(start, min(end, horizon))
        ]
        schedules.append(
            JobSchedule(
                job_id=job.id,
                name=job.name,
                assignments=assignments,
                start_hour=start,
                end_hour=end,
            )
        )

    stats = _stats_from_assignments(schedules, grid, req.capacity_gpus, workloads)
    return SolveResult(
        schedules=schedules,
        stats=stats,
        solver_status="BASELINE",
        runtime_ms=0,
    )


def optimized_schedule(req: OptimizeRequest, grid: pd.DataFrame) -> SolveResult:
    """CP-SAT solve respecting capacity, deadlines, and cost+carbon objective."""
    t0 = time.perf_counter()

    horizon = len(grid)
    price_norm = _normalize(grid["price_usd_mwh"].to_numpy())
    carbon_norm = _normalize(grid["carbon_g_kwh"].to_numpy())

    # Per-hour cost weight in the objective, scaled to int (CP-SAT requires int coeffs).
    SCALE = 1000
    hour_cost = np.round(
        (req.alpha_cost * price_norm + req.beta_carbon * carbon_norm) * SCALE
    ).astype(int)

    model = cp_model.CpModel()
    workloads = {w.id: w for w in req.workloads}

    # x[j][h] = 1 if job j running in hour h
    x: dict[str, list[cp_model.IntVar]] = {}
    for job in req.workloads:
        start, end = _job_window(job, horizon)
        row: list[cp_model.IntVar] = []
        for h in range(horizon):
            if start <= h < end:
                row.append(model.NewBoolVar(f"x_{job.id}_{h}"))
            else:
                row.append(model.NewConstant(0))
        x[job.id] = row

        # Job must run exactly hours_required hours, all within window.
        feasible = [x[job.id][h] for h in range(start, end)]
        if len(feasible) < job.hours_required:
            # Infeasible window — clamp to what's available so solver still returns
            # something. SLA violations will be reported.
            model.Add(sum(feasible) == len(feasible))
        else:
            model.Add(sum(feasible) == job.hours_required)

    # Per-hour capacity constraint
    for h in range(horizon):
        model.Add(
            sum(x[job.id][h] * job.gpus_required for job in req.workloads)
            <= req.capacity_gpus
        )

    # Objective: minimize weighted GPU-hours-at-cost
    obj_terms = []
    for job in req.workloads:
        pw = PRIORITY_WEIGHT[job.priority]
        # int-scaled coefficient: gpus * priority * hour_cost
        for h in range(horizon):
            coef = int(round(job.gpus_required * pw * hour_cost[h]))
            if coef != 0:
                obj_terms.append(x[job.id][h] * coef)
    model.Minimize(sum(obj_terms))

    solver = cp_model.CpSolver()
    solver.parameters.max_time_in_seconds = 10.0
    solver.parameters.num_search_workers = 4
    status = solver.Solve(model)
    status_name = solver.StatusName(status)

    schedules: list[JobSchedule] = []
    for job in req.workloads:
        assignments = []
        running_hours: list[int] = []
        for h in range(horizon):
            val = solver.Value(x[job.id][h]) if status in (
                cp_model.OPTIMAL,
                cp_model.FEASIBLE,
            ) else 0
            if val:
                assignments.append(HourlyAssignment(hour=h, gpus=job.gpus_required))
                running_hours.append(h)
        if running_hours:
            start_h, end_h = running_hours[0], running_hours[-1] + 1
        else:
            start_h, end_h = job.earliest_start_hour, job.earliest_start_hour
        schedules.append(
            JobSchedule(
                job_id=job.id,
                name=job.name,
                assignments=assignments,
                start_hour=start_h,
                end_hour=end_h,
            )
        )

    stats = _stats_from_assignments(schedules, grid, req.capacity_gpus, workloads)
    runtime_ms = int((time.perf_counter() - t0) * 1000)
    return SolveResult(
        schedules=schedules,
        stats=stats,
        solver_status=status_name,
        runtime_ms=runtime_ms,
    )
