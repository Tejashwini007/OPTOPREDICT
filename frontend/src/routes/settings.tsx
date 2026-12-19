import { createFileRoute } from "@tanstack/react-router";
import { RefreshCw } from "lucide-react";
import { useEffect, useState } from "react";

import { Field } from "@/components/common/field";
import { PageHeader } from "@/components/common/page-header";
import { Panel } from "@/components/common/panel";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { normalizeBaseUrl, setApiBaseUrl } from "@/lib/api/config";
import { API_ENDPOINTS } from "@/lib/api/endpoints";
import { useConnection } from "@/lib/api/queries";

export const Route = createFileRoute("/settings")({
  head: () => ({
    meta: [
      { title: "Connection Settings — OptoPredict" },
      { name: "description", content: "Connect OptoPredict to your Python FastAPI backend and review the endpoints it expects." },
      { property: "og:title", content: "Connection Settings — OptoPredict" },
      { property: "og:description", content: "Connect OptoPredict to your Python FastAPI backend and review the endpoints it expects." },
    ],
  }),
  component: SettingsPage,
});

function SettingsPage() {
  const { state, baseUrl, health, error, recheck } = useConnection();
  const [draft, setDraft] = useState("");
  const [invalid, setInvalid] = useState(false);

  // The saved URL is only known after hydration, so sync it into the field then.
  useEffect(() => setDraft(baseUrl ?? ""), [baseUrl]);

  const save = () => {
    const normalized = normalizeBaseUrl(draft);
    setInvalid(!normalized);
    if (normalized) setApiBaseUrl(normalized);
  };

  const status = {
    unconfigured: "No backend URL saved.",
    checking: "Checking GET /health…",
    online: `Connected${health?.version ? ` · API version ${health.version}` : ""}.`,
    offline: error?.message ?? "Backend unreachable.",
  }[state];

  return (
    <>
      <PageHeader
        eyebrow="Configuration"
        title="Connection settings"
        description="Point OptoPredict at your Python FastAPI service. The URL is saved in this browser only."
      />

      <Panel title="FastAPI backend" description="Base URL of the service, without a trailing slash.">
        <form
          className="flex flex-col gap-3 sm:flex-row sm:items-end"
          onSubmit={(e) => {
            e.preventDefault();
            save();
          }}
        >
          <div className="flex-1">
            <Field label="Backend URL" htmlFor="api-url" {...(invalid ? { hint: "Enter a full http:// or https:// URL." } : {})}>
              <Input
                id="api-url"
                className="font-mono"
                placeholder="http://localhost:8000"
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
              />
            </Field>
          </div>
          <Button type="submit" variant="glow">Save and connect</Button>
          <Button type="button" variant="outline" disabled={!baseUrl} onClick={() => void recheck()}>
            <RefreshCw /> Test
          </Button>
          <Button type="button" variant="ghost" disabled={!baseUrl} onClick={() => setApiBaseUrl(null)}>
            Disconnect
          </Button>
        </form>
        <p className="mt-4 font-mono text-xs text-muted-foreground">{status}</p>
        <p className="mt-2 text-xs text-muted-foreground">
          The backend must allow this site's origin in its CORS settings (FastAPI <code className="font-mono text-foreground">CORSMiddleware</code>).
          A default can also be set at build time with <code className="font-mono text-foreground">VITE_API_BASE_URL</code>.
        </p>
      </Panel>

      <Panel title="Expected endpoints" description="The contract this frontend calls. Request and response shapes are in docs/api-contract.md." bodyClassName="p-0">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="w-24 pl-5">Method</TableHead>
              <TableHead>Path</TableHead>
              <TableHead>Purpose</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {API_ENDPOINTS.map((e) => (
              <TableRow key={`${e.method} ${e.path}`}>
                <TableCell className="pl-5 font-mono text-xs text-primary">{e.method}</TableCell>
                <TableCell className="font-mono text-xs">{e.path}</TableCell>
                <TableCell className="text-muted-foreground">{e.purpose}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Panel>
    </>
  );
}
