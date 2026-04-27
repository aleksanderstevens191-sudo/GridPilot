import Dashboard from "@/components/Dashboard";
import Header from "@/components/Header";
import { fetchPresets, fetchRegions } from "@/lib/api";
import type { Preset, RegionInfo } from "@/lib/types";

export const dynamic = "force-dynamic";

export default async function Page() {
  let presets: Preset[] = [];
  let regions: RegionInfo[] = [];
  let bootError: string | null = null;
  try {
    [presets, regions] = await Promise.all([fetchPresets(), fetchRegions()]);
  } catch (e) {
    bootError = e instanceof Error ? e.message : String(e);
  }

  return (
    <main className="mx-auto w-full max-w-[1400px] px-6 py-8">
      <Header />
      {bootError ? (
        <div className="panel p-6 mt-8 border-danger/40">
          <h2 className="text-lg font-semibold text-danger">API unreachable</h2>
          <p className="text-sm text-gray-400 mt-2">
            Could not reach the optimizer service. Make sure the API is running:
          </p>
          <pre className="mt-3 bg-black/40 p-3 rounded-md text-xs overflow-x-auto">
            {`docker compose up
# or
cd apps/api && uvicorn main:app --reload`}
          </pre>
          <p className="text-xs text-muted mt-3">{bootError}</p>
        </div>
      ) : (
        <Dashboard initialPresets={presets} regions={regions} />
      )}
    </main>
  );
}
