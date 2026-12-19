// Request/response shapes shared with the FastAPI backend (snake_case, matching pydantic models).
// Keep this file in sync with docs/api-contract.md.

export interface HealthStatus {
  status: string;
  version?: string;
}

export interface DatasetSummary {
  id: string;
  name: string;
  session_id?: string | null;
  subject_id?: string | null;
  n_rois?: number | null;
  n_trials?: number | null;
  sampling_rate_hz?: number | null;
  duration_s?: number | null;
  size_bytes?: number | null;
  uploaded_at?: string | null;
}

export interface StimulationEpoch {
  start_s: number;
  stop_s: number;
  wavelength_nm?: number | null;
  power_mw?: number | null;
  frequency_hz?: number | null;
  pulse_width_ms?: number | null;
}

export interface RoiInfo {
  id: string;
  label?: string | null;
}

export interface DatasetDetail extends DatasetSummary {
  description?: string | null;
  indicator?: string | null;
  opsin?: string | null;
  brain_region?: string | null;
  rois: RoiInfo[];
  stimulation_epochs: StimulationEpoch[];
}

export interface Trace {
  roi_id: string;
  time_s: number[];
  dff: number[];
}

export type BaselineMethod = "percentile" | "pre_stimulus_mean" | "sliding_window";
export type Normalization = "none" | "zscore" | "minmax";

export interface PreprocessingConfig {
  baseline_method: BaselineMethod;
  baseline_percentile: number;
  baseline_window_s: number;
  neuropil_correction: boolean;
  neuropil_coefficient: number;
  detrend: boolean;
  smoothing_window_frames: number;
  normalization: Normalization;
  pre_stimulus_s: number;
  post_stimulus_s: number;
}

export type RunStatus = "queued" | "running" | "completed" | "failed";

export interface PreprocessingRun {
  id: string;
  dataset_id: string;
  status: RunStatus;
  created_at: string;
  config: PreprocessingConfig;
  n_samples?: number | null;
  n_features?: number | null;
  error?: string | null;
}

export type Algorithm = "random_forest" | "svr" | "gradient_boosting";
export type HyperparameterValue = number | string | null;

export interface TrainRequest {
  preprocessing_run_id: string;
  algorithm: Algorithm;
  hyperparameters: Record<string, HyperparameterValue>;
  test_size: number;
  cv_folds: number;
  random_seed: number;
}

export interface ModelMetrics {
  r2?: number | null;
  rmse?: number | null;
  mae?: number | null;
}

export interface FeatureImportance {
  feature: string;
  importance: number;
}

export interface TrainedModel {
  id: string;
  name?: string | null;
  algorithm: Algorithm;
  status: RunStatus;
  created_at: string;
  preprocessing_run_id: string;
  hyperparameters: Record<string, HyperparameterValue>;
  metrics?: ModelMetrics | null;
  feature_importances?: FeatureImportance[] | null;
  error?: string | null;
}

export interface ModelEvaluation {
  model_id: string;
  observed: number[];
  predicted: number[];
}

export interface StimulationParams {
  wavelength_nm: number;
  power_mw: number;
  frequency_hz: number;
  pulse_width_ms: number;
  duration_s: number;
}

export interface PredictionRequest {
  model_id: string;
  stimulation: StimulationParams;
  roi_id?: string;
}

export interface Prediction {
  id: string;
  model_id: string;
  created_at: string;
  stimulation: StimulationParams;
  time_s: number[];
  predicted_dff: number[];
  lower?: number[] | null;
  upper?: number[] | null;
  peak_dff?: number | null;
  time_to_peak_s?: number | null;
}

export interface Report {
  id: string;
  title: string;
  created_at: string;
  format: "pdf" | "html" | "csv";
  download_url: string;
}

export interface ReportRequest {
  title: string;
  model_ids: string[];
  format: Report["format"];
}
