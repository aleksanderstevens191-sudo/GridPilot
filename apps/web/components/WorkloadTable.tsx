"use client";

import { Plus, Trash2 } from "lucide-react";
import type { Workload } from "@/lib/types";
import { clampHour } from "@/lib/utils";

interface Props {
  workloads: Workload[];
  setWorkloads: (w: Workload[]) => void;
  horizon: number;
}

const PRIORITY_LABELS: Record<number, string> = {
  1: "P1 (lowest)",
  2: "P2",
  3: "P3",
  4: "P4",
  5: "P5 (highest)",
};

export default function WorkloadTable({ workloads, setWorkloads, horizon }: Props) {
  const update = (idx: number, patch: Partial<Workload>) => {
    setWorkloads(workloads.map((w, i) => (i === idx ? { ...w, ...patch } : w)));
  };
  const remove = (idx: number) => {
    setWorkloads(workloads.filter((_, i) => i !== idx));
  };
  const add = () => {
    const id = `j${Date.now().toString(36)}`;
    setWorkloads([
      ...workloads,
      {
        id,
        name: "New job",
        gpus_required: 8,
        hours_required: 4,
        earliest_start_hour: 0,
        deadline_hour: 24,
        priority: 3,
        flexible: true,
      },
    ]);
  };

  return (
    <div className="space-y-2">
      <div className="hidden md:grid grid-cols-[1.5fr,auto,auto,auto,auto,auto,auto] gap-2 px-2 text-[10px] uppercase tracking-wider text-muted">
        <span>Name</span>
        <span>GPUs</span>
        <span>Hrs</span>
        <span>Start</span>
        <span>Deadline</span>
        <span>Prio</span>
        <span></span>
      </div>
      <div className="space-y-1.5 max-h-[360px] overflow-y-auto pr-1">
        {workloads.map((w, idx) => (
          <div
            key={w.id}
            className="grid grid-cols-2 md:grid-cols-[1.5fr,auto,auto,auto,auto,auto,auto] gap-2 items-center bg-black/30 border border-border rounded-md p-2"
          >
            <input
              className="input col-span-2 md:col-span-1 !py-1 !text-xs"
              value={w.name}
              onChange={(e) => update(idx, { name: e.target.value })}
            />
            <input
              type="number"
              min={1}
              className="input !py-1 !text-xs w-16"
              value={w.gpus_required}
              onChange={(e) =>
                update(idx, { gpus_required: Math.max(1, Number(e.target.value) || 1) })
              }
              title="GPUs required"
            />
            <input
              type="number"
              min={1}
              className="input !py-1 !text-xs w-14"
              value={w.hours_required}
              onChange={(e) =>
                update(idx, { hours_required: Math.max(1, Number(e.target.value) || 1) })
              }
              title="Hours required"
            />
            <input
              type="number"
              min={0}
              max={horizon - 1}
              className="input !py-1 !text-xs w-16"
              value={w.earliest_start_hour}
              onChange={(e) =>
                update(idx, {
                  earliest_start_hour: clampHour(Number(e.target.value), horizon - 1),
                })
              }
              title="Earliest start hour"
            />
            <input
              type="number"
              min={1}
              max={horizon}
              className="input !py-1 !text-xs w-16"
              value={w.deadline_hour}
              onChange={(e) =>
                update(idx, { deadline_hour: clampHour(Number(e.target.value), horizon) })
              }
              title="Deadline hour"
            />
            <select
              className="input !py-1 !text-xs w-20"
              value={w.priority}
              onChange={(e) => update(idx, { priority: Number(e.target.value) })}
              title="Priority"
            >
              {[1, 2, 3, 4, 5].map((p) => (
                <option key={p} value={p}>
                  {PRIORITY_LABELS[p]}
                </option>
              ))}
            </select>
            <button
              onClick={() => remove(idx)}
              className="text-muted hover:text-danger transition"
              title="Remove"
            >
              <Trash2 className="size-4" />
            </button>
          </div>
        ))}
      </div>
      <button
        onClick={add}
        className="btn-ghost w-full !py-1.5 text-xs"
      >
        <Plus className="size-4" /> Add workload
      </button>
    </div>
  );
}
