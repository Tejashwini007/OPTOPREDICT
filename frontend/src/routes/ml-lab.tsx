import { useMutation, useQueryClient } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { FlaskConical, Play } from "lucide-react";
import { useState } from "react";

import { DataState } from "@/components/common/data-state";
import { NumberField, SelectField, parseNumber } from "@/components/common/field";
import { PageHeader } from "@/components/common/page-header";
import { Panel } from "@/components/common/panel";
import { RunButton } from "@/components/common/run-button";
import { StatusBadge } from "@/components/common/status-badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { api } from "@/lib/api/endpoints";
import { useModels, usePreprocessingRuns } from "@/lib/api/queries";
import type { Algorithm, HyperparameterValue } from "@/lib/api/types";
import { formatDate, formatNumber } from "@/lib/format";
import { ALGORITHMS, algorithmSpec, defaultHyperparameters } from "@/lib/ml/algorithms";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/ml-lab")({
  head: () => ({
    meta: [
      { title: "ML Lab — OptoPredict" },
      { name: "description", content: "Train and tune Random Forest, SVR and Gradient Boosting regressors on preprocessed ΔF/F features." },
      { property: "og:title", content: "ML Lab — OptoPredict" },
      { property: "og:description", content: "Train and tune Random Forest, SVR and Gradient Boosting regressors on preprocessed ΔF/F features." },
    ],
  }),
  component: MlLabPage,
});

type FormValues = Record<string, string>;
const toForm = (id: Algorithm): FormValues =>
  Object.fromEntries(Object.entries(defaultHyperparameters(id)).map(([k, v]) => [k, v === null ? "" : String(v)]));

