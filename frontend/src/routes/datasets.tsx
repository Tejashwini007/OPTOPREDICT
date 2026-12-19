import { useMutation, useQueryClient } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { Database, FileSearch, LineChart, Loader2, Upload } from "lucide-react";
import { useRef, useState } from "react";

import { ChartFrame } from "@/components/charts/chart-frame";
import { TraceChart } from "@/components/charts/trace-chart";
import { DataState } from "@/components/common/data-state";
import { SelectField } from "@/components/common/field";
import { PageHeader } from "@/components/common/page-header";
import { Panel } from "@/components/common/panel";
import { Button } from "@/components/ui/button";
import { api } from "@/lib/api/endpoints";
import { useConnection, useDataset, useDatasets, useTrace } from "@/lib/api/queries";
import { formatBytes, formatDate, formatNumber } from "@/lib/format";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/datasets")({
  head: () => ({
    meta: [
      { title: "NWB Dataset Explorer — OptoPredict" },
      { name: "description", content: "Upload Neurodata Without Borders files and inspect sessions, ROIs, stimulation epochs and ΔF/F traces." },
      { property: "og:title", content: "NWB Dataset Explorer — OptoPredict" },
      { property: "og:description", content: "Upload Neurodata Without Borders files and inspect sessions, ROIs, stimulation epochs and ΔF/F traces." },
    ],
  }),
  component: DatasetsPage,
});

function DatasetsPage() {
  const queryClient = useQueryClient();
  const { state } = useConnection();
  const datasets = useDatasets();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [roiId, setRoiId] = useState<string | null>(null);
  const detail = useDataset(selectedId);
  const trace = useTrace(selectedId, roiId);
  const fileInput = useRef<HTMLInputElement>(null);

  const upload = useMutation({
    mutationFn: api.uploadDataset,
    onSuccess: (created) => {
      setSelectedId(created.id);
      setRoiId(null);
      return queryClient.invalidateQueries();
    },
  });

  return (
    <>
      <PageHeader
        eyebrow="Step 01 · Data"
        title="NWB Dataset Explorer"
        description="Upload Neurodata Without Borders (.nwb) recordings and inspect their sessions, ROIs, stimulation epochs and fluorescence traces."
        actions={
          <>
            <input
              ref={fileInput}
              type="file"
              accept=".nwb"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) upload.mutate(file);
                e.target.value = "";
              }}
            />
            <Button variant="glow" disabled={state !== "online" || upload.isPending} onClick={() => fileInput.current?.click()}>
              {upload.isPending ? <Loader2 className="animate-spin" /> : <Upload />}
              {upload.isPending ? "Uploading…" : "Upload NWB file"}
            </Button>
          </>
        }
      />
      {upload.error ? <p className="text-sm text-destructive">{upload.error.message}</p> : null}

      <div className="grid gap-6 lg:grid-cols-5">
        <Panel title="Datasets" description="Files stored on the backend." className="lg:col-span-2" bodyClassName="p-3">
          <DataState
            query={datasets}
            isEmpty={(d) => d.length === 0}
            empty={{
              icon: Database,
              title: "No datasets uploaded",
              description: "Upload an .nwb file to begin. Files are parsed by the backend.",
            }}
          >
            {(data) => (
              <ul className="space-y-1">
                {data.map((d) => (
                  <li key={d.id}>
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedId(d.id);
                        setRoiId(null);
                      }}
                      className={cn(
                        "w-full rounded-md border border-transparent px-3 py-2.5 text-left transition-colors hover:bg-accent/50",
                        selectedId === d.id && "border-primary/40 bg-accent/60",
                      )}
                    >
                      <span className="block truncate text-sm font-medium text-foreground">{d.name}</span>
                      <span className="mt-0.5 block font-mono text-[11px] text-muted-foreground">
                        {formatNumber(d.n_rois, 0)} ROIs · {formatNumber(d.n_trials, 0)} trials · {formatBytes(d.size_bytes)}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </DataState>
        </Panel>

        <Panel title="Session metadata" description="Read from the NWB file." className="lg:col-span-3">
          {selectedId ? (
            <DataState
              query={detail}
              empty={{ icon: FileSearch, title: "No metadata", description: "The backend returned no details for this dataset." }}
            >
              {(d) => (
                <dl className="grid grid-cols-2 gap-x-6 gap-y-4 md:grid-cols-3">
                  <Meta label="Session" value={d.session_id ?? "—"} />
                  <Meta label="Subject" value={d.subject_id ?? "—"} />
                  <Meta label="Brain region" value={d.brain_region ?? "—"} />
                  <Meta label="Indicator" value={d.indicator ?? "—"} />
                  <Meta label="Opsin" value={d.opsin ?? "—"} />
                  <Meta label="Sampling rate" value={`${formatNumber(d.sampling_rate_hz)} Hz`} />
                  <Meta label="Duration" value={`${formatNumber(d.duration_s)} s`} />
                  <Meta label="ROIs" value={formatNumber(d.rois.length, 0)} />
                  <Meta label="Stim epochs" value={formatNumber(d.stimulation_epochs.length, 0)} />
                  <Meta label="Uploaded" value={formatDate(d.uploaded_at)} />
                </dl>
              )}
            </DataState>
          ) : (
            <DataState
              query={{ data: undefined, isLoading: false, error: null }}
              empty={{ icon: FileSearch, title: "No dataset selected", description: "Select a dataset to read its session metadata." }}
            >
              {() => null}
            </DataState>
          )}
        </Panel>
      </div>

      <Panel
        title="Fluorescence trace"
        description="ΔF/F for one ROI. Shaded regions mark stimulation epochs; drag the lower bar to zoom."
        actions={
          <div className="w-56">
            <SelectField
              id="roi"
              label="ROI"
              value={roiId}
              onChange={setRoiId}
              placeholder={detail.data ? "Select ROI" : "No dataset selected"}
              options={(detail.data?.rois ?? []).map((r) => ({ value: r.id, label: r.label ?? r.id }))}
            />
          </div>
        }
      >
        {trace.data && trace.data.time_s.length > 0 ? (
          <TraceChart
            time={trace.data.time_s}
            values={trace.data.dff}
            seriesName={`ΔF/F · ${trace.data.roi_id}`}
            epochs={detail.data?.stimulation_epochs ?? []}
          />
        ) : (
          <ChartFrame
            xLabel="Time (s)"
            yLabel="ΔF/F"
            icon={LineChart}
            title={trace.isLoading ? "Loading trace…" : trace.error ? "Trace request failed" : "No trace loaded"}
            description={trace.error?.message ?? "Select a dataset and an ROI to plot its recorded fluorescence."}
          />
        )}
      </Panel>
    </>
  );
}

function Meta({ label, value }: { label: string; value: string }) {
  return (
    <div className="min-w-0">
      <dt className="eyebrow">{label}</dt>
      <dd className="mt-1 truncate font-mono text-sm text-foreground">{value}</dd>
    </div>
  );
}
