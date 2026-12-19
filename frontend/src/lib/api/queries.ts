// React Query hooks over the backend. Every query stays idle until a backend URL is set,
// so pages render their empty states instead of failing requests.
import { useQuery, type QueryKey } from "@tanstack/react-query";

import { api } from "./endpoints";
import { useApiBaseUrl } from "./config";

export const queryKeys = {
  health: ["health"] as const,
  datasets: ["datasets"] as const,
  dataset: (id: string) => ["datasets", id] as const,
  trace: (datasetId: string, roiId: string) => ["datasets", datasetId, "trace", roiId] as const,
  preprocessingRuns: ["preprocessing-runs"] as const,
  models: ["models"] as const,
  modelEvaluation: (id: string) => ["models", id, "evaluation"] as const,
  predictions: ["predictions"] as const,
  reports: ["reports"] as const,
};

function useBackendQuery<T>(key: QueryKey, queryFn: () => Promise<T>, enabled = true) {
  const baseUrl = useApiBaseUrl();
  return useQuery({
    // The base URL is part of the key so switching backends never shows the old one's data.
    queryKey: [baseUrl, ...key],
    queryFn,
    enabled: Boolean(baseUrl) && enabled,
    retry: false,
    staleTime: 15_000,
  });
}

export type ConnectionState = "unconfigured" | "checking" | "online" | "offline";

export function useConnection() {
  const baseUrl = useApiBaseUrl();
  const health = useQuery({
    queryKey: [baseUrl, ...queryKeys.health],
    queryFn: ({ signal }) => api.health(signal),
    enabled: Boolean(baseUrl),
    retry: false,
    refetchInterval: 30_000,
  });
  const state: ConnectionState = !baseUrl
    ? "unconfigured"
    : health.isPending
      ? "checking"
      : health.isSuccess
        ? "online"
        : "offline";
  return { state, baseUrl, health: health.data, error: health.error, recheck: health.refetch };
}

export const useDatasets = () => useBackendQuery(queryKeys.datasets, api.listDatasets);
export const useDataset = (id: string | null) =>
  useBackendQuery(queryKeys.dataset(id ?? ""), () => api.getDataset(id ?? ""), Boolean(id));
export const useTrace = (datasetId: string | null, roiId: string | null) =>
  useBackendQuery(
    queryKeys.trace(datasetId ?? "", roiId ?? ""),
    () => api.getTrace(datasetId ?? "", roiId ?? ""),
    Boolean(datasetId && roiId),
  );
export const usePreprocessingRuns = () =>
  useBackendQuery(queryKeys.preprocessingRuns, api.listPreprocessingRuns);
export const useModels = () => useBackendQuery(queryKeys.models, api.listModels);
export const useModelEvaluation = (id: string | null) =>
  useBackendQuery(
    queryKeys.modelEvaluation(id ?? ""),
    () => api.getModelEvaluation(id ?? ""),
    Boolean(id),
  );
export const usePredictions = () => useBackendQuery(queryKeys.predictions, api.listPredictions);
export const useReports = () => useBackendQuery(queryKeys.reports, api.listReports);
