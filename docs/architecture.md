# Architecture

## Components

```
┌─────────────────────────┐
│  apps/web — Next.js 14  │   browser-side dashboard
│  (TypeScript, Tailwind, │   — workload editor
│   Recharts, lucide)     │   — region/preset/weight controls
│                         │   — KPI bar, timeline, charts, explainer
└───────────┬─────────────┘
            │  HTTP/JSON
            ▼
┌─────────────────────────┐
│  apps/api — FastAPI     │   POST /optimize    (CP-SAT solve)
│  (Python 3.11)          │   GET  /grid/{r}    (hourly series)
│                         │   GET  /presets     (sample scenarios)
│  optimizer.py           │   GET  /regions     (region metadata)
│  ├─ baseline_schedule   │
│  └─ optimized_schedule  │
│  explain.py             │
│  data_loader.py         │
└───────────┬─────────────┘
            │
            ▼
┌─────────────────────────┐
│  data/*.csv             │   168 hourly rows × 3 regions
│  (synthetic, modeled    │   columns: timestamp, price_usd_mwh,
│   on public patterns)   │            carbon_g_kwh
└─────────────────────────┘
```

## The optimization model

Decision variable

```
x[j, h] ∈ {0, 1}   — is job j running in hour h?
```

Constraints

1. **Workload requirement.** Each job j must run for exactly `hours_required[j]` hours, all within `[earliest_start[j], deadline[j])`.

   ```
   Σ_h  x[j, h] = hours_required[j]      ∀ j
   x[j, h] = 0  if h < earliest_start[j] or h ≥ deadline[j]
   ```

2. **Capacity cap.** At any hour the data center cannot exceed its GPU budget.

   ```
   Σ_j  x[j, h] · gpus_required[j]  ≤  capacity_gpus      ∀ h
   ```

   This is what makes the problem non-trivial. Without this constraint, optimal scheduling reduces to: for each job, sort hours in its window by cost and pick the cheapest *N*. With it, jobs interact — moving job A frees up capacity that lets job B move into a cheaper slot.

Objective

We minimize a weighted GPU-hours-at-cost expression:

```
minimize  Σ_j Σ_h  x[j, h]
        · gpus_required[j]
        · priority_weight[priority[j]]
        · ( α · price_norm[h] + β · carbon_norm[h] )
```

where:

- `price_norm[h]`, `carbon_norm[h]` are min-max normalized to [0,1] over the horizon, so α and β act as a true tradeoff dial regardless of region.
- `priority_weight ∈ {0.4, 0.7, 1.0, 1.4, 2.0}` for priorities 1..5. Higher-priority jobs weigh more in the objective, so the solver "tries harder" to put them in cheap hours.
- α, β are user-controlled (UI sliders, default 0.6 / 0.4).
- All coefficients are scaled to integers (×1000) because CP-SAT requires integer coefficients.

## Why CP-SAT

This is an **integer linear program** with binary decision variables, capacity constraints, and an integer-coefficient linear objective. Two natural choices:

| | LP relaxation + rounding | CP-SAT |
|---|---|---|
| Speed on 50 jobs × 168 hours | <100 ms | ~10–500 ms |
| Optimality guarantee | No (rounding gap) | Yes |
| Easy to add side constraints | Sometimes | Always |

CP-SAT wins on every dimension that matters here. With ≤50 jobs and a 168-hour horizon, it returns an optimal solution in milliseconds and we never have to apologize for rounding.

We cap solver time at 10 seconds. If a feasible-but-not-optimal solution is found within that budget, the API returns `solver_status = "FEASIBLE"`. In practice this never trips at v1 scale.

## Energy accounting

For cost and carbon we use:

- **Power per GPU:** 0.4 kW (averaged H100/H200 TDP under typical training load).
- **Cost:** `price_usd_mwh × gpu_count × 0.0004` per hour.
- **Carbon:** `carbon_g_kwh × gpu_count × 0.4 / 1000` kg per hour.

These are deliberately simple. A real deployment would plug in actual cluster TDP and PUE multipliers; the structure of the optimization is unchanged.

## Baseline schedule

The "before" we compare against is a naive FIFO: every job starts at its `earliest_start_hour` and runs contiguously. Capacity is *not* enforced, mirroring what happens in many production clusters today (oversubscription is common, schedulers don't see grid prices). When the FIFO baseline exceeds capacity, the timeline UI shows it in red.

## Out of scope (v1)

- Real-time grid feeds.
- Job preemption / partial completion.
- Multi-region (job migration across data centers).
- Cluster-aware scheduling (NUMA, network topology).
- Auth / multi-tenant.

These are all on the [README roadmap](../README.md#roadmap).
