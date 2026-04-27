"use client";

import { useMemo } from "react";
import type { JobSchedule } from "@/lib/types";

interface Props {
  schedule: JobSchedule[];
  horizon: number;
  capacity: number;
  variant: "baseline" | "optimized";
}

const PALETTE = [
  "#34d399",
  "#60a5fa",
  "#fbbf24",
  "#f472b6",
  "#a78bfa",
  "#22d3ee",
  "#fb923c",
  "#84cc16",
];

export default function TimelineChart({
  schedule,
  horizon,
  capacity,
  variant,
}: Props) {
  const utilizationByHour = useMemo(() => {
    const arr = new Array(horizon).fill(0);
    for (const s of schedule) {
      for (const a of s.assignments) {
        if (a.hour < horizon) arr[a.hour] += a.gpus;
      }
    }
    return arr;
  }, [schedule, horizon]);

  if (schedule.length === 0) {
    return (
      <div className="h-[200px] grid place-items-center text-sm text-muted">
        No schedule yet.
      </div>
    );
  }

  // Render a Gantt-style stack: rows = jobs, x = hours, color = job.
  const rowH = 22;
  const totalH = schedule.length * rowH + 26 + 60; // jobs + axis + util band
  const gridStrokeColor = variant === "optimized" ? "#10b981" : "#3f3f46";

  return (
    <div className="overflow-x-auto">
      <svg
        width="100%"
        viewBox={`0 0 ${horizon} ${totalH}`}
        preserveAspectRatio="none"
        style={{ height: totalH * 2.4, minHeight: 220 }}
      >
        {/* hour grid */}
        {Array.from({ length: Math.ceil(horizon / 24) + 1 }, (_, i) => i * 24).map(
          (h) => (
            <line
              key={h}
              x1={h}
              x2={h}
              y1={0}
              y2={totalH}
              stroke={gridStrokeColor}
              strokeOpacity={0.18}
              strokeWidth={0.4}
            />
          )
        )}

        {/* job rows */}
        {schedule.map((job, idx) => {
          const color = PALETTE[idx % PALETTE.length];
          const y = idx * rowH + 10;
          // group contiguous hours into blocks for cleaner rendering
          const hours = job.assignments.map((a) => a.hour).sort((a, b) => a - b);
          const blocks: { start: number; len: number }[] = [];
          for (let i = 0; i < hours.length; i++) {
            const start = hours[i];
            let len = 1;
            while (
              i + 1 < hours.length &&
              hours[i + 1] === hours[i] + 1
            ) {
              len += 1;
              i += 1;
            }
            blocks.push({ start, len });
          }
          return (
            <g key={job.job_id}>
              {blocks.map((b, j) => (
                <rect
                  key={j}
                  x={b.start}
                  y={y}
                  width={b.len}
                  height={rowH - 6}
                  fill={color}
                  fillOpacity={0.85}
                  rx={0.6}
                >
                  <title>
                    {job.name} · hours {b.start}–{b.start + b.len}
                  </title>
                </rect>
              ))}
              <text
                x={1.5}
                y={y + (rowH - 6) / 2 + 1.5}
                fontSize={4}
                fill="#fff"
                style={{ paintOrder: "stroke", stroke: "#000", strokeWidth: 0.35 }}
              >
                {job.name.length > 28 ? `${job.name.slice(0, 26)}…` : job.name}
              </text>
            </g>
          );
        })}

        {/* utilization band */}
        {(() => {
          const bandTop = schedule.length * rowH + 16;
          const bandH = 50;
          const maxUtil = Math.max(capacity, ...utilizationByHour, 1);
          return (
            <g>
              <rect
                x={0}
                y={bandTop}
                width={horizon}
                height={bandH}
                fill="#000"
                fillOpacity={0.25}
              />
              {/* capacity line */}
              <line
                x1={0}
                x2={horizon}
                y1={bandTop + bandH - (capacity / maxUtil) * bandH}
                y2={bandTop + bandH - (capacity / maxUtil) * bandH}
                stroke="#ef4444"
                strokeOpacity={0.6}
                strokeDasharray="0.6,0.6"
                strokeWidth={0.4}
              />
              {utilizationByHour.map((u, h) => {
                if (u <= 0) return null;
                const barH = (u / maxUtil) * bandH;
                const overCap = u > capacity;
                return (
                  <rect
                    key={h}
                    x={h}
                    y={bandTop + bandH - barH}
                    width={1}
                    height={barH}
                    fill={overCap ? "#ef4444" : "#34d399"}
                    fillOpacity={0.85}
                  >
                    <title>
                      Hour {h}: {u} GPUs in use
                      {overCap ? " (over capacity!)" : ""}
                    </title>
                  </rect>
                );
              })}
              <text
                x={2}
                y={bandTop + 6}
                fontSize={3.6}
                fill="#9ca3af"
              >
                GPU utilization (red dashed = capacity)
              </text>
            </g>
          );
        })()}
      </svg>
    </div>
  );
}
