import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function fmtUsd(n: number): string {
  if (Math.abs(n) >= 10_000) return `$${(n / 1000).toFixed(1)}k`;
  return `$${n.toFixed(2)}`;
}

export function fmtKg(n: number): string {
  if (Math.abs(n) >= 1000) return `${(n / 1000).toFixed(2)} t`;
  return `${n.toFixed(0)} kg`;
}

export function pct(part: number, total: number): number {
  if (total <= 0) return 0;
  return ((total - part) / total) * 100;
}

export function clampHour(h: number, max: number = 168): number {
  return Math.max(0, Math.min(max, Math.floor(h)));
}
