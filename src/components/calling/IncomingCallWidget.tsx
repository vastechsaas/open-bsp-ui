import { useCallback, useEffect, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  FunctionsHttpError,
  REALTIME_SUBSCRIBE_STATES,
} from "@supabase/supabase-js";
import { Phone, PhoneIncoming, PhoneOff, Mic, MicOff, X } from "lucide-react";
import { supabase } from "@/supabase/client";
import useBoundStore from "@/stores/useBoundStore";
import { useTranslation } from "@/hooks/useTranslation";
import DataTablePagination from "@/components/DataTablePagination";
import { createRejectedSessionCheck } from "@/utils/AuthSessionUtils";
import {
  IncomingCallSession,
  type CallCommand,
  type CallPhase,
  type IncomingCall,
} from "@/utils/IncomingCallSession";

type Page = { enabled: boolean; rows: IncomingCall[]; total: number };
const recheckRejectedCallSession = createRejectedSessionCheck({
  currentUser: () => useBoundStore.getState().ui.user,
  getUser: () => supabase.auth.getUser(),
  getSession: () => supabase.auth.getSession(),
  endLocalSession: () => supabase.auth.signOut({ scope: "local" }),
});
async function callRequest(body: Record<string, unknown>) {
  const response: { data: unknown; error: unknown } =
    await supabase.functions.invoke<unknown>("whatsapp-calling", {
      body,
      signal: AbortSignal.timeout(15000),
    });
  if (response.error) {
    const context: unknown =
      response.error instanceof FunctionsHttpError
        ? response.error.context
        : undefined;
    const status = context instanceof Response ? context.status : undefined;
    await recheckRejectedCallSession({ status });
    throw Object.assign(new Error("Calling unavailable"), { status });
  }
  return response.data;
}

// The build flag is off unless explicitly enabled on an approved test build.
export default function IncomingCallWidget() {
  const organization = useBoundStore((s) => s.ui.activeOrgId);
  const user = useBoundStore((s) => s.ui.user?.id);
  if (
    import.meta.env.VITE_WHATSAPP_CALLING_ENABLED !== "true" ||
    !organization ||
    !user
  )
    return null;
  return (
    <ScopedIncomingCalls
      key={`${organization}:${user}`}
      organization={organization}
      user={user}
    />
  );
}

