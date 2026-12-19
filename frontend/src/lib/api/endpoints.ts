// One function per backend endpoint. Paths are documented in docs/api-contract.md.
import { apiRequest } from "./client";
import type {
  DatasetDetail,
  DatasetSummary,
  HealthStatus,
  ModelEvaluation,
  Prediction,
  PredictionRequest,
  PreprocessingConfig,
  PreprocessingRun,
  Report,
  ReportRequest,
  Trace,
  TrainRequest,
  TrainedModel,
} from "./types";

export const API_ENDPOINTS = [
  { method: "GET", path: "/health", purpose: "Connection check" },
  { method: "GET", path: "/datasets", purpose: "List uploaded NWB datasets" },
  { method: "POST", path: "/datasets", purpose: "Upload an NWB file (multipart field: file)" },
  { method: "GET", path: "/datasets/{id}", purpose: "Dataset metadata, ROIs, stimulation epochs" },
  { method: "DELETE", path: "/datasets/{id}", purpose: "Remove a dataset" },
  { method: "GET", path: "/datasets/{id}/traces/{roi_id}", purpose: "ΔF/F trace for one ROI" },
  { method: "GET", path: "/preprocessing/runs", purpose: "List preprocessing runs" },
  { method: "POST", path: "/preprocessing/runs", purpose: "Start a preprocessing run" },
  { method: "GET", path: "/models", purpose: "List trained models with metrics" },
  { method: "POST", path: "/models/train", purpose: "Train a model" },
  { method: "GET", path: "/models/{id}/evaluation", purpose: "Observed vs. predicted on test set" },
  { method: "GET", path: "/predictions", purpose: "List saved predictions" },
  { method: "POST", path: "/predictions", purpose: "Predict a ΔF/F response" },
  { method: "GET", path: "/reports", purpose: "List generated reports" },
  { method: "POST", path: "/reports", purpose: "Generate a report" },
] as const;

export const api = {
  health: (signal?: AbortSignal) =>
    apiRequest<HealthStatus>("/health", signal ? { signal } : {}),

  listDatasets: () => apiRequest<DatasetSummary[]>("/datasets"),
  getDataset: (id: string) => apiRequest<DatasetDetail>(`/datasets/${encodeURIComponent(id)}`),
  uploadDataset: (file: File) => {
    const body = new FormData();
    body.append("file", file);
    return apiRequest<DatasetSummary>("/datasets", { method: "POST", body });
  },
  deleteDataset: (id: string) =>
    apiRequest<void>(`/datasets/${encodeURIComponent(id)}`, { method: "DELETE" }),
  getTrace: (datasetId: string, roiId: string) =>
    apiRequest<Trace>(
      `/datasets/${encodeURIComponent(datasetId)}/traces/${encodeURIComponent(roiId)}`,
    ),

  listPreprocessingRuns: () => apiRequest<PreprocessingRun[]>("/preprocessing/runs"),
  startPreprocessing: (dataset_id: string, config: PreprocessingConfig) =>
    apiRequest<PreprocessingRun>("/preprocessing/runs", {
      method: "POST",
      body: { dataset_id, config },
    }),

  listModels: () => apiRequest<TrainedModel[]>("/models"),
  trainModel: (body: TrainRequest) =>
    apiRequest<TrainedModel>("/models/train", { method: "POST", body }),
  getModelEvaluation: (id: string) =>
    apiRequest<ModelEvaluation>(`/models/${encodeURIComponent(id)}/evaluation`),

  listPredictions: () => apiRequest<Prediction[]>("/predictions"),
  predict: (body: PredictionRequest) =>
    apiRequest<Prediction>("/predictions", { method: "POST", body }),

  listReports: () => apiRequest<Report[]>("/reports"),
  createReport: (body: ReportRequest) => apiRequest<Report>("/reports", { method: "POST", body }),
};