function MlLabPage() {
  const queryClient = useQueryClient();
  const runs = usePreprocessingRuns();
  const models = useModels();

  const [algorithm, setAlgorithm] = useState<Algorithm>("random_forest");
  const [params, setParams] = useState<Record<Algorithm, FormValues>>({
    random_forest: toForm("random_forest"),
    svr: toForm("svr"),
    gradient_boosting: toForm("gradient_boosting"),
  });
  const [runId, setRunId] = useState<string | null>(null);
  const [testSize, setTestSize] = useState("0.2");
  const [cvFolds, setCvFolds] = useState("5");
  const [seed, setSeed] = useState("42");

  const spec = algorithmSpec(algorithm);
  const values = params[algorithm];
  const setParam = (key: string, value: string) =>
    setParams((p) => ({ ...p, [algorithm]: { ...p[algorithm], [key]: value } }));

  // Convert form text into the payload; null result = a required field is empty or invalid.
  const hyperparameters: Record<string, HyperparameterValue> = {};
  let paramsValid = true;
  for (const h of spec.hyperparameters) {
    const raw = values[h.key] ?? "";
    if (h.kind === "select") hyperparameters[h.key] = raw;
    else {
      const n = parseNumber(raw);
      if (n === null && !h.nullable) paramsValid = false;
      hyperparameters[h.key] = n;
    }
  }
  const split = { test: parseNumber(testSize), folds: parseNumber(cvFolds), seed: parseNumber(seed) };
  const splitValid =
    split.test !== null && split.test > 0 && split.test < 1 && split.folds !== null && split.folds >= 2 && split.seed !== null;

  const train = useMutation({
    mutationFn: () =>
      api.trainModel({
        preprocessing_run_id: runId ?? "",
        algorithm,
        hyperparameters,
        test_size: split.test ?? 0,
        cv_folds: split.folds ?? 0,
        random_seed: split.seed ?? 0,
      }),
    onSuccess: () => queryClient.invalidateQueries(),
  });

  const runOptions = (runs.data ?? [])
    .filter((r) => r.status === "completed")
    .map((r) => ({ value: r.id, label: `${r.id} · ${r.dataset_id}` }));

  return (
    <>
      <PageHeader
        eyebrow="Step 03 · Modelling"
        title="ML Lab"
        description="Train regression models that map stimulation parameters and baseline activity to the evoked ΔF/F response. Training runs in scikit-learn on the backend."
      />

      <div className="grid gap-3 md:grid-cols-3">
        {ALGORITHMS.map((a) => (
          <button
            key={a.id}
            type="button"
            onClick={() => setAlgorithm(a.id)}
            aria-pressed={algorithm === a.id}
            className={cn(
              "panel p-4 text-left transition-colors hover:border-primary/40",
              algorithm === a.id && "border-primary/60 shadow-(--shadow-glow)",
            )}
          >
            <span className="block text-sm font-semibold text-foreground">{a.name}</span>
            <span className="mt-1 block truncate font-mono text-[11px] text-primary">{a.estimator}</span>
            <span className="mt-2 block text-xs leading-relaxed text-muted-foreground">{a.summary}</span>
          </button>
        ))}
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <Panel title={`${spec.name} hyperparameters`} description="Starting values are scikit-learn defaults." className="lg:col-span-2">
          <div className="grid gap-4 sm:grid-cols-2">
            {spec.hyperparameters.map((h) =>
              h.kind === "select" ? (
                <SelectField
                  key={h.key}
                  id={h.key}
                  label={h.label}
                  value={values[h.key] ?? h.default}
                  onChange={(v) => setParam(h.key, v)}
                  options={h.options.map((o) => ({ value: o, label: o }))}
                  placeholder="Select"
                />
              ) : (
                <NumberField
                  key={h.key}
                  id={h.key}
                  label={h.label}
                  value={values[h.key] ?? ""}
                  onChange={(v) => setParam(h.key, v)}
                  min={h.min}
                  step={h.step}
                  {...(h.max !== undefined ? { max: h.max } : {})}
                  {...(h.hint ? { hint: h.hint } : {})}
                />
              ),
            )}
          </div>
        </Panel>

        <Panel title="Training setup" description="Data split and validation." className="self-start">
          <div className="space-y-4">
            <SelectField
              id="run"
              label="Preprocessed feature set"
              value={runId}
              onChange={setRunId}
              options={runOptions}
              placeholder={runOptions.length ? "Select run" : "No completed runs"}
            />
            <div className="grid grid-cols-3 gap-3">
              <NumberField id="test" label="Test size" min={0.05} max={0.95} step={0.05} value={testSize} onChange={setTestSize} />
              <NumberField id="cv" label="CV folds" min={2} step={1} value={cvFolds} onChange={setCvFolds} />
              <NumberField id="seed" label="Seed" min={0} step={1} value={seed} onChange={setSeed} />
            </div>
            <RunButton
              icon={Play}
              label={`Train ${spec.name}`}
              pendingLabel="Submitting…"
              isPending={train.isPending}
              blockedReason={
                !runId
                  ? "Select a preprocessed feature set first."
                  : !paramsValid
                    ? "Fill in every hyperparameter."
                    : !splitValid
                      ? "Test size must be between 0 and 1, with at least 2 folds."
                      : null
              }
              error={train.error}
              onRun={() => train.mutate()}
            />
          </div>
        </Panel>
      </div>

      <Panel title="Trained models" description="Metrics are computed by the backend on the held-out test set.">
        <DataState
          query={models}
          isEmpty={(d) => d.length === 0}
          empty={{ icon: FlaskConical, title: "No models trained yet", description: "Models and their R², RMSE and MAE will be listed here after training." }}
        >
          {(data) => (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Model</TableHead>
                  <TableHead>Algorithm</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">R²</TableHead>
                  <TableHead className="text-right">RMSE</TableHead>
                  <TableHead className="text-right">MAE</TableHead>
                  <TableHead className="text-right">Trained</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {data.map((m) => (
                  <TableRow key={m.id}>
                    <TableCell className="font-mono text-xs">{m.name ?? m.id}</TableCell>
                    <TableCell>{algorithmSpec(m.algorithm).name}</TableCell>
                    <TableCell><StatusBadge status={m.status} /></TableCell>
                    <TableCell className="text-right font-mono">{formatNumber(m.metrics?.r2)}</TableCell>
                    <TableCell className="text-right font-mono">{formatNumber(m.metrics?.rmse)}</TableCell>
                    <TableCell className="text-right font-mono">{formatNumber(m.metrics?.mae)}</TableCell>
                    <TableCell className="text-right text-muted-foreground">{formatDate(m.created_at)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </DataState>
      </Panel>
    </>
  );
}
