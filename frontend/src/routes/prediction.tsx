import { useMutation, useQueryClient } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { Activity, History, Zap } from "lucide-react";
import { useState } from "react";

import { ChartFrame } from "@/components/charts/chart-frame";
import { TraceChart } from "@/components/charts/trace-chart";
import { DataState } from "@/components/common/data-state";
import { NumberField, SelectField, parseNumber } from "@/components/common/field";
import { PageHeader } from "@/components/common/page-header";
import { Panel } from "@/components/common/panel";
import { RunButton } from "@/components/common/run-button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { api } from "@/lib/api/endpoints";
import { useModels, usePredictions } from "@/lib/api/queries";
import type { Prediction, StimulationParams } from "@/lib/api/types";
import { formatDate, formatNumber } from "@/lib/format";
import { algorithmSpec } from "@/lib/ml/algorithms";

export const Route = createFileRoute("/prediction")({
  head: () => ({
    meta: [
      { title: "Response Prediction — OptoPredict" },
      { name: "description", content: "Predict the ΔF/F fluorescence response of neurons to a chosen optogenetic stimulation protocol." },
      { property: "og:title", content: "Response Prediction — OptoPredict" },
      { property: "og:description", content: "Predict the ΔF/F fluorescence response of neurons to a chosen optogenetic stimulation protocol." },
    ],
  }),
  component: PredictionPage,
});

const FIELDS: { key: keyof StimulationParams; label: string; unit: string; step: number }[] = [
  { key: "wavelength_nm", label: "Wavelength", unit: "nm", step: 1 },
  { key: "power_mw", label: "Light power", unit: "mW", step: 0.1 },
  { key: "frequency_hz", label: "Pulse frequency", unit: "Hz", step: 1 },
  { key: "pulse_width_ms", label: "Pulse width", unit: "ms", step: 0.5 },
  { key: "duration_s", label: "Train duration", unit: "s", step: 0.1 },
];
// Protocol fields start empty: the stimulation protocol is the researcher's to define.
const EMPTY_FORM: Record<keyof StimulationParams, string> = {
  wavelength_nm: "",
  power_mw: "",
  frequency_hz: "",
  pulse_width_ms: "",
  duration_s: "",
};

function PredictionPage() {
  const queryClient = useQueryClient();
  const models = useModels();
  const history = usePredictions();
  const [modelId, setModelId] = useState<string | null>(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [result, setResult] = useState<Prediction | null>(null);

  const parsed = Object.fromEntries(FIELDS.map((f) => [f.key, parseNumber(form[f.key])])) as Record<
    keyof StimulationParams,
    number | null
  >;
  const complete = Object.values(parsed).every((v) => v !== null && v > 0);

  const predict = useMutation({
    mutationFn: () => api.predict({ model_id: modelId ?? "", stimulation: parsed as StimulationParams }),
    onSuccess: (p) => {
      setResult(p);
      return queryClient.invalidateQueries();
    },
  });

  const modelOptions = (models.data ?? [])
    .filter((m) => m.status === "completed")
    .map((m) => ({ value: m.id, label: `${m.name ?? m.id} · ${algorithmSpec(m.algorithm).name}` }));

  return (
    <>
      <PageHeader
        eyebrow="Step 04 · Inference"
        title="Response Prediction"
        description="Define an optogenetic stimulation protocol and let a trained model predict the evoked fluorescence response."
      />

      <div className="grid gap-6 lg:grid-cols-3">
        <Panel title="Stimulation protocol" description="All fields are required." className="self-start">
          <div className="space-y-4">
            <SelectField
              id="model"
              label="Model"
              value={modelId}
              onChange={setModelId}
              options={modelOptions}
              placeholder={modelOptions.length ? "Select model" : "No trained models"}
            />
            <div className="grid grid-cols-2 gap-3">
              {FIELDS.map((f) => (
                <NumberField
                  key={f.key}
                  id={f.key}
                  label={f.label}
                  unit={f.unit}
                  min={0}
                  step={f.step}
                  value={form[f.key]}
                  onChange={(v) => setForm((s) => ({ ...s, [f.key]: v }))}
                />
              ))}
            </div>
            <RunButton
              icon={Zap}
              label="Predict response"
              pendingLabel="Predicting…"
              isPending={predict.isPending}
              blockedReason={!modelId ? "Select a trained model first." : !complete ? "Enter every protocol parameter." : null}
              error={predict.error}
              onRun={() => predict.mutate()}
            />
          </div>
        </Panel>

        <Panel title="Predicted ΔF/F response" description="Model output over time; the band shows the model's interval when provided." className="lg:col-span-2">
          {result && result.time_s.length > 0 ? (
            <>
              <TraceChart
                time={result.time_s}
                values={result.predicted_dff}
                lower={result.lower ?? null}
                upper={result.upper ?? null}
                seriesName="Predicted ΔF/F"
                epochs={[{ start_s: 0, stop_s: result.stimulation.duration_s }]}
              />
              <dl className="mt-4 grid grid-cols-2 gap-4 border-t pt-4">
                <Readout label="Peak ΔF/F" value={formatNumber(result.peak_dff)} />
                <Readout label="Time to peak" value={`${formatNumber(result.time_to_peak_s)} s`} />
              </dl>
            </>
          ) : (
            <ChartFrame
              xLabel="Time from stimulation onset (s)"
              yLabel="Predicted ΔF/F"
              icon={Activity}
              title="No prediction yet"
              description="Choose a trained model, enter a protocol and run a prediction to plot the response."
            />
          )}
        </Panel>
      </div>

      <Panel title="Prediction history" description="Previous predictions stored on the backend.">
        <DataState
          query={history}
          isEmpty={(d) => d.length === 0}
          empty={{ icon: History, title: "No predictions recorded", description: "Each prediction you run is saved here for comparison." }}
        >
          {(data) => (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Model</TableHead>
                  <TableHead className="text-right">λ (nm)</TableHead>
                  <TableHead className="text-right">Power (mW)</TableHead>
                  <TableHead className="text-right">Freq (Hz)</TableHead>
                  <TableHead className="text-right">Peak ΔF/F</TableHead>
                  <TableHead className="text-right">Created</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {data.map((p) => (
                  <TableRow key={p.id} className="cursor-pointer" onClick={() => setResult(p)}>
                    <TableCell className="font-mono text-xs">{p.model_id}</TableCell>
                    <TableCell className="text-right font-mono">{formatNumber(p.stimulation.wavelength_nm)}</TableCell>
                    <TableCell className="text-right font-mono">{formatNumber(p.stimulation.power_mw)}</TableCell>
                    <TableCell className="text-right font-mono">{formatNumber(p.stimulation.frequency_hz)}</TableCell>
                    <TableCell className="text-right font-mono">{formatNumber(p.peak_dff)}</TableCell>
                    <TableCell className="text-right text-muted-foreground">{formatDate(p.created_at)}</TableCell>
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

function Readout({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="eyebrow">{label}</dt>
      <dd className="mt-1 font-mono text-xl text-foreground">{value}</dd>
    </div>
  );
}
