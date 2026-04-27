"use client";

import { ChevronDown } from "lucide-react";
import { useState } from "react";
import type { OptimizeResponse } from "@/lib/types";

interface Props {
  result: OptimizeResponse | null;
}

export default function ExplainPanel({ result }: Props) {
  const [openId, setOpenId] = useState<string | null>(null);

  if (!result) return null;

  return (
    <div className="panel p-5">
      <div className="flex items-center justify-between mb-3">
        <h2 className="text-sm font-semibold text-white">
          Why each job moved
        </h2>
        <span className="text-xs text-muted">
          {result.explanations.length} decisions
        </span>
      </div>
      <div className="divide-y divide-border">
        {result.explanations.map((ex) => {
          const isOpen = openId === ex.job_id;
          const priceImproved = ex.optimized_avg_price < ex.baseline_avg_price;
          const carbonImproved = ex.optimized_avg_carbon < ex.baseline_avg_carbon;
          return (
            <div key={ex.job_id} className="py-3">
              <button
                onClick={() => setOpenId(isOpen ? null : ex.job_id)}
                className="w-full flex items-start justify-between gap-3 text-left"
              >
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-sm font-medium text-white truncate">
                      {ex.name}
                    </span>
                    <span
                      className={`chip ${
                        priceImproved
                          ? "border-accent/30 bg-accent/10 text-accent"
                          : "border-muted/30 bg-white/5 text-muted"
                      }`}
                    >
                      ${ex.baseline_avg_price.toFixed(0)} → $
                      {ex.optimized_avg_price.toFixed(0)} /MWh
                    </span>
                    <span
                      className={`chip ${
                        carbonImproved
                          ? "border-accent/30 bg-accent/10 text-accent"
                          : "border-muted/30 bg-white/5 text-muted"
                      }`}
                    >
                      {ex.baseline_avg_carbon.toFixed(0)} →{" "}
                      {ex.optimized_avg_carbon.toFixed(0)} gCO₂/kWh
                    </span>
                  </div>
                  <p className="text-xs text-gray-400 mt-1">{ex.summary}</p>
                </div>
                <ChevronDown
                  className={`size-4 text-muted transition mt-0.5 ${
                    isOpen ? "rotate-180" : ""
                  }`}
                />
              </button>
              {isOpen && (
                <div className="mt-3 ml-1 grid grid-cols-2 md:grid-cols-4 gap-3 text-xs">
                  <Stat
                    label="Baseline price"
                    value={`$${ex.baseline_avg_price.toFixed(2)}/MWh`}
                  />
                  <Stat
                    label="Optimized price"
                    value={`$${ex.optimized_avg_price.toFixed(2)}/MWh`}
                  />
                  <Stat
                    label="Baseline carbon"
                    value={`${ex.baseline_avg_carbon.toFixed(0)} g/kWh`}
                  />
                  <Stat
                    label="Optimized carbon"
                    value={`${ex.optimized_avg_carbon.toFixed(0)} g/kWh`}
                  />
                  <Stat
                    label="Deadline slack"
                    value={`${ex.deadline_slack_hours} h`}
                  />
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <div className="text-[10px] uppercase tracking-wider text-muted">{label}</div>
      <div className="text-sm font-mono text-white">{value}</div>
    </div>
  );
}
