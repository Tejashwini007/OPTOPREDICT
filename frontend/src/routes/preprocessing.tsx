import { useMutation, useQueryClient } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { ListChecks, Play } from "lucide-react";
import { useState } from "react";

import { DataState } from "@/components/common/data-state";
import { Field, NumberField, SelectField, parseNumber } from "@/components/common/field";
import { PageHeader } from "@/components/common/page-header";
import { Panel } from "@/components/common/panel";
import { RunButton } from "@/components/common/run-button";
import { StatusBadge } from "@/components/common/status-badge";
import { Switch } from "@/components/ui/switch";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { api } from "@/lib/api/endpoints";
import { useDatasets, usePreprocessingRuns } from "@/lib/api/queries";
import type { BaselineMethod, Normalization, PreprocessingConfig } from "@/lib/api/types";
import { formatDate, formatNumber } from "@/lib/format";

export const Route = createFileRoute("/preprocessing")({
  head: () => ({
    meta: [
      { title: "Data Preprocessing — OptoPredict" },
      { name: "description", content: "Configure baseline estimation, neuropil correction, ΔF/F normalisation and trial alignment for NWB recordings." },
      { property: "og:title", content: "Data Preprocessing — OptoPredict" },
      { property: "og:description", content: "Configure baseline estimation, neuropil correction, ΔF/F normalisation and trial alignment for NWB recordings." },
    ],
  }),
  component: PreprocessingPage,
});

const BASELINE: { value: BaselineMethod; label: string }[] = [
  { value: "percentile", label: "Rolling percentile" },
  { value: "pre_stimulus_mean", label: "Pre-stimulus mean" },
  { value: "sliding_window", label: "Sliding window minimum" },
];
const NORMALIZATION: { value: Normalization; label: string }[] = [
  { value: "none", label: "None" },
  { value: "zscore", label: "Z-score" },
  { value: "minmax", label: "Min–max" },
];

// Text state for numeric inputs so fields can be cleared while editing.
const INITIAL = {
  baseline_percentile: "10",
  baseline_window_s: "60",
  neuropil_coefficient: "0.7",
  smoothing_window_frames: "1",
  pre_stimulus_s: "1",
  post_stimulus_s: "5",
};

