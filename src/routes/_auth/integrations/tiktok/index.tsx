import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { Music2 } from "lucide-react";
import SectionHeader from "@/components/SectionHeader";
import SectionBody from "@/components/SectionBody";
import Button from "@/components/Button";
import { useTranslation } from "@/hooks/useTranslation";
import { useCurrentAgent } from "@/queries/useAgents";
import { useOrganizationsAddresses } from "@/queries/useOrganizationsAddresses";
import { supabase } from "@/supabase/client";
import useBoundStore from "@/stores/useBoundStore";
import { TIKTOK_CONTEXT_KEY } from "@/utils/TikTokIntegrationUtils";
import { useQueryClient } from "@tanstack/react-query";
import { queryKeys } from "@/queries/queryKeys";

export const Route = createFileRoute("/_auth/integrations/tiktok/")({
  component: TikTokIntegration,
});
function TikTokIntegration() {
  const { translate: t } = useTranslation();
  const organizationId = useBoundStore((state) => state.ui.activeOrgId);
  const userId = useBoundStore((state) => state.ui.user?.id);
  const { data: agent } = useCurrentAgent();
  const query = useOrganizationsAddresses();
  const queryClient = useQueryClient();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  const owner = agent?.extra?.role === "owner";
  const current = () =>
    useBoundStore.getState().ui.activeOrgId === organizationId &&
    useBoundStore.getState().ui.user?.id === userId;
  async function connect() {
    if (busy || !owner || !organizationId || !userId) return;
    setBusy(true);
    setError(false);
    try {
      const response = await supabase.functions.invoke<{
        url: string;
        state: string;
      }>("tiktok-management/authorize", {
        body: { organization_id: organizationId },
      });
      const data = response.data;
      if (response.error || !data || !current())
        throw new Error("Connection changed");
      const url = new URL(data.url);
      if (url.origin !== "https://www.tiktok.com")
        throw new Error("Invalid authorization destination");
      sessionStorage.setItem(
        TIKTOK_CONTEXT_KEY,
        JSON.stringify({
          state: data.state,
          organizationId,
          userId,
          createdAt: Date.now(),
        }),
      );
      window.location.assign(url);
    } catch {
      sessionStorage.removeItem(TIKTOK_CONTEXT_KEY);
      setError(true);
      setBusy(false);
    }
  }
  async function disconnect(address: string) {
    if (
      busy ||
      !owner ||
      !current() ||
      !window.confirm(t("¿Desconectar esta cuenta de TikTok?"))
    )
      return;
    setBusy(true);
    setError(false);
    try {
      const response = await supabase.functions.invoke(
        "tiktok-management/signup",
        {
          method: "DELETE",
          body: { organization_id: organizationId, address },
        },
      );
      if (response.error) throw new Error("TikTok disconnection failed");
    } catch {
      if (current()) setError(true);
    } finally {
      await queryClient.invalidateQueries({
        queryKey: queryKeys.organizations.addresses(organizationId),
      });
      if (current()) setBusy(false);
    }
  }
  return (
    <>
      <SectionHeader title="TikTok" />
      <SectionBody className="gap-5">
        <p className="text-sm text-muted-foreground">
          {t(
            "Conectá una cuenta de empresa de TikTok para recibir mensajes y responder desde el Centro de chat. La disponibilidad depende de los permisos aprobados por TikTok.",
          )}
        </p>
        {error && (
          <p role="alert" className="text-destructive">
            {t(
              "No se pudo completar la operación de TikTok. Revisá la conexión y reintentá.",
            )}
          </p>
        )}
        <Button
          className="primary w-fit"
          disabled={!owner || busy}
          loading={busy}
          onClick={() => void connect()}
        >
          {t("Conectar TikTok")}
        </Button>
        {query.isPending && <p role="status">{t("Cargando...")}</p>}
        {query.isError && (
          <Button
            className="secondary w-fit"
            onClick={() => void query.refetch()}
          >
            {t("Reintentar")}
          </Button>
        )}
        {query.data
          ?.filter((account) => account.service === "tiktok")
          .map((account) => (
            <div
              key={account.address}
              className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-border p-4"
            >
              <div className="flex items-center gap-3">
                <Music2 size={24} />
                <div>
                  <p className="font-medium">
                    {account.extra &&
                    "username" in account.extra &&
                    typeof account.extra.username === "string" &&
                    account.extra.username
                      ? "@" + account.extra.username
                      : account.address}
                  </p>
                  <p className="text-sm text-muted-foreground">
                    {account.status !== "connected"
                      ? t("Desconectado")
                      : account.extra &&
                          "needs_reauth" in account.extra &&
                          account.extra.needs_reauth
                        ? t("Requiere reconexión")
                        : t("Conectado")}
                  </p>
                </div>
              </div>
              {account.status === "connected" && (
                <Button
                  className="secondary"
                  disabled={!owner || busy}
                  onClick={() => void disconnect(account.address)}
                >
                  {t("Desconectar")}
                </Button>
              )}
            </div>
          ))}
      </SectionBody>
    </>
  );
}
