import type {
  OptimizeRequest,
  OptimizeResponse,
  Preset,
  RegionInfo,
} from "./types";

function apiBase(): string {
  // Server-side requests should use the internal docker network address;
  // browser-side requests need the public URL.
  if (typeof window === "undefined") {
    return process.env.API_URL ?? process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000";
  }
  return process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000";
}

async function jsonOrThrow<T>(res: Response): Promise<T> {
  if (!res.ok) {
    const body = await res.text().catch(() => "");
    throw new Error(`API ${res.status}: ${body || res.statusText}`);
  }
  return (await res.json()) as T;
}

export async function fetchPresets(): Promise<Preset[]> {
  const res = await fetch(`${apiBase()}/presets`, { cache: "no-store" });
  const data = await jsonOrThrow<{ presets: Preset[] }>(res);
  return data.presets;
}

export async function fetchRegions(): Promise<RegionInfo[]> {
  const res = await fetch(`${apiBase()}/regions`, { cache: "no-store" });
  const data = await jsonOrThrow<{ regions: RegionInfo[] }>(res);
  return data.regions;
}

export async function postOptimize(req: OptimizeRequest): Promise<OptimizeResponse> {
  const res = await fetch(`${apiBase()}/optimize`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(req),
    cache: "no-store",
  });
  return jsonOrThrow<OptimizeResponse>(res);
}
