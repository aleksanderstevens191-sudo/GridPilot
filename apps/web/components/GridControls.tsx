"use client";

import type { Preset, Region, RegionInfo } from "@/lib/types";

interface Props {
  regions: RegionInfo[];
  region: Region;
  setRegion: (r: Region) => void;
  capacity: number;
  setCapacity: (n: number) => void;
  horizon: number;
  setHorizon: (n: number) => void;
  alpha: number;
  setAlpha: (n: number) => void;
  beta: number;
  setBeta: (n: number) => void;
  presets: Preset[];
  presetId: string;
  loadPreset: (id: string) => void;
}

export default function GridControls({
  regions,
  region,
  setRegion,
  capacity,
  setCapacity,
  horizon,
  setHorizon,
  alpha,
  setAlpha,
  beta,
  setBeta,
  presets,
  presetId,
  loadPreset,
}: Props) {
  const blurb = regions.find((r) => r.code === region)?.blurb ?? "";

  return (
    <div className="panel p-5 space-y-5">
      <div>
        <label className="label block mb-1.5">Scenario preset</label>
        <select
          className="input"
          value={presetId}
          onChange={(e) => loadPreset(e.target.value)}
        >
          {presets.map((p) => (
            <option key={p.id} value={p.id}>
              {p.title}
            </option>
          ))}
        </select>
      </div>

      <div>
        <label className="label block mb-1.5">Grid region</label>
        <div className="grid grid-cols-3 gap-2">
          {regions.map((r) => (
            <button
              key={r.code}
              onClick={() => setRegion(r.code)}
              className={
                "rounded-lg border px-3 py-2 text-xs font-medium transition " +
                (region === r.code
                  ? "border-accent bg-accent/10 text-accent"
                  : "border-border bg-black/40 text-gray-300 hover:border-gray-600")
              }
            >
              {r.code}
            </button>
          ))}
        </div>
        <p className="text-xs text-muted mt-2">{blurb}</p>
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div>
          <label className="label block mb-1.5">Capacity (GPUs)</label>
          <input
            type="number"
            className="input"
            min={1}
            value={capacity}
            onChange={(e) => setCapacity(Math.max(1, Number(e.target.value) || 0))}
          />
        </div>
        <div>
          <label className="label block mb-1.5">Horizon (hours)</label>
          <input
            type="number"
            className="input"
            min={24}
            max={168}
            value={horizon}
            onChange={(e) =>
              setHorizon(Math.min(168, Math.max(24, Number(e.target.value) || 24)))
            }
          />
        </div>
      </div>

      <div>
        <div className="flex items-center justify-between mb-2">
          <label className="label">Objective weights</label>
          <span className="text-[11px] text-muted">α + β = 1.0</span>
        </div>
        <div className="space-y-3">
          <WeightSlider
            label="Cost (α)"
            value={alpha}
            onChange={(v) => {
              setAlpha(v);
              setBeta(Math.max(0, +(1 - v).toFixed(2)));
            }}
            color="bg-accent"
          />
          <WeightSlider
            label="Carbon (β)"
            value={beta}
            onChange={(v) => {
              setBeta(v);
              setAlpha(Math.max(0, +(1 - v).toFixed(2)));
            }}
            color="bg-emerald-400"
          />
        </div>
      </div>
    </div>
  );
}

function WeightSlider({
  label,
  value,
  onChange,
  color,
}: {
  label: string;
  value: number;
  onChange: (v: number) => void;
  color: string;
}) {
  return (
    <div>
      <div className="flex items-center justify-between mb-1">
        <span className="text-xs text-gray-300">{label}</span>
        <span className="text-xs font-mono text-white">{value.toFixed(2)}</span>
      </div>
      <input
        type="range"
        min={0}
        max={1}
        step={0.05}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className={`w-full accent-emerald-400 ${color === "" ? "" : ""}`}
      />
    </div>
  );
}
