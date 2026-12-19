import { useMutation, useQueryClient } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { BarChart3, Download, FileText, ListTree, ScatterChart } from "lucide-react";
import { useState } from "react";

import { HorizontalBarChart } from "@/components/charts/bar-chart";
import { ChartFrame } from "@/components/charts/chart-frame";
import { ParityChart } from "@/components/charts/parity-chart";
import { DataState } from "@/components/common/data-state";
import { SelectField } from "@/components/common/field";
import { PageHeader } from "@/components/common/page-header";
import { Panel } from "@/components/common/panel";
import { RunButton } from "@/components/common/run-button";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { getApiBaseUrl } from "@/lib/api/config";
import { api } from "@/lib/api/endpoints";
import { useModelEvaluation, useModels, useReports } from "@/lib/api/queries";
import type { ModelMetrics } from "@/lib/api/types";
import { formatDate } from "@/lib/format";
import { algorithmSpec } from "@/lib/ml/algorithms";

export const Route = createFileRoute("/analytics")({
  head: () => ({
    meta: [
      { title: "Scientific Analytics & Reports — OptoPredict" },
      { name: "description", content: "Compare model performance, inspect observed versus predicted ΔF/F and feature importances, and export reports." },
      { property: "og:title", content: "Scientific Analytics & Reports — OptoPredict" },
      { property: "og:description", content: "Compare model performance, inspect observed versus predicted ΔF/F and feature importances, and export reports." },
    ],
  }),
  component: AnalyticsPage,
});

const METRICS: { value: keyof ModelMetrics; label: string }[] = [
  { value: "r2", label: "R² (higher is better)" },
  { value: "rmse", label: "RMSE (lower is better)" },
  { value: "mae", label: "MAE (lower is better)" },
];

function AnalyticsPage() {
  const queryClient = useQueryClient();
  const models = useModels();
  const reports = useReports();
  const [metric, setMetric] = useState<keyof ModelMetrics>("r2");
  const [modelId, setModelId] = useState<string | null>(null);
  const [title, setTitle] = useState("");
  const evaluation = useModelEvaluation(modelId);

  const completed = (models.data ?? []).filter((m) => m.status === "completed");
  const modelLabel = (m: (typeof completed)[number]) => m.name ?? `${algorithmSpec(m.algorithm).name} · ${m.id}`;
  const comparison = completed.flatMap((m) => {
    const value = m.metrics?.[metric];
    return typeof value === "number" ? [{ label: modelLabel(m), value }] : [];
  });
  const selected = completed.find((m) => m.id === modelId);
  const importances = (selected?.feature_importances ?? [])
    .slice()
    .sort((a, b) => b.importance - a.importance)
    .slice(0, 12)
    .map((f) => ({ label: f.feature, value: f.importance }));

  const createReport = useMutation({
    mutationFn: () => api.createReport({ title: title.trim(), model_ids: completed.map((m) => m.id), format: "pdf" }),
    onSuccess: () => {
      setTitle("");
      return queryClient.invalidateQueries();
    },
  });

  return (
    <>
      <PageHeader
        eyebrow="Step 05 · Evaluation"
        title="Scientific Analytics & Reports"
        description="Compare models on held-out data, inspect fit quality and feature contributions, and export results for publication."
      />

      <Panel
        title="Model comparison"
        description="Test-set metric for every completed model."
        actions={
          <div className="w-56">
            <SelectField id="metric" label="Metric" value={metric} onChange={(v) => setMetric(v as keyof ModelMetrics)} options={METRICS} placeholder="Metric" />
          </div>
        }
      >
        {comparison.length > 0 ? (
          <HorizontalBarChart data={comparison} valueName={metric.toUpperCase()} />
        ) : (
          <ChartFrame
            xLabel={METRICS.find((m) => m.value === metric)?.label ?? ""}
            yLabel="Model"
            icon={BarChart3}
            title="No model metrics available"
            description="Scores appear once the backend reports metrics for a trained model."
          />
        )}
      </Panel>

      <div className="grid gap-6 lg:grid-cols-2">
        <Panel
          title="Observed vs. predicted"
          description="Test-set parity plot; the dashed line is perfect agreement."
          actions={
            <div className="w-56">
              <SelectField
                id="eval-model"
                label="Model"
                value={modelId}
                onChange={setModelId}
                options={completed.map((m) => ({ value: m.id, label: modelLabel(m) }))}
                placeholder={completed.length ? "Select model" : "No trained models"}
              />
            </div>
          }
        >
          {evaluation.data && evaluation.data.observed.length > 0 ? (
            <ParityChart observed={evaluation.data.observed} predicted={evaluation.data.predicted} />
          ) : (
            <ChartFrame
              className="h-80"
              xLabel="Observed ΔF/F"
              yLabel="Predicted ΔF/F"
              icon={ScatterChart}
              title={evaluation.isLoading ? "Loading evaluation…" : evaluation.error ? "Evaluation request failed" : "No evaluation loaded"}
              description={evaluation.error?.message ?? "Select a trained model to plot its test-set predictions."}
            />
          )}
        </Panel>

        <Panel title="Feature importance" description="Reported by tree-based models (Random Forest, Gradient Boosting).">
          {importances.length > 0 ? (
            <HorizontalBarChart data={importances} valueName="Importance" />
          ) : (
            <ChartFrame
              className="h-80"
              xLabel="Importance"
              yLabel="Feature"
              icon={ListTree}
              title="No feature importances"
              description={selected ? "This model did not report feature importances." : "Select a trained model on the left to see which inputs drive its predictions."}
            />
          )}
        </Panel>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <Panel title="Generate report" description="PDF summary of all completed models." className="self-start">
          <div className="space-y-4">
            <Input placeholder="Report title" value={title} onChange={(e) => setTitle(e.target.value)} aria-label="Report title" />
            <RunButton
              icon={FileText}
              label="Generate report"
              pendingLabel="Generating…"
              isPending={createReport.isPending}
              blockedReason={completed.length === 0 ? "Train at least one model first." : !title.trim() ? "Enter a report title." : null}
              error={createReport.error}
              onRun={() => createReport.mutate()}
            />
          </div>
        </Panel>

        <Panel title="Reports" description="Generated by the backend." className="lg:col-span-2">
          <DataState
            query={reports}
            isEmpty={(d) => d.length === 0}
            empty={{ icon: FileText, title: "No reports generated", description: "Reports you generate will be available to download here." }}
          >
            {(data) => (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Title</TableHead>
                    <TableHead>Format</TableHead>
                    <TableHead>Created</TableHead>
                    <TableHead className="text-right">File</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {data.map((r) => (
                    <TableRow key={r.id}>
                      <TableCell>{r.title}</TableCell>
                      <TableCell className="font-mono text-xs uppercase">{r.format}</TableCell>
                      <TableCell className="text-muted-foreground">{formatDate(r.created_at)}</TableCell>
                      <TableCell className="text-right">
                        <Button asChild variant="outline" size="sm">
                          <a href={new URL(r.download_url, `${getApiBaseUrl() ?? ""}/`).toString()} target="_blank" rel="noreferrer">
                            <Download /> Download
                          </a>
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </DataState>
        </Panel>
      </div>
    </>
  );
}
