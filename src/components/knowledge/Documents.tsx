import { useEffect, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase, type Database } from "@/supabase/client";
import { useTranslation } from "@/hooks/useTranslation";
import { useDebouncedValue } from "@/hooks/useDebouncedValue";
import DataTablePagination from "@/components/DataTablePagination";
import Library from "./Library";
import { panel, input, button, primary } from "./styles";
import { documentTypes, documentBusy, uploadMetadata } from "./document-upload";
import { FileText, Upload, ArrowRight } from "lucide-react";
import { statusTone } from "./presentation";

type Doc =
  Database["public"]["Functions"]["list_knowledge_documents_page"]["Returns"][number];
type Agent = { id: string; name: string };
type Upload = {
  document: string;
  version: string;
  path: string;
  token?: string;
  state: string;
  duplicate: boolean;
};
type Props = { org: string; agents: Agent[] };
async function invoke<T>(body: Record<string, unknown>): Promise<T> {
  const result = await supabase.functions.invoke<T>("knowledge-documents", {
    body,
  });
  if (result.error) {
    const context: unknown = (result.error as { context?: unknown }).context;
    if (context instanceof Response) {
      const detail = (await context
        .clone()
        .json()
        .catch(() => null)) as { error?: string } | null;
      if (detail?.error) throw Error(detail.error);
    }
    throw Error("documents_unavailable");
  }
  if (!result.data) throw Error("documents_unavailable");
  return result.data;
}
export default function Documents({ org, agents }: Props) {
  const { translate: t } = useTranslation();
  const cache = useQueryClient();
  const [page, setPage] = useState(1),
    [size, setSize] = useState(10),
    [search, setSearch] = useState(""),
    [state, setState] = useState("");
  const term = useDebouncedValue(search);
  const [selected, setSelected] = useState<Doc>(),
    [version, setVersion] = useState(""),
    [versionPage, setVersionPage] = useState(1);
  const [versionSize, setVersionSize] = useState(10);
  const [file, setFile] = useState<File>(),
    [title, setTitle] = useState(""),
    [category, setCategory] = useState(""),
    [branch, setBranch] = useState("");
  const [replacing, setReplacing] = useState(false),
    [agent, setAgent] = useState("");
  const [ordinals, setOrdinals] = useState<number[]>([]),
    [question, setQuestion] = useState(""),
    [answer, setAnswer] = useState("");
  const manualRequest = useRef(crypto.randomUUID());
  const reviewHeading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (selected) reviewHeading.current?.focus();
  }, [selected]);
  const [replaceOlder, setReplaceOlder] = useState(false),
    [acknowledge, setAcknowledge] = useState(false);
  const settings = useQuery({
    queryKey: ["documentSettings", org],
    queryFn: async () =>
      (
        await supabase
          .from("knowledge_document_settings")
          .select("enabled")
          .eq("organization_id", org)
          .maybeSingle()
          .throwOnError()
      ).data?.enabled ?? false,
  });
  const list = useQuery({
    queryKey: ["documents", org, page, size, term, state],
    queryFn: async () => {
      const { data } = await supabase
        .rpc("list_knowledge_documents_page", {
          p_organization_id: org,
          p_page: page,
          p_page_size: size,
          p_search: term,
          p_state: state,
        })
        .throwOnError();
      return { rows: data, total: Number(data[0]?.total_count ?? 0) };
    },
    refetchInterval: (q) =>
      q.state.data?.rows.some((d) => documentBusy(d.state)) ? 5000 : false,
  });
  const versions = useQuery({
    queryKey: ["documentVersions", org, selected?.id, versionPage, versionSize],
    enabled: !!selected,
    queryFn: async () => {
      const { data } = await supabase
        .rpc("list_knowledge_document_versions_page", {
          p_organization_id: org,
          p_document: selected!.id,
          p_page: versionPage,
          p_page_size: versionSize,
        })
        .throwOnError();
      return { rows: data, total: Number(data[0]?.total_count ?? 0) };
    },
    refetchInterval: (q) =>
      q.state.data?.rows.some((v) => documentBusy(v.state)) ? 5000 : false,
  });
  const currentVersion = versions.data?.rows.find((v) => v.id === version);
  useEffect(() => {
    if (!version && versions.data?.rows[0])
      setVersion(versions.data.rows[0].id);
  }, [version, versions.data]);
  const jobs = useQuery({
    queryKey: ["documentJobs", org, version],
    enabled: !!version,
    queryFn: async () =>
      (
        await supabase
          .from("knowledge_document_jobs")
          .select("kind,status,cursor,calls,error_code,updated_at")
          .eq("organization_id", org)
          .eq("version_id", version)
          .limit(2)
          .throwOnError()
      ).data,
    refetchInterval: (q) =>
      q.state.data?.some((j) => documentBusy(j.status)) ? 5000 : false,
  });
  const sections = useQuery({
    queryKey: ["documentText", org, version],
    enabled: !!version && currentVersion?.state === "ready",
    staleTime: Infinity,
    queryFn: async () => {
      const { data } = await supabase
        .from("knowledge_document_versions")
        .select("sections")
        .eq("organization_id", org)
        .eq("id", version)
        .single()
        .throwOnError();
      return data.sections as {
        ordinal: number;
        label: string;
        text: string;
      }[];
    },
  });
  const checkpoint = jobs.data?.map((j) => j.updated_at).join("|");
  useEffect(() => {
    if (version && checkpoint) {
      void cache.invalidateQueries({ queryKey: ["knowledge", org, version] });
      void cache.invalidateQueries({ queryKey: ["documents", org] });
    }
  }, [checkpoint, version, org, cache]);
  const refresh = async () => {
    await Promise.all([
      cache.invalidateQueries({ queryKey: ["documents", org] }),
      cache.invalidateQueries({ queryKey: ["documentVersions", org] }),
      cache.invalidateQueries({ queryKey: ["documentJobs", org] }),
      cache.invalidateQueries({ queryKey: ["knowledge", org] }),
    ]);
  };
  const action = useMutation({
    mutationFn: async (body: Record<string, unknown>) =>
      invoke({ org, ...body }),
    onSuccess: refresh,
  });
  const upload = useMutation({
    mutationFn: async () => {
      if (!file) throw Error("invalid_file");
      const metadata = await uploadMetadata(file);
      const result = await invoke<Upload>({
        org,
        action: "upload",
        ...(replacing
          ? { document: selected!.id, revision: selected!.revision }
          : {}),
        payload: { ...metadata, title, category, branch },
      });
      if (result.token) {
        const stored = await supabase.storage
          .from("knowledge-documents")
          .uploadToSignedUrl(result.path, result.token, file, {
            contentType: documentTypes[metadata.extension],
            upsert: false,
          });
        if (stored.error) {
          // A previous upload may have succeeded before the browser lost its response.
          // Confirm verifies server-side size/hash; it never overwrites an object.
          await invoke({ org, action: "confirm", version: result.version });
        }
      }
      await invoke({ org, action: "confirm", version: result.version });
      return result;
    },
    onSuccess: async (result) => {
      setFile(undefined);
      const wasReplacing = replacing;
      setReplacing(false);
      await refresh();
      if (wasReplacing) setVersion(result.version);
      else {
        setSelected(undefined);
        setVersion("");
      }
    },
  });
  const manual = useMutation({
    mutationFn: async () => {
      return invoke({
        org,
        action: "manual",
        version,
        payload: {
          question,
          answer,
          sections: ordinals,
          request: manualRequest.current,
        },
      });
    },
    onSuccess: async () => {
      manualRequest.current = crypto.randomUUID();
      setQuestion("");
      setAnswer("");
      await refresh();
    },
  });
  const download = useMutation({
    mutationFn: async () => {
      const result = await invoke<{ url: string }>({
        org,
        action: "download",
        version,
      });
      const link = document.createElement("a");
      link.href = result.url;
      link.target = "_blank";
      link.rel = "noopener noreferrer";
      link.click();
    },
  });
  const labels: Record<string, string> = {
    uploading: t("Subiendo"),
    queued: t("En cola"),
    extracting: t("Extrayendo texto"),
    ready: t("Listo para revisar"),
    failed: t("Error"),
    processing: t("Procesando"),
    finished: t("Finalizado"),
    review: t("Requiere revisión"),
    cancelled: t("Cancelado"),
  };
  const error = action.error ?? upload.error ?? manual.error ?? download.error;
  const explain = (code: string) => {
    if (code === "provider_key_required")
      return t(
        "Configura una clave de IA en el agente seleccionado o crea los borradores manualmente.",
      );
    if (code === "retry_unavailable")
      return t(
        "Espera 30 segundos y vuelve a comprobar el estado antes de reintentar.",
      );
    if (code === "confirm_replacement" || code === "review_conflicts")
      return t("Revisa los conflictos antes de publicar.");
    if (
      code === "generation_review_required" ||
      code === "generation_uncertain" ||
      code === "generation_no_progress"
    )
      return t(
        "La llamada de IA no pudo confirmarse. Revisa los borradores antes de reintentar; puede haber un costo adicional.",
      );
    if (code === "no_readable_text")
      return t(
        "No se encontró texto legible. Los documentos escaneados requieren OCR y no se admiten todavía.",
      );
    if (code === "candidate_limit" || code === "generation_limit")
      return t(
        "Se alcanzó el límite de 50 borradores o 10 llamadas de IA. Revisa los resultados o divide el documento.",
      );
    if (code === "encrypted_pdf")
      return t("Sube una copia del PDF sin contraseña.");
    if (
      code === "invalid_file" ||
      code === "text_limit" ||
      code === "expanded_limit" ||
      code === "section_limit" ||
      code === "page_limit"
    )
      return t(
        "Archivo no válido o demasiado grande. Usa PDF con texto, DOCX, TXT o Markdown: máximo 10 MiB, 100 páginas y 200.000 caracteres.",
      );
    return t(
      "No se pudo completar la operación. Revisa el acceso, los límites y el estado actual antes de reintentar.",
    );
  };
  const choose = (doc: Doc) => {
    setSelected(doc);
    setTitle(doc.title);
    setCategory(doc.category);
    setBranch(doc.branch);
    setVersion(doc.version_id);
    setVersionPage(1);
    setOrdinals([]);
    setReplacing(false);
    action.reset();
  };
  const latestSelected =
    list.data?.rows.find((d) => d.id === selected?.id) ?? selected;
  return (
    <section className={panel}>
      <h2 className="text-xl font-semibold flex items-center gap-3">
        {t("Documentos")}{" "}
        <span className="knowledge-badge">{list.data?.total ?? "…"}</span>
      </h2>
      <p className="text-muted-foreground">
        {t(
          "Subir un documento no publica respuestas ni activa el agente. Revisa cada borrador antes de publicar.",
        )}
      </p>
      {settings.isPending ? (
        <p>{t("Cargando…")}</p>
      ) : settings.isError ? (
        <button className={button} onClick={() => void settings.refetch()}>
          {t("Reintentar")}
        </button>
      ) : !settings.data ? (
        <p>
          {t(
            "La carga de documentos no está habilitada para esta organización.",
          )}
        </p>
      ) : (
        <details className="knowledge-doc-upload rounded-lg border border-border p-4">
          <summary>
            <Upload size={18} />
            {t("Subir y extraer")}
          </summary>
          <form
            className="grid gap-3 md:grid-cols-2"
            onSubmit={(e) => {
              e.preventDefault();
              upload.mutate();
            }}
          >
            <label>
              {t("Título")}
              <input
                required
                maxLength={160}
                className={input}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
              />
            </label>
            <label>
              {t("Archivo")}
              <input
                required
                type="file"
                accept=".pdf,.docx,.txt,.md"
                className={input}
                onChange={(e) => setFile(e.target.files?.[0])}
              />
            </label>
            <label>
              {t("Categoría")}
              <input
                maxLength={80}
                className={input}
                value={category}
                onChange={(e) => setCategory(e.target.value)}
              />
            </label>
            <label>
              {t("Sucursal")}
              <input
                maxLength={120}
                className={input}
                value={branch}
                onChange={(e) => setBranch(e.target.value)}
              />
            </label>
            <p className="text-muted-foreground md:col-span-2">
              {t(
                "PDF con texto, DOCX, TXT o Markdown. Máximo 10 MiB, 100 páginas y 200.000 caracteres. Sin OCR.",
              )}
            </p>
            {selected && (
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={replacing}
                  onChange={(e) => setReplacing(e.target.checked)}
                />
                {t("Crear una nueva versión del documento seleccionado")}
              </label>
            )}
            <button disabled={upload.isPending || !file} className={primary}>
              {upload.isPending ? t("Subiendo…") : t("Subir y extraer")}
            </button>
          </form>
        </details>
      )}
      {error && <p role="alert">{explain(error.message)}</p>}
      {upload.isSuccess && (
        <p role="status">
          {t(
            "Documento registrado. La extracción continuará en segundo plano.",
          )}
        </p>
      )}
      <div className="knowledge-filters">
        <input
          className={input}
          placeholder={t("Buscar")}
          aria-label={t("Buscar")}
          value={search}
          onChange={(e) => {
            setSearch(e.target.value);
            setPage(1);
          }}
        />
        <select
          className={input}
          aria-label={t("Estado")}
          value={state}
          onChange={(e) => {
            setState(e.target.value);
            setPage(1);
          }}
        >
          <option value="">{t("Todos")}</option>
          {[
            "uploading",
            "queued",
            "extracting",
            "ready",
            "failed",
            "disabled",
          ].map((s) => (
            <option key={s} value={s}>
              {labels[s] ?? t("Desactivado")}
            </option>
          ))}
        </select>
      </div>
      {list.isPending ? (
        <p>{t("Cargando…")}</p>
      ) : list.isError ? (
        <button className={button} onClick={() => void list.refetch()}>
          {t("Reintentar")}
        </button>
      ) : (
        <>
          {!list.data.rows.length && <p>{t("No hay documentos.")}</p>}
          {!!list.data.rows.length && (
            <div
              className="knowledge-doc-grid knowledge-table-head"
              aria-hidden="true"
            >
              <span>{t("Documentos")}</span>
              <span>{t("Estado")}</span>
              <span>{t("Actualizado")}</span>
              <span>{t("Revisar")}</span>
            </div>
          )}
          {list.data.rows.map((d) => (
            <article
              key={d.id}
              className="knowledge-row knowledge-doc-grid flex flex-wrap items-center justify-between gap-3"
            >
              <div className="flex gap-3 items-center min-w-0">
                <FileText
                  size={23}
                  className="text-muted-foreground shrink-0"
                />
                <div className="min-w-0">
                  <h3 className="font-medium">
                    {d.title} · v{d.number}
                  </h3>
                  <p className="text-xs text-muted-foreground">
                    {d.answer_count} {t("Respuestas")}
                  </p>
                </div>
              </div>
              <span
                className="knowledge-badge w-fit"
                data-tone={statusTone(d.disabled ? "disabled" : d.state)}
              >
                {d.disabled ? t("Desactivado") : labels[d.state]}
              </span>
              <time
                dateTime={d.updated_at}
                className="text-xs text-muted-foreground"
              >
                {new Date(d.updated_at).toLocaleString()}
              </time>
              <button
                className={button + " text-primary"}
                onClick={() => choose(d)}
              >
                {t("Revisar")}
                <ArrowRight size={15} />
              </button>
            </article>
          ))}
          <DataTablePagination
            page={page}
            pageSize={size}
            total={list.data.total}
            disabled={list.isFetching}
            onPageChange={setPage}
            onPageSizeChange={(n) => {
              setSize(n);
              setPage(1);
            }}
          />
        </>
      )}
      {selected && (
        <section className="space-y-4 border-t border-border pt-4">
          <h3
            ref={reviewHeading}
            tabIndex={-1}
            className="font-semibold text-lg"
          >
            {selected.title}
          </h3>
          <div className="flex flex-wrap gap-2">
            <button
              className={button}
              disabled={action.isPending}
              onClick={() => {
                if (
                  confirm(
                    latestSelected?.disabled
                      ? t(
                          "¿Habilitar este documento y sus respuestas publicadas?",
                        )
                      : t(
                          "¿Desactivar el documento? Sus respuestas vinculadas dejarán de estar disponibles para el agente.",
                        ),
                  )
                )
                  action.mutate({
                    action: latestSelected?.disabled ? "enable" : "disable",
                    document: selected.id,
                    revision: latestSelected?.revision,
                  });
              }}
            >
              {latestSelected?.disabled ? t("Habilitar") : t("Desactivar")}
            </button>
            <button
              className={button}
              disabled={action.isPending}
              onClick={() => {
                if (
                  confirm(
                    t(
                      "¿Cancelar los trabajos pendientes? Las respuestas existentes no se eliminan.",
                    ),
                  )
                )
                  action.mutate({
                    action: "cancel",
                    document: selected.id,
                    revision: latestSelected?.revision,
                  });
              }}
            >
              {t("Cancelar procesamiento")}
            </button>
            <button
              className={button}
              disabled={download.isPending || !version}
              onClick={() => download.mutate()}
            >
              {t("Descargar original")}
            </button>
          </div>
          {versions.isPending ? (
            <p>{t("Cargando…")}</p>
          ) : versions.isError ? (
            <button className={button} onClick={() => void versions.refetch()}>
              {t("Reintentar")}
            </button>
          ) : (
            <>
              <label>
                {t("Versión")}
                <select
                  className={input}
                  value={version}
                  onChange={(e) => {
                    setVersion(e.target.value);
                    setOrdinals([]);
                  }}
                >
                  {versions.data.rows.map((v) => (
                    <option value={v.id} key={v.id}>
                      v{v.number} · {labels[v.state]}
                    </option>
                  ))}
                </select>
              </label>
              <DataTablePagination
                page={versionPage}
                pageSize={versionSize}
                total={versions.data.total}
                disabled={versions.isFetching}
                onPageChange={(n) => {
                  setVersionPage(n);
                  setVersion("");
                }}
                onPageSizeChange={(n) => {
                  setVersionSize(n);
                  setVersionPage(1);
                  setVersion("");
                }}
              />
            </>
          )}
          {currentVersion?.error_code && (
            <p role="alert">{explain(currentVersion.error_code)}</p>
          )}
          {jobs.isError ? (
            <button className={button} onClick={() => void jobs.refetch()}>
              {t("Reintentar")}
            </button>
          ) : (
            jobs.data?.map((j) => (
              <div key={j.kind} className="rounded-lg bg-muted p-3">
                <p>
                  {j.kind === "extract"
                    ? t("Extracción")
                    : t("Generación de borradores")}{" "}
                  · {labels[j.status]} · {j.cursor} {t("Secciones procesadas")}
                  {j.kind === "generate" && (
                    <>
                      {" "}
                      · {j.calls}/10 {t("Llamadas de IA")}
                    </>
                  )}
                </p>
                {j.error_code && <p>{explain(j.error_code)}</p>}
                {["failed", "review", "cancelled"].includes(j.status) &&
                  j.error_code !== "candidate_limit" &&
                  (j.kind !== "generate" || j.calls < 10) && (
                    <button
                      className={button}
                      disabled={
                        action.isPending ||
                        !settings.data ||
                        latestSelected?.disabled
                      }
                      onClick={() => {
                        if (
                          j.kind === "generate" &&
                          !confirm(
                            t(
                              "Revisa los borradores primero. Reintentar la IA puede generar un costo adicional. ¿Continuar?",
                            ),
                          )
                        )
                          return;
                        action.mutate({
                          action: "retry",
                          version,
                          payload: {
                            kind: j.kind,
                            confirm_cost: j.kind === "generate",
                          },
                        });
                      }}
                    >
                      {t("Reintentar")}
                    </button>
                  )}
              </div>
            ))
          )}
          {currentVersion?.state === "ready" && (
            <>
              <p className="text-muted-foreground">
                {t(
                  "El texto extraído puede perder formato o tablas. Comprueba los horarios, las sucursales y los datos antes de aprobar.",
                )}
              </p>
              {sections.isPending ? (
                <p>{t("Cargando…")}</p>
              ) : sections.isError ? (
                <button
                  className={button}
                  onClick={() => void sections.refetch()}
                >
                  {t("Reintentar")}
                </button>
              ) : (
                sections.data.map((s) => (
                  <details
                    key={s.ordinal}
                    className="border border-border rounded-lg p-3"
                  >
                    <summary>
                      {s.ordinal} · {s.label}
                    </summary>
                    <pre className="whitespace-pre-wrap break-words font-sans text-sm max-h-64 overflow-y-auto my-3">
                      {s.text}
                    </pre>
                    <label>
                      <input
                        type="checkbox"
                        checked={ordinals.includes(s.ordinal)}
                        disabled={
                          !ordinals.includes(s.ordinal) && ordinals.length >= 5
                        }
                        onChange={(e) =>
                          setOrdinals(
                            e.target.checked
                              ? [...ordinals, s.ordinal]
                              : ordinals.filter((n) => n !== s.ordinal),
                          )
                        }
                      />{" "}
                      {t("Usar como fuente del borrador manual")}
                    </label>
                  </details>
                ))
              )}
              <form
                className="space-y-3"
                onSubmit={(e) => {
                  e.preventDefault();
                  manual.mutate();
                }}
              >
                <h4 className="font-medium">
                  {t("Crear borrador manual sin IA")}
                </h4>
                <label>
                  {t("Pregunta")}
                  <input
                    required
                    maxLength={300}
                    className={input}
                    value={question}
                    onChange={(e) => setQuestion(e.target.value)}
                  />
                </label>
                <label>
                  {t("Respuesta")}
                  <textarea
                    required
                    maxLength={4000}
                    className={input}
                    value={answer}
                    onChange={(e) => setAnswer(e.target.value)}
                  />
                </label>
                <button
                  className={primary}
                  disabled={
                    manual.isPending ||
                    !ordinals.length ||
                    !settings.data ||
                    latestSelected?.disabled
                  }
                >
                  {t("Guardar borrador")}
                </button>
              </form>
              <div className="space-y-2">
                <label>
                  {t("Agente")}
                  <select
                    className={input}
                    value={agent || agents[0]?.id || ""}
                    onChange={(e) => setAgent(e.target.value)}
                  >
                    {agents.map((a) => (
                      <option value={a.id} key={a.id}>
                        {a.name}
                      </option>
                    ))}
                  </select>
                </label>
                <p>
                  {t(
                    "La generación usa la clave del agente seleccionado y puede tener costo. No envía mensajes ni activa el agente. Máximo 50 borradores por versión.",
                  )}
                </p>
                <button
                  className={button}
                  disabled={
                    action.isPending ||
                    !agents.length ||
                    !settings.data ||
                    latestSelected?.disabled ||
                    !!jobs.data?.some((j) => j.kind === "generate")
                  }
                  onClick={() => {
                    if (
                      confirm(
                        t(
                          "¿Preparar borradores con IA? Puede tener costo. Revisa cada respuesta antes de publicar.",
                        ),
                      )
                    )
                      action.mutate({
                        action: "generate",
                        version,
                        payload: {
                          agent: agent || agents[0]?.id,
                          confirm_cost: true,
                        },
                      });
                  }}
                >
                  {t("Generar borradores con IA")}
                </button>
              </div>
              <div className="space-y-2 rounded-lg bg-muted p-3">
                <label className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={replaceOlder}
                    onChange={(e) => setReplaceOlder(e.target.checked)}
                  />
                  {t(
                    "Al publicar, reemplazar respuestas con la misma pregunta de versiones anteriores de este documento",
                  )}
                </label>
                <label className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={acknowledge}
                    onChange={(e) => setAcknowledge(e.target.checked)}
                  />
                  {t(
                    "He revisado los posibles conflictos con otras respuestas publicadas",
                  )}
                </label>
                <p>
                  {t(
                    "Solo las respuestas publicadas se usan normalmente. La prueba puede incluir borradores explícitamente.",
                  )}
                </p>
              </div>
              <Library
                key={version}
                org={org}
                documentVersion={version}
                publishOptions={{
                  replace_older: replaceOlder,
                  acknowledge_conflicts: acknowledge,
                }}
              />
            </>
          )}
        </section>
      )}
    </section>
  );
}
