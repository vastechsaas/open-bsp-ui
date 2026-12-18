import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { QRCode } from "antd";
import SectionHeader from "@/components/SectionHeader";
import SectionBody from "@/components/SectionBody";
import Button from "@/components/Button";
import { useTranslation } from "@/hooks/useTranslation";
import { useCurrentAgent } from "@/queries/useAgents";
import { useOrganizationsAddresses } from "@/queries/useOrganizationsAddresses";
import { supabase } from "@/supabase/client";
import useBoundStore from "@/stores/useBoundStore";

export const Route = createFileRoute("/_auth/integrations/whatsapp-web/")({
  component: Page,
});
type Operation = {
  id: string;
  phone_number: string;
  method: "qr" | "code";
  status: string;
  qr_code?: string;
  pairing_code?: string;
};
const pending = (operation: Operation | null) =>
  !!operation && ["starting", "pairing", "unknown"].includes(operation.status);

function Page() {
  const orgId = useBoundStore((s) => s.ui.activeOrgId);
  const userId = useBoundStore((s) => s.ui.user?.id);
  return (
    <Connection key={`${orgId}:${userId}`} orgId={orgId} userId={userId} />
  );
}
function Connection({
  orgId,
  userId,
}: {
  orgId?: string | null;
  userId?: string;
}) {
  const { translate: t } = useTranslation();
  const { data: agent } = useCurrentAgent();
  const accounts = useOrganizationsAddresses();
  const [phone, setPhone] = useState("");
  const [method, setMethod] = useState<"qr" | "code">("qr");
  const [acknowledged, acknowledge] = useState(false);
  const [operation, setOperation] = useState<Operation | null>(null);
  const operationRef = useRef<Operation | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  const [retry, setRetry] = useState(0);
  const [health, setHealth] = useState<Record<string, string>>({});
  const owner = agent?.extra?.role === "owner";
  const current = () =>
    useBoundStore.getState().ui.activeOrgId === orgId &&
    useBoundStore.getState().ui.user?.id === userId;
  const update = (value: Operation | null) => {
    operationRef.current = value;
    setOperation(value);
  };
  async function invoke<T>(
    path: string,
    body: object,
    verb?: "POST" | "DELETE",
  ) {
    const response = await supabase.functions.invoke<T>(
      "whatsapp-web-management/" + path,
      { method: verb ?? "POST", body: { organization_id: orgId, ...body } },
    );
    if (response.error || !response.data)
      throw new Error("WhatsApp Web request failed");
    return response.data;
  }
  useEffect(
    () => () => {
      const value = operationRef.current;
      if (pending(value))
        void supabase.functions
          .invoke("whatsapp-web-management/sessions/cancel", {
            body: {
              organization_id: orgId,
              ...value,
              qr_code: undefined,
              pairing_code: undefined,
            },
          })
          .catch(() => undefined);
      operationRef.current = null;
    },
    [orgId, userId],
  );
  useEffect(() => {
    if (!pending(operation)) return;
    let disposed = false;
    let timer: ReturnType<typeof setTimeout>;
    const poll = async () => {
      const value = operationRef.current;
      if (!pending(value) || !value || !current()) return;
      try {
        const result = await invoke<Partial<Operation> & { status: string }>(
          "sessions/status",
          { id: value.id },
        );
        if (disposed || !current()) return;
        update({
          ...value,
          ...result,
          qr_code: result.qr_code,
          pairing_code: result.pairing_code,
        });
        setError(false);
        if (result.status === "paired") {
          void accounts.refetch();
          return;
        }
        if (["failed", "expired", "cancelled"].includes(result.status)) return;
        timer = setTimeout(() => void poll(), 3000);
      } catch {
        if (!disposed && current()) setError(true);
      }
    };
    timer = setTimeout(() => void poll(), 2000);
    return () => {
      disposed = true;
      clearTimeout(timer);
    };
    // Operation artifacts are component memory only, never query/browser caches.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [operation?.id, retry]);
  async function start() {
    if (busy || !owner || !acknowledged || !current()) return;
    const value: Operation = operationRef.current ?? {
      id: crypto.randomUUID(),
      phone_number: phone.replace(/\D/g, ""),
      method,
      status: "starting",
    };
    if (!/^[1-9][0-9]{7,14}$/.test(value.phone_number)) {
      setError(true);
      return;
    }
    update(value);
    setBusy(true);
    setError(false);
    try {
      const result = await invoke<Partial<Operation> & { status: string }>(
        "sessions",
        {
          request_id: value.id,
          phone_number: value.phone_number,
          method: value.method,
        },
      );
      if (current() && operationRef.current?.id === value.id) {
        update({ ...value, ...result });
        setRetry((n) => n + 1);
      }
    } catch {
      if (current() && operationRef.current?.id === value.id) {
        update({ ...value, status: "unknown" });
        setError(true);
      }
    } finally {
      if (current()) setBusy(false);
    }
  }
  async function cancel() {
    const value = operationRef.current;
    if (!value || busy) return;
    setBusy(true);
    try {
      const result = await invoke<{ status: string }>("sessions/cancel", {
        id: value.id,
        phone_number: value.phone_number,
        method: value.method,
      });
      if (current()) {
        update(
          result.status === "paired"
            ? {
                ...value,
                status: "paired",
                qr_code: undefined,
                pairing_code: undefined,
              }
            : null,
        );
        setError(false);
      }
    } catch {
      if (current()) setError(true);
    } finally {
      void accounts.refetch();
      if (current()) setBusy(false);
    }
  }
  async function accountAction(address: string, disconnect = false) {
    if (
      busy ||
      !owner ||
      !current() ||
      (disconnect &&
        !window.confirm(t("¿Desconectar este dispositivo vinculado?")))
    )
      return;
    setBusy(true);
    setError(false);
    try {
      const result = await invoke<{ connected?: boolean }>(
        disconnect ? "sessions" : "health",
        { address },
        disconnect ? "DELETE" : "POST",
      );
      if (current())
        setHealth((h) => ({
          ...h,
          [address]: result.connected ? t("Conectado") : t("Desconectado"),
        }));
    } catch {
      if (current()) setError(true);
    } finally {
      void accounts.refetch();
      if (current()) setBusy(false);
    }
  }
  return (
    <>
      <SectionHeader title="WhatsApp Web" />
      <SectionBody className="gap-5">
        <p className="text-sm text-muted-foreground">
          {t(
            "Vinculá WhatsApp para responder desde el Centro de chat. Los chatbots de texto requieren activación por cuenta. No incluye campañas, plantillas ni historial anterior.",
          )}
        </p>
        <div className="rounded-xl border border-amber-500/50 bg-amber-500/10 p-4 text-sm">
          {t(
            "Esta conexión no es oficial de Meta. WhatsApp puede restringir o bloquear la cuenta. Usá únicamente una cuenta de prueba autorizada.",
          )}
        </div>
        {!owner && (
          <p>{t("Solo el propietario puede administrar esta conexión.")}</p>
        )}
        {owner && (
          <div className="max-w-md space-y-4 rounded-xl border border-border bg-card p-4">
            <label className="block space-y-1">
              <span>{t("Número de WhatsApp con código de país")}</span>
              <input
                className="w-full rounded-lg border border-border bg-background p-3"
                inputMode="tel"
                autoComplete="tel"
                value={phone}
                disabled={!!operation || busy}
                onChange={(e) => setPhone(e.target.value)}
              />
            </label>
            <label className="block space-y-1">
              <span>{t("Método de vinculación")}</span>
              <select
                className="w-full rounded-lg border border-border bg-background p-3"
                value={method}
                disabled={!!operation || busy}
                onChange={(e) => setMethod(e.target.value as "qr" | "code")}
              >
                <option value="qr">{t("Código QR")}</option>
                <option value="code">{t("Código de vinculación")}</option>
              </select>
            </label>
            <label className="flex items-start gap-2 text-sm">
              <input
                type="checkbox"
                checked={acknowledged}
                disabled={!!operation || busy}
                onChange={(e) => acknowledge(e.target.checked)}
              />
              {t(
                "Entiendo los riesgos y tengo autorización para vincular este número.",
              )}
            </label>
            {!operation && (
              <Button
                className="primary"
                disabled={busy || !acknowledged || !phone.trim()}
                loading={busy}
                onClick={() => void start()}
              >
                {t("Vincular dispositivo")}
              </Button>
            )}
            {operation && (
              <div className="space-y-3" role="status" aria-live="polite">
                <p>
                  {operation.status === "paired"
                    ? t("Dispositivo vinculado")
                    : ["failed", "expired", "cancelled"].includes(
                          operation.status,
                        )
                      ? t("La vinculación terminó. Iniciá de nuevo.")
                      : t("Esperando vinculación…")}
                </p>
                {pending(operation) && operation.qr_code && (
                  <div className="w-fit rounded-lg bg-white p-3">
                    <QRCode
                      value={operation.qr_code}
                      size={220}
                      color="#111111"
                      bgColor="#ffffff"
                    />
                  </div>
                )}
                {pending(operation) && operation.pairing_code && (
                  <output className="block select-all rounded-lg border border-border p-3 text-center font-mono text-2xl tracking-widest">
                    {operation.pairing_code}
                  </output>
                )}
                {pending(operation) && (
                  <p className="text-sm text-muted-foreground">
                    {t(
                      "En WhatsApp abrí Dispositivos vinculados y vinculá solamente el número indicado. El QR se actualiza automáticamente.",
                    )}
                  </p>
                )}
                <Button
                  className="secondary"
                  disabled={busy}
                  onClick={() =>
                    pending(operation) ? void cancel() : update(null)
                  }
                >
                  {pending(operation) ? t("Cancelar") : t("Cerrar")}
                </Button>
              </div>
            )}
          </div>
        )}
        {error && (
          <div role="alert" className="space-y-2 text-sm text-destructive">
            <p>
              {t(
                "No se pudo completar la operación. Verificá el estado antes de reintentar; una desconexión puede seguir pendiente.",
              )}
            </p>
            {pending(operation) && (
              <Button
                className="secondary"
                disabled={busy}
                onClick={() => {
                  setRetry((n) => n + 1);
                }}
              >
                {t("Actualizar estado")}
              </Button>
            )}
          </div>
        )}
        {accounts.isPending && <p role="status">{t("Cargando...")}</p>}
        {accounts.isError && (
          <Button
            className="secondary w-fit"
            onClick={() => void accounts.refetch()}
          >
            {t("Reintentar")}
          </Button>
        )}
        {accounts.data
          ?.filter((a) => a.service === "whatsapp-web")
          .map((account) => (
            <div
              key={account.address}
              className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-border p-4"
            >
              <div>
                <p className="font-medium">
                  +{account.address.replace("whatsapp-web:", "")}
                </p>
                <p className="text-sm text-muted-foreground">
                  WhatsApp Web ·{" "}
                  {health[account.address] ??
                    (account.status === "connected"
                      ? t("Conectado")
                      : t("Desconectado"))}
                </p>
              </div>
              {owner && (
                <div className="flex flex-wrap gap-2">
                  <Button
                    className="secondary"
                    disabled={busy}
                    onClick={() => void accountAction(account.address)}
                  >
                    {t("Actualizar estado")}
                  </Button>
                  <Button
                    className="secondary"
                    disabled={busy}
                    onClick={() => void accountAction(account.address, true)}
                  >
                    {t("Desconectar")}
                  </Button>
                </div>
              )}
            </div>
          ))}
      </SectionBody>
    </>
  );
}
