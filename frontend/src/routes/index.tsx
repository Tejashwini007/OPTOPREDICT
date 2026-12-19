import { createFileRoute, Link } from "@tanstack/react-router";
import { Activity, ArrowRight, Database, FlaskConical, SlidersHorizontal } from "lucide-react";

import { DataState } from "@/components/common/data-state";
import { PageHeader } from "@/components/common/page-header";
import { Panel } from "@/components/common/panel";
import { StatTile } from "@/components/common/stat-tile";
import { StatusBadge } from "@/components/common/status-badge";
import { NAV_ITEMS } from "@/components/layout/nav";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useConnection, useDatasets, useModels, usePredictions, usePreprocessingRuns } from "@/lib/api/queries";
import { formatDate, formatNumber } from "@/lib/format";
import { algorithmSpec } from "@/lib/ml/algorithms";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Dashboard — OptoPredict" },
      { name: "description", content: "Overview of datasets, preprocessing runs, trained models and ΔF/F predictions in OptoPredict." },
      { property: "og:title", content: "Dashboard — OptoPredict" },
      { property: "og:description", content: "Overview of datasets, preprocessing runs, trained models and ΔF/F predictions in OptoPredict." },
    ],
  }),
  component: Dashboard,
});

function Dashboard() {
  const { state, baseUrl, health } = useConnection();
  const datasets = useDatasets();
  const runs = usePreprocessingRuns();
  const models = useModels();
  const predictions = usePredictions();

  const counts = [datasets.data?.length, runs.data?.length, models.data?.length, predictions.data?.length];
  const steps = NAV_ITEMS.filter((n) => n.url !== "/");

  return (
    <>
      <PageHeader
        eyebrow="Overview"
        title="Optogenetic response modelling"
        description="Predict neuronal fluorescence responses (ΔF/F) to optogenetic stimulation from NWB recordings. Every figure on this page comes from your connected backend."
        actions={
          <Button asChild variant="glow">
            <Link to="/datasets">
              Open dataset explorer <ArrowRight />
            </Link>
          </Button>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatTile label="Datasets" value={counts[0]} caption="NWB sessions uploaded" icon={Database} />
        <StatTile label="Preprocessing runs" value={counts[1]} caption="ΔF/F feature sets built" icon={SlidersHorizontal} />
        <StatTile label="Trained models" value={counts[2]} caption="Random Forest, SVR, Gradient Boosting" icon={FlaskConical} />
        <StatTile label="Predictions" value={counts[3]} caption="Stimulation protocols evaluated" icon={Activity} />
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <Panel title="Research workflow" description="Each step feeds the next." className="lg:col-span-2" bodyClassName="p-0">
          <ol className="divide-y">
            {steps.map((step, i) => (
              <li key={step.url}>
                <Link to={step.url} className="group flex items-center gap-4 px-5 py-4 transition-colors hover:bg-accent/40">
                  <span className="font-mono text-xs text-muted-foreground">{String(i + 1).padStart(2, "0")}</span>
                  <span className="flex size-9 shrink-0 items-center justify-center rounded-md border bg-surface text-primary">
                    <step.icon className="size-4" aria-hidden />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-medium text-foreground">{step.title}</span>
                    <span className="block truncate text-xs text-muted-foreground">{step.summary}</span>
                  </span>
                  <ArrowRight className="size-4 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:text-primary" aria-hidden />
                </Link>
              </li>
            ))}
          </ol>
        </Panel>

        <Panel title="Backend" description="FastAPI service running the analysis.">
          <dl className="space-y-3 text-sm">
            <Row label="Status" value={{ unconfigured: "Not connected", checking: "Checking…", online: "Connected", offline: "Unreachable" }[state]} />
            <Row label="URL" value={baseUrl ?? "—"} />
            <Row label="API version" value={health?.version ?? "—"} />
          </dl>
          <Button asChild variant="outline" size="sm" className="mt-5 w-full">
            <Link to="/settings">Connection settings</Link>
          </Button>
        </Panel>
      </div>

      <Panel title="Latest models" description="Test-set metrics reported by the backend.">
        <DataState
          query={models}
          isEmpty={(d) => d.length === 0}
          empty={{
            icon: FlaskConical,
            title: "No models trained yet",
            description: "Train a model in the ML Lab and its metrics will appear here.",
          }}
        >
          {(data) => (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Model</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">R²</TableHead>
                  <TableHead className="text-right">RMSE</TableHead>
                  <TableHead className="text-right">Trained</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {data.slice(0, 5).map((m) => (
                  <TableRow key={m.id}>
                    <TableCell>{m.name ?? algorithmSpec(m.algorithm).name}</TableCell>
                    <TableCell><StatusBadge status={m.status} /></TableCell>
                    <TableCell className="text-right font-mono">{formatNumber(m.metrics?.r2)}</TableCell>
                    <TableCell className="text-right font-mono">{formatNumber(m.metrics?.rmse)}</TableCell>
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

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-baseline justify-between gap-4">
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="truncate font-mono text-xs text-foreground">{value}</dd>
    </div>
  );
}