function ScopedIncomingCalls({
  organization,
  user,
}: {
  organization: string;
  user: string;
}) {
  const { translate: t } = useTranslation();
  const client = useQueryClient();
  const audio = useRef<HTMLAudioElement>(null);
  const session = useRef<IncomingCallSession | null>(null);
  const [phase, setPhase] = useState<CallPhase>("idle");
  const [selected, setSelected] = useState<IncomingCall | null>(null);
  const [busy, setBusy] = useState(false);
  const busyRef = useRef(false);
  const [muted, setMuted] = useState(false);
  const [error, setError] = useState("");
  const [playbackBlocked, setPlaybackBlocked] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const activeConversation = useBoundStore((s) => s.ui.activeConvId);
  const current = useQuery({
    queryKey: ["whatsapp-calls", organization, user, "current"],
    queryFn: () =>
      callRequest({
        operation: "current",
        organization_id: organization,
      }) as Promise<Page>,
    retry: false,
    staleTime: 10000,
    refetchInterval: (query) =>
      !query.state.error && query.state.data?.enabled ? 15000 : false,
    refetchOnWindowFocus: true,
  });
  const history = useQuery({
    queryKey: [
      "whatsapp-calls",
      organization,
      user,
      "history",
      activeConversation,
      page,
      pageSize,
    ],
    queryFn: () =>
      callRequest({
        operation: "history",
        organization_id: organization,
        conversation_id: activeConversation || undefined,
        page,
        page_size: pageSize,
      }) as Promise<Page>,
    enabled: historyOpen,
    retry: false,
  });
  const changed = useCallback(() => {
    void client.invalidateQueries({
      queryKey: ["whatsapp-calls", organization, user],
    });
  }, [client, organization, user]);

  useEffect(() => {
    const controller = new IncomingCallSession({
      request: (body: CallCommand) => callRequest(body),
      getMedia: () =>
        navigator.mediaDevices.getUserMedia({
          audio: { echoCancellation: true, noiseSuppression: true },
          video: false,
        }),
      createPeer: (iceServers) => new RTCPeerConnection({ iceServers }),
      phase: setPhase,
      remote: (stream) => {
        if (audio.current) audio.current.srcObject = stream;
      },
      changed,
    });
    session.current = controller;
    const leaving = () => controller.dispose();
    window.addEventListener("pagehide", leaving);
    return () => {
      window.removeEventListener("pagehide", leaving);
      controller.dispose();
      session.current = null;
    };
  }, [changed]);

  useEffect(() => {
    if (!current.data?.enabled) return;
    const channel = supabase
      .channel(`whatsapp-calls:${organization}:${user}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "whatsapp_calls",
          filter: `organization_id=eq.${organization}`,
        },
        (payload) => {
          const next = payload.new as Partial<IncomingCall>;
          if (next.id === session.current?.callId && next.state === "ended")
            session.current?.remoteEnded();
          changed();
        },
      )
      .subscribe((status) => {
        if (status === REALTIME_SUBSCRIBE_STATES.SUBSCRIBED) changed();
      });
    return () => {
      void supabase.removeChannel(channel);
    };
  }, [changed, current.data?.enabled, organization, user]);

  useEffect(() => {
    if (phase !== "active" || !audio.current) return;
    audio.current.muted = false;
    void audio.current.play().catch(() => setPlaybackBlocked(true));
  }, [phase]);

  useEffect(() => {
    if (
      !selected ||
      !current.isSuccess ||
      current.isFetching ||
      phase === "idle"
    )
      return;
    if (
      !current.data.enabled ||
      (current.data.rows.length < 50 &&
        !current.data.rows.some(
          (call) => call.id === selected.id && call.state !== "ended",
        ))
    )
      session.current?.remoteEnded();
  }, [current.data, current.isFetching, current.isSuccess, phase, selected]);

  async function respond(call: IncomingCall, reject: boolean) {
    if (busyRef.current) return;
    busyRef.current = true;
    setBusy(true);
    setError("");
    setMuted(false);
    setPlaybackBlocked(false);
    setSelected(call);
    try {
      if (
        !reject &&
        (!window.isSecureContext ||
          !navigator.mediaDevices?.getUserMedia ||
          !window.RTCPeerConnection)
      )
        throw new Error("unsupported");
      if (reject) await session.current?.reject(call);
      else await session.current?.answer(call);
    } catch (failure) {
      const name = (failure as Error)?.name;
      if (name !== "AbortError")
        setError(
          name === "NotAllowedError"
            ? t("Permite el micrófono para contestar")
            : t("No se pudo conectar la llamada. Intenta de nuevo."),
        );
    } finally {
      busyRef.current = false;
      setBusy(false);
      changed();
    }
  }
  const ringing = current.data?.rows.find(
    (call) =>
      call.state === "ringing" && Date.parse(call.ring_expires_at) > Date.now(),
  );
  const active = phase !== "idle";
  if (current.isSuccess && !current.data.enabled && !active) return null;
  return (
    <aside
      className="fixed right-[16px] bottom-[90px] z-[90] w-[min(390px,calc(100vw-32px))] rounded-2xl border border-border bg-background text-foreground shadow-xl"
      aria-label={t("Llamadas de WhatsApp")}
    >
      <audio ref={audio} muted={phase !== "active"} />
      <div className="flex items-center gap-2 p-3">
        <PhoneIncoming size={18} />
        <span className="font-semibold flex-1">
          {t("Llamadas de WhatsApp")}
        </span>
        <button
          type="button"
          className="text-sm underline"
          onClick={() => {
            setHistoryOpen(!historyOpen);
            setPage(1);
          }}
        >
          {t("Historial de llamadas")}
        </button>
      </div>
      {current.isPending && (
        <p role="status" className="px-3 pb-3">
          {t("Cargando")}
        </p>
      )}
      {current.isError && (
        <div role="alert" className="px-3 pb-3">
          {t("Llamadas no disponibles")}{" "}
          <button
            type="button"
            className="underline"
            onClick={() => void current.refetch()}
          >
            {t("Reintentar")}
          </button>
        </div>
      )}
      {(active || ringing) && (
        <div
          className="border-t border-border p-3 space-y-3"
          aria-live="polite"
        >
          <p className="font-medium break-all">
            {active ? selected?.contact_address : ringing?.contact_address}
          </p>
          <p className="text-sm">
            {t(
              phase === "active"
                ? "Llamada en curso"
                : phase === "microphone"
                  ? "Preparando micrófono…"
                  : phase === "connecting"
                    ? "Conectando llamada…"
                    : "Llamada entrante",
            )}
          </p>
          <div className="flex flex-wrap gap-2">
            {!active && ringing && (
              <>
                <button
                  type="button"
                  disabled={busy}
                  className="rounded-lg bg-green-700 text-white px-3 py-2 disabled:opacity-50 inline-flex gap-2"
                  onClick={() => void respond(ringing, false)}
                >
                  <Phone size={16} />
                  {t("Contestar")}
                </button>
                <button
                  type="button"
                  disabled={busy}
                  className="rounded-lg bg-red-700 text-white px-3 py-2 disabled:opacity-50"
                  onClick={() => void respond(ringing, true)}
                >
                  {t("Rechazar")}
                </button>
              </>
            )}
            {phase === "active" && (
              <button
                type="button"
                className="border border-border rounded-lg p-2 inline-flex gap-2"
                aria-pressed={muted}
                onClick={() => {
                  session.current?.mute(!muted);
                  setMuted(!muted);
                }}
              >
                {muted ? <MicOff size={18} /> : <Mic size={18} />}
                {t(muted ? "Activar micrófono" : "Silenciar")}
              </button>
            )}
            {active && (
              <button
                type="button"
                className="rounded-lg bg-red-700 text-white px-3 py-2 inline-flex gap-2"
                onClick={() => void session.current?.end()}
              >
                <PhoneOff size={16} />
                {t("Colgar")}
              </button>
            )}
          </div>
          {playbackBlocked && (
            <button
              type="button"
              className="underline"
              onClick={() =>
                void audio.current
                  ?.play()
                  .then(() => setPlaybackBlocked(false))
                  .catch(() => {})
              }
            >
              {t("Activar audio")}
            </button>
          )}
        </div>
      )}
      {error && (
        <p role="alert" className="p-3 text-sm">
          {error}
        </p>
      )}
      {historyOpen && (
        <section className="border-t border-border p-3 space-y-3">
          <div className="flex justify-between gap-2">
            <h2 className="font-semibold">{t("Historial de llamadas")}</h2>
            <button
              aria-label={t("Cerrar")}
              onClick={() => setHistoryOpen(false)}
            >
              <X size={18} />
            </button>
          </div>
          <p className="text-xs text-muted-foreground">
            {t(
              activeConversation
                ? "Llamadas de esta conversación"
                : "Llamadas de la organización",
            )}
          </p>
          {history.isPending ? (
            <p role="status">{t("Cargando")}</p>
          ) : history.isError ? (
            <button
              className="underline"
              onClick={() => void history.refetch()}
            >
              {t("Reintentar")}
            </button>
          ) : (
            <ul className="max-h-[240px] overflow-y-auto space-y-2">
              {history.data?.rows.map((call) => (
                <li key={call.id} className="rounded-lg bg-muted p-2 text-sm">
                  <p className="break-all">{call.contact_address}</p>
                  <time dateTime={call.created_at}>
                    {new Date(call.created_at).toLocaleString()}
                  </time>
                  <p>
                    {t(
                      call.outcome === "completed"
                        ? "Finalizada"
                        : call.outcome === "failed"
                          ? "Fallida"
                          : call.outcome === "rejected"
                            ? "Rechazada"
                            : call.state === "ended"
                              ? "Resultado no confirmado"
                              : "Pendiente",
                    )}
                  </p>
                </li>
              ))}
            </ul>
          )}
          {history.isSuccess && !history.data.rows.length && (
            <p>{t("Sin llamadas")}</p>
          )}
          <DataTablePagination
            page={page}
            pageSize={pageSize}
            total={Number(history.data?.total ?? 0)}
            disabled={history.isFetching}
            onPageChange={setPage}
            onPageSizeChange={(size) => {
              setPageSize(size);
              setPage(1);
            }}
          />
        </section>
      )}
    </aside>
  );
}
