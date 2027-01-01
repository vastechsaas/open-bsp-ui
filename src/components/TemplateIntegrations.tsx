import { useState } from "react";
import { Alert, Button, Input, Modal, Pagination } from "antd";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/supabase/client";
import useBoundStore from "@/stores/useBoundStore";
type Item = {
  id: string;
  client: string;
  name: string;
  status: string;
  admin: boolean;
  secret: boolean;
  hold: boolean;
  key: string | null;
  revision: string;
  requests: number;
  last: string | null;
  time: string;
  action: string;
  actor: string;
  enabled: boolean;
};
type Choice = {
  action:
    | "secret"
    | "renew"
    | "create"
    | "rotate"
    | "suspend"
    | "release_hold"
    | "revoke";
  row?: Item;
};
const labels = {
  create: "Register public key",
  secret: "Create client secret",
  renew: "Rotate secret and activate",
  rotate: "Rotate key",
  suspend: "Suspend",
  release_hold: "Release admin hold",
  revoke: "Revoke permanently",
};
export default function Integrations({ org }: { org: string }) {
  const uid = useBoundStore((s) => s.ui.user?.id);
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button onClick={() => setOpen(true)}>Template API integrations</Button>
      {open && <Panel key={org + uid} org={org} close={() => setOpen(false)} />}
    </>
  );
}
function Panel({ org, close }: { org: string; close: () => void }) {
  const uid = useBoundStore((s) => s.ui.user?.id);
  const cache = useQueryClient();
  const [issued, setIssued] = useState<{
    client_id: string;
    client_secret: string;
  }>();
  const [page, setPage] = useState(1);
  const [log, setLog] = useState<Item>();
  const [choice, setChoice] = useState<Choice>();
  const [name, setName] = useState("");
  const [key, setKey] = useState("");
  const [term, setTerm] = useState("");
  const list = useQuery({
    queryKey: ["integrations", uid, org, page, term, log?.id],
    retry: false,
    queryFn: async () => {
      const { data } = await supabase
        .rpc("list_integrations_page", {
          p_organization_id: org,
          p_page: page,
          p_search: term,
          p_client: log?.id,
        })
        .throwOnError();
      return {
        rows: data.map((r) => r.item as unknown as Item),
        total: data[0]?.total_count ?? 0,
      };
    },
  });
  const save = useMutation({
    retry: false,
    mutationFn: async ({ action, row }: Choice) => {
      if (action === "secret" || action === "renew") {
        const { data } = await supabase
          .rpc("issue_integration_secret", {
            p_org: org,
            p_name: name.trim() || undefined,
            p_client: row?.id,
            p_revision: row?.revision,
          })
          .throwOnError();
        setIssued(data as { client_id: string; client_secret: string });
        return;
      }
      let modulus: string | undefined;
      if (action === "create" || action === "rotate") {
        const parsed = JSON.parse(key) as Record<string, unknown> | null;
        if (
          parsed?.kty !== "RSA" ||
          parsed.e !== "AQAB" ||
          typeof parsed.n !== "string" ||
          !/^[g-z0-9_-][A-Za-z0-9_-]{340}[Qw]$/.test(parsed.n) ||
          Object.keys(parsed).some(
            (k) =>
              ![
                "kty",
                "e",
                "n",
                "alg",
                "kid",
                "use",
                "key_ops",
                "ext",
              ].includes(k),
          )
        )
          throw Error("key");
        await crypto.subtle.importKey(
          "jwk",
          { kty: "RSA", e: "AQAB", n: parsed.n },
          { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" },
          false,
          ["verify"],
        );
        modulus = parsed.n;
      }
      await supabase
        .rpc("manage_integration", {
          p_org: org,
          p_action: action,
          p_client: row?.id,
          p_revision: row?.revision,
          p_name: name.trim() || undefined,
          p_modulus: modulus,
        })
        .throwOnError();
    },
    onSuccess: () => {
      setChoice(undefined);
      setKey("");
      setName("");
      void cache.invalidateQueries({ queryKey: ["integrations"] });
    },
  });
  function choose(c?: Choice) {
    save.reset();
    setChoice(c);
    setName("");
    setKey("");
  }
  return (
    <Modal
      open
      width={680}
      title={"Template API integrations · " + org}
      footer={null}
      onCancel={close}
      closable={!save.isPending}
      maskClosable={false}
      keyboard={!save.isPending}
    >
      <div className="space-y-3">
        <Alert
          type="info"
          message="Client secrets issue five-minute test tokens. Public-key registration stays suspended. No messages are sent."
        />
        {issued ? (
          <div className="space-y-3 break-all">
            <strong>Save this secret now. It cannot be shown again.</strong>
            <p>
              Client ID: <code>{issued.client_id}</code>
            </p>
            <p>
              Client secret: <code>{issued.client_secret}</code>
            </p>
            <p>
              Store it in your backend secret manager, never in a browser app.
            </p>
            <Button onClick={() => setIssued(undefined)}>Done</Button>
          </div>
        ) : choice ? (
          <>
            <strong>
              {labels[choice.action]} · {choice.row?.name}
            </strong>
            {(choice.action === "create" || choice.action === "secret") && (
              <Input
                placeholder="Integration name"
                maxLength={80}
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            )}
            {(choice.action === "create" || choice.action === "rotate") && (
              <label>
                RSA-2048 public JWK only (e = AQAB). Never paste a private key.
                <Input.TextArea
                  autoComplete="off"
                  rows={5}
                  value={key}
                  onChange={(e) => setKey(e.target.value)}
                />
              </label>
            )}
            <p>
              {choice.action === "renew"
                ? "Rotation activates this client and invalidates its previous secret and tokens."
                : choice.action === "secret"
                  ? "Creates an active client. Organization API access must be enabled."
                  : "Pending sends will be held. Rotation retires the previous key."}
              Revocation cannot be undone. Releasing a hold does not resume
              sending.
            </p>
            {save.isError && (
              <Alert
                type="error"
                message="Could not confirm. Check API access and refresh before retrying. If a secret was lost, rotate it."
              />
            )}
            <Button disabled={save.isPending} onClick={() => choose()}>
              Back
            </Button>
            <Button
              danger={choice.action === "revoke"}
              loading={save.isPending}
              disabled={
                (choice.action === "create" || choice.action === "secret") &&
                !name.trim()
              }
              onClick={() => save.mutate(choice)}
            >
              Confirm
            </Button>
          </>
        ) : (
          <>
            {log ? (
              <Button
                onClick={() => {
                  setPage(1);
                  setLog(undefined);
                }}
              >
                Back · {log.name}
              </Button>
            ) : (
              <>
                <Input.Search
                  allowClear
                  placeholder="Name or exact client ID"
                  onSearch={(v) => {
                    setTerm(v.trim());
                    setPage(1);
                  }}
                />
                {list.isSuccess && (
                  <>
                    <Button
                      type="primary"
                      onClick={() => choose({ action: "secret" })}
                    >
                      Create client secret
                    </Button>
                    <Button onClick={() => choose({ action: "create" })}>
                      Register public key
                    </Button>
                  </>
                )}
              </>
            )}
            {list.isError ? (
              <Alert type="error" message="Unable to load integrations." />
            ) : list.isPending ? (
              <p>Loading…</p>
            ) : (
              <>
                {!list.data.rows.length && <p>No results</p>}
                {list.data.rows.map((row) => (
                  <article
                    key={row.id}
                    className="space-y-2 rounded-lg border p-3 break-words"
                  >
                    {log ? (
                      <>
                        <strong>{row.action}</strong> ·{" "}
                        {new Date(row.time).toLocaleString()}
                        <p>Actor: {row.actor}</p>
                        {row.key && <p>Key ID: {row.key}</p>}
                      </>
                    ) : (
                      <>
                        <strong>{row.name}</strong> · {row.status}{" "}
                        {row.hold && "· Admin hold"}{" "}
                        {!row.enabled && "· Organization API disabled"}
                        <p>Client ID: {row.client}</p>
                        <p>Key ID: {row.key ?? "None"}</p>
                        <p>
                          Requests: {row.requests} · Last:{" "}
                          {row.last
                            ? new Date(row.last).toLocaleString()
                            : "Never"}
                        </p>
                        <div className="flex flex-wrap gap-2">
                          <Button
                            onClick={() => {
                              setPage(1);
                              setLog(row);
                            }}
                          >
                            Audit log
                          </Button>
                          {row.status !== "revoked" &&
                            (!row.hold || row.admin) && (
                              <>
                                {row.enabled && !row.hold && (
                                  <Button
                                    onClick={() =>
                                      choose({
                                        row,
                                        action: row.secret ? "renew" : "rotate",
                                      })
                                    }
                                  >
                                    {row.secret
                                      ? "Rotate secret"
                                      : "Rotate key"}
                                  </Button>
                                )}
                                <Button
                                  onClick={() =>
                                    choose({
                                      row,
                                      action: row.hold
                                        ? "release_hold"
                                        : "suspend",
                                    })
                                  }
                                >
                                  {row.hold ? "Release admin hold" : "Suspend"}
                                </Button>
                                <Button
                                  danger
                                  onClick={() =>
                                    choose({ row, action: "revoke" })
                                  }
                                >
                                  Revoke
                                </Button>
                              </>
                            )}
                        </div>
                      </>
                    )}
                  </article>
                ))}
                <Pagination
                  hideOnSinglePage
                  showSizeChanger={false}
                  current={page}
                  pageSize={10}
                  total={list.data.total}
                  onChange={setPage}
                />
              </>
            )}
          </>
        )}
      </div>
    </Modal>
  );
}
