# Demo walkthrough

A 60-second tour. Open http://localhost:3000 with the stack running.

## 1. The default scene (10 s)

GridPilot loads with the **Mixed AI fleet** preset on **CAISO**. Five jobs covering ~1,400 GPU-hours: a long pretraining run, batch inference, a LoRA finetune, a nightly eval, and a daily ETL. Capacity 256 GPUs, horizon 7 days.

The optimizer auto-runs on first load. You should see:

- A KPI bar at the top: **energy cost**, **carbon emitted**, **SLA violations**, **peak utilization**, each comparing optimized vs. baseline.
- A grid-conditions chart: hourly price ($/MWh, green) and carbon intensity (gCO₂/kWh, amber) over the horizon.
- Two timeline charts side-by-side: **Baseline (FIFO)** vs. **Optimized**. Each row is a job; colored blocks are GPU-hours running in that slot.
- The **Why each job moved** panel listing per-job decisions.

## 2. Toggle the carbon weight (10 s)

Drag the **Carbon (β)** slider from 0.4 → 0.85 and click **Run optimizer**.

Watch the timeline shift: jobs migrate toward midday (CAISO solar window) and away from the evening ramp. The carbon KPI drops; the cost KPI may rise slightly because cheap-but-dirty overnight wind hours got deprioritized. This is the cost-vs-carbon tradeoff dial in action.

## 3. Switch regions (10 s)

Click **ERCOT**. Re-run.

The grid chart now shows ERCOT's signature: cheap and clean overnight (wind), spiking in the late afternoon. The optimized timeline rearranges accordingly — overnight is now prime real estate, where in CAISO it was midday.

Click **PJM** to see the two-peak structure (morning + evening) of a gas/coal-heavy mix.

## 4. Stress test deadlines (15 s)

Pick the **Deadline pressure (3 jobs, tight)** preset.

Jobs have tight windows and the capacity cap is small. This forces interaction: the solver can't put both big jobs in the same cheap hours, so it splits them. The **Why each job moved** explanations show the negotiation: one job takes the cheapest hours within its deadline, the other gets the second-cheapest available.

## 5. Break it on purpose (15 s)

Add a workload with `hours_required = 100` and `deadline_hour = 24`. Click **Run**.

The solver flags it: the job appears un-scheduled with an explanation noting the infeasible window, and the SLA-violations KPI lights up. (We don't crash on infeasibility — we tell you exactly what didn't fit.)

## What to point at when demoing this to someone

If you have 60 seconds with a stranger:

> **"This is GridPilot — a Fluxera prototype. AI workloads are the dominant load on data center power, and a lot of them have deadlines, not start times. So you can shift them. Today, no one does — clusters schedule FIFO and pay peak prices.**
>
> **GridPilot takes a fleet of flexible jobs, plus regional hourly grid data, and runs a CP-SAT solve to assign every job-hour into the cheapest and lowest-carbon window that still meets its deadline and respects the cluster's GPU cap.**
>
> **On a realistic mixed fleet on the Texas grid, that's ~30% lower energy cost and ~18% lower carbon, with zero SLA violations — solved in ~14 milliseconds. The data here is synthetic; the optimizer is real. Plugging in WattTime or ElectricityMaps is a one-day change."**
