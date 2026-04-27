"""Pydantic request/response models for GridPilot."""
from __future__ import annotations

from typing import Literal

from pydantic import BaseModel, Field, field_validator

Region = Literal["ERCOT", "CAISO", "PJM"]


class Workload(BaseModel):
    id: str
    name: str
    gpus_required: int = Field(ge=1, le=10_000)
    hours_required: int = Field(ge=1, le=168)
    earliest_start_hour: int = Field(ge=0, le=167)
    deadline_hour: int = Field(ge=1, le=168)
    priority: int = Field(ge=1, le=5, default=3)
    flexible: bool = True

    @field_validator("deadline_hour")
    @classmethod
    def deadline_after_start(cls, v: int, info):
        start = info.data.get("earliest_start_hour")
        if start is not None and v <= start:
            raise ValueError("deadline_hour must be > earliest_start_hour")
        return v


class OptimizeRequest(BaseModel):
    region: Region
    capacity_gpus: int = Field(ge=1, default=512)
    horizon_hours: int = Field(ge=24, le=168, default=168)
    alpha_cost: float = Field(ge=0, le=1, default=0.6)
    beta_carbon: float = Field(ge=0, le=1, default=0.4)
    workloads: list[Workload]


class HourlyAssignment(BaseModel):
    hour: int
    gpus: int


class JobSchedule(BaseModel):
    job_id: str
    name: str
    assignments: list[HourlyAssignment]
    start_hour: int
    end_hour: int


class GridSeries(BaseModel):
    region: Region
    hours: list[int]
    price_usd_mwh: list[float]
    carbon_g_kwh: list[float]


class ScheduleStats(BaseModel):
    total_cost_usd: float
    total_carbon_kg: float
    sla_violations: int
    peak_utilization_pct: float


class Explanation(BaseModel):
    job_id: str
    name: str
    summary: str
    baseline_avg_price: float
    optimized_avg_price: float
    baseline_avg_carbon: float
    optimized_avg_carbon: float
    deadline_slack_hours: int


class OptimizeResponse(BaseModel):
    region: Region
    grid: GridSeries
    capacity_gpus: int
    baseline: list[JobSchedule]
    optimized: list[JobSchedule]
    baseline_stats: ScheduleStats
    optimized_stats: ScheduleStats
    explanations: list[Explanation]
    solver_status: str
    solver_runtime_ms: int
