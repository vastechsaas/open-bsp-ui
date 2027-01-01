import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Button, Input } from "antd";
import {
  Activity,
  BookOpen,
  CodeXml,
  KeyRound,
  Plug,
  ScrollText,
  Wallet,
} from "lucide-react";
import { Panel } from "@/components/TemplateIntegrations";
import DataTablePagination from "@/components/DataTablePagination";
import { useDeveloperAccess } from "@/queries/useDeveloperAccess";
import { supabase } from "@/supabase/client";

export const Route = createFileRoute("/_auth/developer-api")({
  component: DeveloperApi,
});
const tabs = [
  ["Overview", Activity],
  ["Integrations", Plug],
  ["Credentials", KeyRound],
  ["Message Logs", ScrollText],
  ["Usage & Credits", Wallet],
  ["API Documentation", BookOpen],
] as const;
type Tab = (typeof tabs)[number][0];
function DeveloperApi() {
  const { org, uid, allowed, loading, error, retry } = useDeveloperAccess();
  if (loading)
    return (
      <p role="status" className="p-6">
        Checking API access…
      </p>
    );
  if (error) return <Button onClick={retry}>Retry access check</Button>;
  if (!allowed || !org || !uid)
    return (
      <p className="p-6">
        Developer API requires an owner account and API access enabled by Super
        Admin.
      </p>
    );
  return <Workspace key={org + uid} org={org} uid={uid} />;
}
type Props = { org: string; uid: string };
function Workspace({ org, uid }: Props) {
  const [tab, setTab] = useState<Tab>("Overview");
  return (
    <div className="flex-1 min-w-0 overflow-y-auto bg-muted/30">
      <main className="mx-auto max-w-6xl space-y-6 p-4 text-sm sm:p-8">
        <header className="flex items-center gap-3">
          <CodeXml className="text-primary" size={30} />
          <div>
            <h1 className="text-2xl font-semibold">Developer API</h1>
            <p className="text-muted-foreground">
              Connect your CRM, POS or ERP to Social Connect.
            </p>
          </div>
        </header>
        <nav
          aria-label="Developer API"
          className="flex gap-5 overflow-x-auto border-b"
        >
          {tabs.map(([label, Icon]) => (
            <button
              key={label}
              aria-pressed={tab === label}
              onClick={() => setTab(label)}
              className={
                "flex items-center gap-2 whitespace-nowrap border-b-2 py-3 " +
                (tab === label
                  ? "border-primary text-primary"
                  : "border-transparent text-muted-foreground")
              }
            >
              <Icon size={16} />
              {label}
            </button>
          ))}
        </nav>
        {tab === "Integrations" || tab === "Credentials" ? (
          <section className="rounded-xl border bg-card p-4">
            <Panel key={tab} mode={tab} org={org} />
          </section>
        ) : tab === "Message Logs" ? (
          <Logs org={org} uid={uid} />
        ) : tab === "API Documentation" ? (
          <Docs />
        ) : (
          <Summary
            org={org}
            uid={uid}
            overview={tab === "Overview"}
            go={setTab}
          />
        )}
      </main>
    </div>
  );
}
function Summary({
  org,
  uid,
  overview,
  go,
}: Props & { overview: boolean; go: (tab: Tab) => void }) {
  const q = useQuery({
    queryKey: ["developer-usage", uid, org],
    retry: false,
    queryFn: async ({ signal }) =>
      (
        await supabase
          .rpc("developer_api_usage", { p_organization_id: org })
          .abortSignal(signal)
          .single()
          .throwOnError()
      ).data,
  });
  if (q.isPending) return <p role="status">Loading usage…</p>;
  if (q.isError || !q.data)
    return <Button onClick={() => void q.refetch()}>Retry usage</Button>;
  const d = q.data;
  return (
    <>
      <div className="grid gap-4 sm:grid-cols-3">
        {[
          ["Integrations", d.integrations],
          ["Available credits", d.available],
          ["Reserved credits", d.reserved],
        ].map(([title, value]) => (
          <div key={title} className="rounded-xl border bg-card p-5">
            <p className="text-muted-foreground">{title}</p>
            <strong className="text-2xl tabular-nums">
              {value.toLocaleString()}
            </strong>
          </div>
        ))}
      </div>
      {overview ? (
        <section className="space-y-3 rounded-xl border bg-card p-5">
          <h2 className="text-lg font-semibold">Test your connection</h2>
          <p>
            Create a client secret, save it securely, then verify a five-minute
            token. Sending WhatsApp templates is not available yet.
          </p>
          <div className="flex flex-wrap gap-2">
            <Button type="primary" onClick={() => go("Credentials")}>
              Manage credentials
            </Button>
            <Button onClick={() => go("API Documentation")}>
              Read API documentation
            </Button>
          </div>
        </section>
      ) : (
        <section className="space-y-5 rounded-xl border bg-card p-5">
          <h2 className="font-semibold">Message limits · {d.zone}</h2>
          {(
            [
              ["Today", d.daily_used, d.daily_cap],
              ["This month", d.monthly_used, d.monthly_cap],
            ] as const
          ).map(([label, used, cap]) => (
            <div key={label}>
              <p>
                {label}: {used} / {cap} · {Math.max(0, cap - used)} remaining
              </p>
              <progress
                aria-label={label}
                className="w-full accent-primary"
                max={cap || 1}
                value={Math.min(used, cap)}
              />
            </div>
          ))}
          <p>
            Limits reset at local midnight, daily and on the first of each
            month. Contact Super Admin for credit top-ups or limit changes.
          </p>
          <Button onClick={() => void q.refetch()}>Refresh usage</Button>
        </section>
      )}
    </>
  );
}
function Logs({ org, uid }: Props) {
  const [page, setPage] = useState(1),
    [size, setSize] = useState(10),
    [term, setTerm] = useState("");
  const q = useQuery({
    queryKey: ["developer-logs", uid, org, page, size, term],
    retry: false,
    queryFn: async ({ signal }) =>
      (
        await supabase
          .rpc("list_developer_messages_page", {
            p_organization_id: org,
            p_page: page,
            p_page_size: size,
            p_search: term,
          })
          .abortSignal(signal)
          .throwOnError()
      ).data,
  });
  return (
    <section className="space-y-4">
      <Input.Search
        allowClear
        placeholder="Integration name or exact request ID"
        aria-label="Search requests"
        onSearch={(v) => {
          setPage(1);
          setTerm(v.trim());
        }}
      />
      {q.isPending ? (
        <p>Loading requests…</p>
      ) : q.isError ? (
        <Button onClick={() => void q.refetch()}>Retry logs</Button>
      ) : (
        <>
          {!q.data.length && (
            <p>
              {term
                ? "No matching requests."
                : "No API messages yet. Token tests do not send messages."}
            </p>
          )}
          {q.data.map((r) => (
            <article
              key={r.request_id}
              className="flex flex-wrap items-center justify-between gap-3 rounded-lg border bg-card p-4"
            >
              <div className="min-w-0 break-all">
                <strong>{r.integration}</strong>
                <p className="font-mono text-xs">{r.request_id}</p>
              </div>
              <span>{new Date(r.created_at).toLocaleString()}</span>
              <span>{r.status}</span>
            </article>
          ))}
          <DataTablePagination
            page={page}
            pageSize={size}
            total={q.data[0]?.total_count ?? 0}
            onPageChange={setPage}
            onPageSizeChange={(n) => {
              setSize(n);
              setPage(1);
            }}
          />
        </>
      )}
    </section>
  );
}
function Docs() {
  const base =
    import.meta.env.VITE_SUPABASE_URL + "/functions/v1/template-auth";
  return (
    <article className="space-y-4 rounded-xl border bg-card p-5 break-words">
      <h2 className="text-lg font-semibold">1. Request a token</h2>
      <p>
        Use a trusted server. Save the one-time client secret in a secret
        manager, never in a browser app or logs.
      </p>
      <code className="block break-all">POST {base}/token</code>
      <p>Content-Type: application/x-www-form-urlencoded</p>
      <pre className="overflow-auto rounded-lg bg-muted p-3">
        grant_type=client_credentials&amp;client_id=YOUR_ID&amp;client_secret=YOUR_SECRET
      </pre>
      <h2 className="text-lg font-semibold">2. Verify without sending</h2>
      <code className="block break-all">POST {base}/verify</code>
      <code>Authorization: Bearer YOUR_ACCESS_TOKEN</code>
      <p>
        Reuse the access_token for up to 300 seconds. Request a new one on
        expiry. Rotation invalidates previous credentials and tokens.
      </p>
      <p>
        401: check credentials and integration status. 429: wait for Retry-After
        before retrying.
      </p>
    </article>
  );
}