function PreprocessingPage() {
  const queryClient = useQueryClient();
  const datasets = useDatasets();
  const runs = usePreprocessingRuns();

  const [datasetId, setDatasetId] = useState<string | null>(null);
  const [baseline, setBaseline] = useState<BaselineMethod>("percentile");
  const [normalization, setNormalization] = useState<Normalization>("zscore");
  const [neuropil, setNeuropil] = useState(true);
  const [detrend, setDetrend] = useState(false);
  const [nums, setNums] = useState(INITIAL);
  const setNum = (key: keyof typeof INITIAL) => (value: string) => setNums((n) => ({ ...n, [key]: value }));

  const parsed = Object.fromEntries(
    Object.entries(nums).map(([k, v]) => [k, parseNumber(v)]),
  ) as Record<keyof typeof INITIAL, number | null>;
  const numbersValid = Object.values(parsed).every((v) => v !== null);

  const start = useMutation({
    mutationFn: () => {
      const config: PreprocessingConfig = {
        baseline_method: baseline,
        normalization,
        neuropil_correction: neuropil,
        detrend,
        ...(parsed as Record<keyof typeof INITIAL, number>),
      };
      return api.startPreprocessing(datasetId ?? "", config);
    },
    onSuccess: () => queryClient.invalidateQueries(),
  });

  const datasetOptions = (datasets.data ?? []).map((d) => ({ value: d.id, label: d.name }));

  return (
    <>
      <PageHeader
        eyebrow="Step 02 · Signal"
        title="Data Preprocessing"
        description="Turn raw fluorescence into trial-aligned ΔF/F features. The pipeline runs on the backend; settings below are sent with each run."
      />

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <Panel title="Baseline (F₀) and ΔF/F" description="How resting fluorescence is estimated.">
            <div className="grid gap-4 sm:grid-cols-3">
              <SelectField id="baseline" label="Baseline method" value={baseline} onChange={(v) => setBaseline(v as BaselineMethod)} options={BASELINE} placeholder="Select" />
              <NumberField id="pct" label="Percentile" unit="%" min={0} max={100} step={1} value={nums.baseline_percentile} onChange={setNum("baseline_percentile")} />
              <NumberField id="win" label="Baseline window" unit="s" min={0} step={1} value={nums.baseline_window_s} onChange={setNum("baseline_window_s")} />
            </div>
          </Panel>

          <Panel title="Signal correction" description="Applied before ΔF/F is computed.">
            <div className="grid gap-4 sm:grid-cols-2">
              <Toggle id="neuropil" label="Neuropil correction" hint="Subtract scaled neuropil signal from each ROI." checked={neuropil} onChange={setNeuropil} />
              <NumberField id="coef" label="Neuropil coefficient" min={0} max={1} step={0.05} value={nums.neuropil_coefficient} onChange={setNum("neuropil_coefficient")} />
              <Toggle id="detrend" label="Detrend" hint="Remove slow drift such as photobleaching." checked={detrend} onChange={setDetrend} />
              <NumberField id="smooth" label="Smoothing window" unit="frames" min={1} step={1} hint="1 = no smoothing" value={nums.smoothing_window_frames} onChange={setNum("smoothing_window_frames")} />
            </div>
          </Panel>

          <Panel title="Trial alignment and scaling" description="Window around each stimulation onset.">
            <div className="grid gap-4 sm:grid-cols-3">
              <NumberField id="pre" label="Pre-stimulus" unit="s" min={0} step={0.1} value={nums.pre_stimulus_s} onChange={setNum("pre_stimulus_s")} />
              <NumberField id="post" label="Post-stimulus" unit="s" min={0} step={0.1} value={nums.post_stimulus_s} onChange={setNum("post_stimulus_s")} />
              <SelectField id="norm" label="Normalisation" value={normalization} onChange={(v) => setNormalization(v as Normalization)} options={NORMALIZATION} placeholder="Select" />
            </div>
          </Panel>
        </div>

        <Panel title="Run" description="Starting values are editable conventions, not derived from your data." className="self-start">
          <div className="space-y-5">
            <SelectField
              id="dataset"
              label="Dataset"
              value={datasetId}
              onChange={setDatasetId}
              options={datasetOptions}
              placeholder={datasetOptions.length ? "Select dataset" : "No datasets available"}
            />
            <RunButton
              icon={Play}
              label="Start preprocessing"
              pendingLabel="Submitting…"
              isPending={start.isPending}
              blockedReason={!datasetId ? "Select a dataset first." : !numbersValid ? "Fill in every numeric field." : null}
              error={start.error}
              onRun={() => start.mutate()}
            />
          </div>
        </Panel>
      </div>

      <Panel title="Preprocessing runs" description="History reported by the backend.">
        <DataState
          query={runs}
          isEmpty={(d) => d.length === 0}
          empty={{ icon: ListChecks, title: "No preprocessing runs", description: "Runs you start will be listed here with their sample and feature counts." }}
        >
          {(data) => (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Run</TableHead>
                  <TableHead>Dataset</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Samples</TableHead>
                  <TableHead className="text-right">Features</TableHead>
                  <TableHead className="text-right">Started</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {data.map((r) => (
                  <TableRow key={r.id}>
                    <TableCell className="font-mono text-xs">{r.id}</TableCell>
                    <TableCell className="font-mono text-xs">{r.dataset_id}</TableCell>
                    <TableCell><StatusBadge status={r.status} /></TableCell>
                    <TableCell className="text-right font-mono">{formatNumber(r.n_samples, 0)}</TableCell>
                    <TableCell className="text-right font-mono">{formatNumber(r.n_features, 0)}</TableCell>
                    <TableCell className="text-right text-muted-foreground">{formatDate(r.created_at)}</TableCell>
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

function Toggle({ id, label, hint, checked, onChange }: { id: string; label: string; hint: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <div className="flex items-center justify-between gap-4 rounded-md border bg-surface/60 px-3 py-2.5">
      <Field label={label} htmlFor={id} hint={hint}>
        {null}
      </Field>
      <Switch id={id} checked={checked} onCheckedChange={onChange} />
    </div>
  );
}
