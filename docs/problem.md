# Problem

## The setup

AI workloads are increasingly the dominant load on data center power budgets. A modern H100 GPU pulls ~700W under load; a single training job can hold thousands of GPUs for days. At the same time:

- **Wholesale electricity prices vary by 5–20× across hours** in a given day. ERCOT (Texas) routinely sees prices below $20/MWh overnight and above $200/MWh during summer afternoons.
- **Carbon intensity varies similarly.** CAISO swings from ~80 gCO₂/kWh at noon (solar) to ~450 gCO₂/kWh in the evening ramp (gas).
- **Many AI workloads are flexible.** Training runs, fine-tunes, batch inference backfills, vector index rebuilds, eval harnesses, and ETL pipelines have *deadlines*, not hard start times.

But most clusters schedule jobs FIFO or by ad-hoc priority — *whenever capacity opens up*. They pay peak prices and burn peak-carbon electricity for jobs that could trivially have run six hours later.

## Why this hasn't been solved

It looks easy ("just shift jobs to cheap hours"), but real clusters have:

1. **Deadlines.** A nightly eval that must be in by 9 AM can't slide arbitrarily.
2. **Capacity caps.** You only have N GPUs. Two big jobs can't both run at 2 AM.
3. **Priorities.** A customer-facing model refresh weighs more than a cleanup ETL.
4. **Mixed objectives.** Some operators care primarily about cost; others (with sustainability commitments) primarily about carbon. Most want both.

That's a constrained optimization problem, not a heuristic. GridPilot solves it.

## What GridPilot demonstrates

A working prototype that:

1. Takes a fleet of flexible workloads as input.
2. Pulls hourly grid conditions (price + carbon intensity) for a chosen region.
3. Solves a CP-SAT model to assign each job-hour to a slot in `[earliest_start, deadline)` while respecting capacity.
4. Minimizes a weighted (cost, carbon) objective with priority-weighting per job.
5. Shows the user *exactly* what changed vs. a naive baseline, with a per-job explanation.

The point is not the synthetic data — it's the structure. Swap in real grid feeds and a real workload manifest and the same engine runs.
