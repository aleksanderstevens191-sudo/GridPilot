export type Region = "ERCOT" | "CAISO" | "PJM";

export interface Workload {
  id: string;
  name: string;
  gpus_required: number;
  hours_required: number;
  earliest_start_hour: number;
  deadline_hour: number;
  priority: number;
  flexible: boolean;
}

export interface OptimizeRequest {
  region: Region;
  capacity_gpus: number;
  horizon_hours: number;
  alpha_cost: number;
  beta_carbon: number;
  workloads: Workload[];
}

export interface HourlyAssignment {
  hour: number;
  gpus: number;
}

export interface JobSchedule {
  job_id: string;
  name: string;
  assignments: HourlyAssignment[];
  start_hour: number;
  end_hour: number;
}

export interface GridSeries {
  region: Region;
  hours: number[];
  price_usd_mwh: number[];
  carbon_g_kwh: number[];
}

export interface ScheduleStats {
  total_cost_usd: number;
  total_carbon_kg: number;
  sla_violations: number;
  peak_utilization_pct: number;
}

export interface Explanation {
  job_id: string;
  name: string;
  summary: string;
  baseline_avg_price: number;
  optimized_avg_price: number;
  baseline_avg_carbon: number;
  optimized_avg_carbon: number;
  deadline_slack_hours: number;
}

export interface OptimizeResponse {
  region: Region;
  grid: GridSeries;
  capacity_gpus: number;
  baseline: JobSchedule[];
  optimized: JobSchedule[];
  baseline_stats: ScheduleStats;
  optimized_stats: ScheduleStats;
  explanations: Explanation[];
  solver_status: string;
  solver_runtime_ms: number;
}

export interface Preset {
  id: string;
  title: string;
  description: string;
  capacity_gpus: number;
  horizon_hours: number;
  alpha_cost: number;
  beta_carbon: number;
  workloads: Workload[];
}

export interface RegionInfo {
  code: Region;
  name: string;
  blurb: string;
}
