"""GridPilot FastAPI app."""
from __future__ import annotations

import json
import logging
from pathlib import Path

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware

from data_loader import data_dir, load_region
from explain import explain
from generate_data import generate as generate_grid_data
from models import (
    GridSeries,
    OptimizeRequest,
    OptimizeResponse,
)
from optimizer import baseline_schedule, optimized_schedule

logger = logging.getLogger("gridpilot")
logging.basicConfig(level=logging.INFO)


def _ensure_sample_data() -> None:
    target = data_dir()
    needed = ["ercot_sample.csv", "caiso_sample.csv", "pjm_sample.csv"]
    if all((target / f).exists() for f in needed):
        return
    logger.info("Sample data missing in %s — generating now.", target)
    target.mkdir(parents=True, exist_ok=True)
    generate_grid_data(target)


def _ensure_presets() -> None:
    target = data_dir() / "sample_workloads.json"
    if target.exists():
        return
    # Bundled fallback so deployed instances always have presets even if the
    # /data volume wasn't seeded.
    bundled = Path(__file__).resolve().parent / "sample_workloads.json"
    if bundled.exists():
        target.parent.mkdir(parents=True, exist_ok=True)
        target.write_text(bundled.read_text())


app = FastAPI(
    title="GridPilot API",
    description="AI workload scheduling optimizer for data-center energy.",
    version="0.1.0",
)


@app.on_event("startup")
def _on_startup() -> None:
    _ensure_sample_data()
    _ensure_presets()

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/health")
def health() -> dict:
    return {"status": "ok", "service": "gridpilot-api"}


@app.get("/regions")
def regions() -> dict:
    return {
        "regions": [
            {
                "code": "ERCOT",
                "name": "ERCOT (Texas)",
                "blurb": "Wind-heavy, cheap nights, summer demand peaks 4–7 PM.",
            },
            {
                "code": "CAISO",
                "name": "CAISO (California)",
                "blurb": "Solar-heavy duck curve, cheap midday, evening ramp.",
            },
            {
                "code": "PJM",
                "name": "PJM (Eastern US)",
                "blurb": "Mixed gas/coal, higher carbon, two daily peaks.",
            },
        ]
    }


@app.get("/grid/{region}", response_model=GridSeries)
def grid(region: str, horizon_hours: int = 168) -> GridSeries:
    region = region.upper()
    try:
        df = load_region(region, horizon_hours)
    except (FileNotFoundError, ValueError) as e:
        raise HTTPException(status_code=404, detail=str(e))
    return GridSeries(
        region=region,  # type: ignore[arg-type]
        hours=df["hour"].astype(int).tolist(),
        price_usd_mwh=[round(float(v), 2) for v in df["price_usd_mwh"]],
        carbon_g_kwh=[round(float(v), 1) for v in df["carbon_g_kwh"]],
    )


@app.get("/presets")
def presets() -> dict:
    path = data_dir() / "sample_workloads.json"
    if not path.exists():
        return {"presets": []}
    return {"presets": json.loads(path.read_text())}


@app.post("/optimize", response_model=OptimizeResponse)
def optimize(req: OptimizeRequest) -> OptimizeResponse:
    if not req.workloads:
        raise HTTPException(status_code=400, detail="At least one workload required.")
    try:
        df = load_region(req.region, req.horizon_hours)
    except (FileNotFoundError, ValueError) as e:
        raise HTTPException(status_code=404, detail=str(e))

    baseline = baseline_schedule(req, df)
    optimized = optimized_schedule(req, df)
    explanations = explain(req.workloads, baseline.schedules, optimized.schedules, df)

    return OptimizeResponse(
        region=req.region,
        grid=GridSeries(
            region=req.region,
            hours=df["hour"].astype(int).tolist(),
            price_usd_mwh=[round(float(v), 2) for v in df["price_usd_mwh"]],
            carbon_g_kwh=[round(float(v), 1) for v in df["carbon_g_kwh"]],
        ),
        capacity_gpus=req.capacity_gpus,
        baseline=baseline.schedules,
        optimized=optimized.schedules,
        baseline_stats=baseline.stats,
        optimized_stats=optimized.stats,
        explanations=explanations,
        solver_status=optimized.solver_status,
        solver_runtime_ms=optimized.runtime_ms,
    )


if __name__ == "__main__":
    import uvicorn

    uvicorn.run("main:app", host="0.0.0.0", port=8000, reload=False)
