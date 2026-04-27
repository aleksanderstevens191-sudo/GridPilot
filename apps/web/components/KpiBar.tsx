"use client";

import { ArrowDown, ArrowUp, Minus } from "lucide-react";
import type { OptimizeResponse } from "@/lib/types";
import { fmtKg, fmtUsd } from "@/lib/utils";

interface Props {
  result: OptimizeResponse | null;
  loading: boolean;
}

export default function KpiBar({ result, loading }: Props) {
  if (loading && !result) {
    return (
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="panel p-5 animate-pulse">
            <div className="h-3 w-20 bg-white/5 rounded mb-3" />
            <div className="h-8 w-24 bg-white/10 rounded" />
          </div>
        ))}
      </div>
    );
  }

  if (!result) {
    return (
      <div className="panel p-6 text-sm text-muted">
        Configure workloads and click "Run optimizer" to see savings.
      </div>
    );
  }

  const b = result.baseline_stats;
  const o = result.optimized_stats;
  const costDelta = b.total_cost_usd > 0 ? ((b.total_cost_usd - o.total_cost_usd) / b.total_cost_usd) * 100 : 0;
  const carbonDelta = b.total_carbon_kg > 0 ? ((b.total_carbon_kg - o.total_carbon_kg) / b.total_carbon_kg) * 100 : 0;

  return (
    <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
      <Kpi
        label="Energy cost"
        value={fmtUsd(o.total_cost_usd)}
        sub={`baseline ${fmtUsd(b.total_cost_usd)}`}
        delta={costDelta}
        good="down"
      />
      <Kpi
        label="Carbon emitted"
        value={fmtKg(o.total_carbon_kg)}
        sub={`baseline ${fmtKg(b.total_carbon_kg)}`}
        delta={carbonDelta}
        good="down"
      />
      <Kpi
        label="SLA violations"
        value={String(o.sla_violations)}
        sub={`baseline ${b.sla_violations}`}
        delta={null}
        good="down"
        ok={o.sla_violations === 0}
      />
      <Kpi
        label="Peak utilization"
        value={`${o.peak_utilization_pct.toFixed(1)}%`}
        sub={`baseline ${b.peak_utilization_pct.toFixed(1)}%`}
        delta={null}
        good="down"
      />
    </div>
  );
}

function Kpi({
  label,
  value,
  sub,
  delta,
  good,
  ok,
}: {
  label: string;
  value: string;
  sub: string;
  delta: number | null;
  good: "up" | "down";
  ok?: boolean;
}) {
  let chip: React.ReactNode = null;
  if (delta !== null && Math.abs(delta) >= 0.5) {
    const isImprovement = good === "down" ? delta > 0 : delta < 0;
    const Icon = delta > 0 ? ArrowDown : ArrowUp;
    const color = isImprovement ? "text-accent" : "text-danger";
    chip = (
      <span className={`chip border-current/30 bg-current/5 ${color}`}>
        <Icon className="size-3" />
        {Math.abs(delta).toFixed(1)}%
      </span>
    );
  } else if (delta !== null) {
    chip = (
      <span className="chip border-muted/30 bg-white/5 text-muted">
        <Minus className="size-3" /> 0%
      </span>
    );
  } else if (ok !== undefined) {
    chip = (
      <span
        className={`chip ${
          ok
            ? "border-accent/30 bg-accent/10 text-accent"
            : "border-warn/30 bg-warn/10 text-warn"
        }`}
      >
        {ok ? "OK" : "Check"}
      </span>
    );
  }

  return (
    <div className="panel p-5">
      <div className="flex items-center justify-between mb-2">
        <span className="label">{label}</span>
        {chip}
      </div>
      <div className="kpi-value">{value}</div>
      <div className="text-xs text-muted mt-1">{sub}</div>
    </div>
  );
}
