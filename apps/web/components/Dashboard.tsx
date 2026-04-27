"use client";

import { useEffect, useMemo, useState } from "react";
import { Loader2, Play, RotateCcw } from "lucide-react";
import { postOptimize } from "@/lib/api";
import type {
  OptimizeRequest,
  OptimizeResponse,
  Preset,
  Region,
  RegionInfo,
  Workload,
} from "@/lib/types";
import KpiBar from "./KpiBar";
import WorkloadTable from "./WorkloadTable";
import GridControls from "./GridControls";
import PriceCarbonChart from "./PriceCarbonChart";
import TimelineChart from "./TimelineChart";
import ExplainPanel from "./ExplainPanel";

interface Props {
  initialPresets: Preset[];
  regions: RegionInfo[];
}

export default function Dashboard({ initialPresets, regions }: Props) {
  const firstPreset = initialPresets[0];
  const [presetId, setPresetId] = useState<string>(firstPreset?.id ?? "");
  const [region, setRegion] = useState<Region>("CAISO");
  const [capacity, setCapacity] = useState<number>(firstPreset?.capacity_gpus ?? 256);
  const [horizon, setHorizon] = useState<number>(firstPreset?.horizon_hours ?? 168);
  const [alpha, setAlpha] = useState<number>(firstPreset?.alpha_cost ?? 0.6);
  const [beta, setBeta] = useState<number>(firstPreset?.beta_carbon ?? 0.4);
  const [workloads, setWorkloads] = useState<Workload[]>(firstPreset?.workloads ?? []);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<OptimizeResponse | null>(null);

  const loadPreset = (id: string) => {
    const p = initialPresets.find((x) => x.id === id);
    if (!p) return;
    setPresetId(id);
    setCapacity(p.capacity_gpus);
    setHorizon(p.horizon_hours);
    setAlpha(p.alpha_cost);
    setBeta(p.beta_carbon);
    setWorkloads(JSON.parse(JSON.stringify(p.workloads)));
    setResult(null);
  };

  const runOptimize = async () => {
    setLoading(true);
    setError(null);
    try {
      const req: OptimizeRequest = {
        region,
        capacity_gpus: capacity,
        horizon_hours: horizon,
        alpha_cost: alpha,
        beta_carbon: beta,
        workloads,
      };
      const resp = await postOptimize(req);
      setResult(resp);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setLoading(false);
    }
  };

  // Auto-run on first mount with default preset.
  useEffect(() => {
    if (workloads.length > 0 && !result) void runOptimize();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const totalGpuHours = useMemo(
    () => workloads.reduce((s, w) => s + w.gpus_required * w.hours_required, 0),
    [workloads]
  );

  return (
    <div className="mt-6 grid grid-cols-12 gap-6">
      <section className="col-span-12 xl:col-span-4 space-y-6">
        <GridControls
          regions={regions}
          region={region}
          setRegion={setRegion}
          capacity={capacity}
          setCapacity={setCapacity}
          horizon={horizon}
          setHorizon={setHorizon}
          alpha={alpha}
          setAlpha={setAlpha}
          beta={beta}
          setBeta={setBeta}
          presets={initialPresets}
          presetId={presetId}
          loadPreset={loadPreset}
        />

        <div className="panel p-5">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-sm font-semibold text-white">Workloads</h2>
            <span className="text-xs text-muted">
              {workloads.length} jobs · {totalGpuHours.toLocaleString()} GPU-hours
            </span>
          </div>
          <WorkloadTable
            workloads={workloads}
            setWorkloads={setWorkloads}
            horizon={horizon}
          />
          <div className="flex gap-2 mt-4">
            <button
              className="btn-primary flex-1 disabled:opacity-50"
              onClick={runOptimize}
              disabled={loading || workloads.length === 0}
            >
              {loading ? (
                <Loader2 className="size-4 animate-spin" />
              ) : (
                <Play className="size-4" />
              )}
              {loading ? "Optimizing…" : "Run optimizer"}
            </button>
            <button
              className="btn-ghost"
              onClick={() => loadPreset(presetId)}
              disabled={loading}
              title="Reset to preset defaults"
            >
              <RotateCcw className="size-4" />
            </button>
          </div>
          {error && (
            <p className="mt-3 text-xs text-danger break-all">{error}</p>
          )}
        </div>
      </section>

      <section className="col-span-12 xl:col-span-8 space-y-6">
        <KpiBar result={result} loading={loading} />

        <div className="panel p-5">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-sm font-semibold text-white">
              Grid conditions — {region}
            </h2>
            <span className="text-xs text-muted">
              {result ? `${result.grid.hours.length} hourly samples` : "—"}
            </span>
          </div>
          <PriceCarbonChart grid={result?.grid ?? null} />
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="panel p-5">
            <h2 className="text-sm font-semibold text-white mb-2">
              Baseline schedule (FIFO)
            </h2>
            <p className="text-xs text-muted mb-3">
              Jobs run starting at earliest_start, ignoring grid conditions.
            </p>
            <TimelineChart
              schedule={result?.baseline ?? []}
              horizon={horizon}
              capacity={capacity}
              variant="baseline"
            />
          </div>
          <div className="panel p-5">
            <h2 className="text-sm font-semibold text-white mb-2">
              Optimized schedule
            </h2>
            <p className="text-xs text-muted mb-3">
              CP-SAT solve · status:{" "}
              <span className="font-mono text-accent">
                {result?.solver_status ?? "—"}
              </span>{" "}
              · {result?.solver_runtime_ms ?? 0} ms
            </p>
            <TimelineChart
              schedule={result?.optimized ?? []}
              horizon={horizon}
              capacity={capacity}
              variant="optimized"
            />
          </div>
        </div>

        <ExplainPanel result={result} />
      </section>
    </div>
  );
}
