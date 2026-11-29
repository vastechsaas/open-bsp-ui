import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/supabase/client";
import useBoundStore from "@/stores/useBoundStore";
import { useTranslation } from "@/hooks/useTranslation";
import {
  consumeTikTokContext,
  TIKTOK_CONTEXT_KEY,
} from "@/utils/TikTokIntegrationUtils";
import { queryKeys } from "@/queries/queryKeys";
import Spinner from "@/components/Spinner";

export const Route = createFileRoute("/oauth/tiktok")({
  validateSearch: (search: Record<string, unknown>) => ({
    code: typeof search.code === "string" ? search.code : undefined,
    state: typeof search.state === "string" ? search.state : undefined,
    error: typeof search.error === "string" ? search.error : undefined,
  }),
  component: TikTokCallback,
});
function TikTokCallback() {
  const { translate: t } = useTranslation();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { code, state, error } = Route.useSearch();
  const ran = useRef(false);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    if (ran.current) return;
    ran.current = true;
    void (async () => {
      // Remove the short-lived code from the address bar; never persist it in query caches.
      window.history.replaceState(null, "", "/oauth/tiktok");
      if (error || !code || !state) {
        sessionStorage.removeItem(TIKTOK_CONTEXT_KEY);
        throw new Error("Authorization cancelled");
      }
      const {
        data: { session },
      } = await supabase.auth.getSession();
      const context = consumeTikTokContext(
        sessionStorage,
        state,
        useBoundStore.getState().ui.activeOrgId,
        session?.user.id,
      );
      const response = await supabase.functions.invoke(
        "tiktok-management/signup",
        { body: { organization_id: context.organizationId, state, code } },
      );
      if (response.error) throw new Error("TikTok connection failed");
      const current = useBoundStore.getState().ui;
      if (
        current.activeOrgId !== context.organizationId ||
        current.user?.id !== context.userId
      )
        throw new Error("Account changed");
      await queryClient.invalidateQueries({
        queryKey: queryKeys.organizations.addresses(context.organizationId),
      });
      await navigate({ to: "/integrations/tiktok", replace: true });
    })().catch(() => setFailed(true));
  }, [code, state, error, navigate, queryClient]);
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-6 bg-background p-6 text-foreground">
      <img
        src="/SocialConnectLarge.png"
        alt="Social Connect"
        className="h-36 w-36 object-contain"
      />
      {failed ? (
        <>
          <p role="alert">
            {t(
              "No se pudo completar la operación de TikTok. Revisá la conexión y reintentá.",
            )}
          </p>
          <Link className="text-primary underline" to="/integrations/tiktok">
            {t("Reintentar")}
          </Link>
        </>
      ) : (
        <>
          <Spinner size={28} />
          <p role="status">{t("Conectando TikTok…")}</p>
        </>
      )}
    </main>
  );
}
