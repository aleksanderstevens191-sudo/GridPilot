import { Zap } from "lucide-react";

export default function Header() {
  return (
    <header className="flex items-center justify-between border-b border-border pb-6">
      <div className="flex items-center gap-3">
        <div className="size-9 rounded-lg bg-accent/15 border border-accent/30 grid place-items-center">
          <Zap className="size-5 text-accent" />
        </div>
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-xl font-semibold tracking-tight text-white">
              GridPilot
            </h1>
            <span className="chip border-accent/30 text-accent bg-accent/10">
              Fluxera prototype
            </span>
          </div>
          <p className="text-sm text-gray-400">
            Energy-aware scheduling for flexible AI workloads.
          </p>
        </div>
      </div>
      <div className="text-xs text-muted hidden sm:block">
        Sample data — modeled on public ERCOT / CAISO / PJM patterns. Not real-time.
      </div>
    </header>
  );
}
