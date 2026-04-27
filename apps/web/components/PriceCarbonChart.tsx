"use client";

import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { GridSeries } from "@/lib/types";

interface Props {
  grid: GridSeries | null;
}

export default function PriceCarbonChart({ grid }: Props) {
  if (!grid) {
    return (
      <div className="h-[260px] grid place-items-center text-sm text-muted">
        Run optimizer to see grid conditions.
      </div>
    );
  }

  const data = grid.hours.map((h, i) => ({
    hour: h,
    price: grid.price_usd_mwh[i],
    carbon: grid.carbon_g_kwh[i],
  }));

  return (
    <div className="h-[260px]">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={data} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
          <CartesianGrid stroke="#1f1f23" strokeDasharray="3 3" />
          <XAxis
            dataKey="hour"
            stroke="#6b7280"
            tick={{ fontSize: 11 }}
            interval={23}
            tickFormatter={(h) => `D${Math.floor(h / 24) + 1}`}
          />
          <YAxis
            yAxisId="price"
            stroke="#34d399"
            tick={{ fontSize: 11 }}
            tickFormatter={(v) => `$${v}`}
            width={50}
          />
          <YAxis
            yAxisId="carbon"
            orientation="right"
            stroke="#fbbf24"
            tick={{ fontSize: 11 }}
            tickFormatter={(v) => `${v}`}
            width={50}
          />
          <Tooltip
            contentStyle={{
              background: "#0a0a0a",
              border: "1px solid #1f1f23",
              borderRadius: 8,
              fontSize: 12,
            }}
            labelFormatter={(h) => `Hour ${h}`}
            formatter={(v: number, name: string) => {
              if (name === "Price") return [`$${v.toFixed(2)}/MWh`, name];
              return [`${v.toFixed(0)} gCO₂/kWh`, name];
            }}
          />
          <Legend wrapperStyle={{ fontSize: 11 }} />
          <Line
            yAxisId="price"
            type="monotone"
            dataKey="price"
            name="Price"
            stroke="#34d399"
            dot={false}
            strokeWidth={1.6}
          />
          <Line
            yAxisId="carbon"
            type="monotone"
            dataKey="carbon"
            name="Carbon"
            stroke="#fbbf24"
            dot={false}
            strokeWidth={1.4}
            strokeOpacity={0.85}
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
