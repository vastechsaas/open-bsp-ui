import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase, type Database } from "@/supabase/client";
import DataTablePagination from "@/components/DataTablePagination";
import { useDebouncedValue } from "@/hooks/useDebouncedValue";
import { useTranslation } from "@/hooks/useTranslation";
import { panel, input, button, primary } from "./styles";
import { ChevronRight } from "lucide-react";
import { statusTone } from "./presentation";
import Review from "./Review";
type Item =
  Database["public"]["Functions"]["list_knowledge_page"]["Returns"][number];
type Change = Database["public"]["Functions"]["change_knowledge_entry"]["Args"];
export default function Library({
  org,
  documentVersion,
  publishOptions,
}: {
  org: string;
  documentVersion?: string;
  publishOptions?: { replace_older: boolean; acknowledge_conflicts: boolean };
}) {
  const { translate: t } = useTranslation();
  const cache = useQueryClient();
  const [page, setPage] = useState(1);
  const [size, setSize] = useState(10);
  const [search, setSearch] = useState({
    p_search: "",
    p_category: "",
    p_branch: "",
    p_state: "",
  });
  const filters = useDebouncedValue(search);
  const [edit, setEdit] = useState<Item | null>();
  const [history, setHistory] = useState<Item>();
  const [before, setBefore] = useState<number>();
  const list = useQuery({
    queryKey: ["knowledge", org, documentVersion ?? "", page, size, filters],
    queryFn: async () => {
      const { data } = documentVersion
        ? await supabase
            .rpc("list_knowledge_document_answers_page", {
              p_organization_id: org,
              p_version: documentVersion,
              p_page: page,
              p_page_size: size,
              ...filters,
            })
            .throwOnError()
        : await supabase
            .rpc("list_knowledge_page", {
              p_organization_id: org,
              p_page: page,
              p_page_size: size,
              ...filters,
            })
            .throwOnError();
      return { rows: data, total: Number(data[0]?.total_count ?? 0) };
    },
  });
  const versions = useQuery({
    queryKey: ["knowledge", org, "versions", history?.id, before],
    enabled: !!history,
    queryFn: async () => {
      let query = supabase
        .from("knowledge_entry_revisions")
        .select(
          "question,answer,actor,created_at,version,branch,source,aliases,tags,category",
        )
        .eq("organization_id", org)
        .eq("entry_id", history!.id)
        .in("action", ["publish", "restore"]);
      if (before) query = query.lt("version", before);
      return (
        await query
          .order("version", { ascending: false })
          .limit(11)
          .throwOnError()
      ).data;
    },
  });
  const change = useMutation({
    mutationFn: async (args: Omit<Change, "p_organization_id">) => {
      if (documentVersion && args.p_action === "publish") {
        await supabase
          .rpc("manage_knowledge_document", {
            p_organization_id: org,
            p_action: "publish",
            p_version: documentVersion,
            p_payload: {
              entries: [{ id: args.p_id, version: args.p_version }],
              ...publishOptions,
            },
          })
          .throwOnError();
        return;
      }
      await supabase
        .rpc("change_knowledge_entry", { ...args, p_organization_id: org })
        .throwOnError();
    },
    onSuccess: async () => {
      setEdit(undefined);
      setHistory(undefined);
      setPage(1);
      await cache.invalidateQueries({ queryKey: ["knowledge", org] });
    },
    onError: () => list.refetch(),
  });
  const states: Record<string, string> = {
    draft: t("Borrador"),
    published: t("Publicado"),
    disabled: t("Desactivado"),
  };
  const error = change.isError && (
    <p role="alert">
      {documentVersion
        ? t(
            "No se guardó. Revisa los conflictos, la selección y la versión actual antes de publicar.",
          )
        : t("No se guardó. Actualiza la página y vuelve a intentarlo.")}
    </p>
  );
  const fields = [
    ["question", t("Pregunta"), 300],
    ["answer", t("Respuesta"), 4000],
    ["aliases", t("Variaciones (una por línea)"), 9000],
    ["tags", t("Etiquetas (separadas por comas)"), 1000],
    ["category", t("Categoría"), 80],
    ["branch", t("Sucursal"), 120],
    ["source", t("Fuente"), 1000],
  ] as const;
  if (edit !== undefined)
    return (
      <form
        className={panel}
        onSubmit={(e) => {
          e.preventDefault();
          const form = new FormData(e.currentTarget);
          const field = (key: string) => {
            const value = form.get(key);
            return typeof value === "string" ? value : "";
          };
          const parts = (key: string, sep: string) =>
            field(key)
              .split(sep)
              .map((s) => s.trim())
              .filter(Boolean);
          change.mutate({
            p_action: "save",
            p_version: edit?.version ?? 0,
            p_id: edit?.id,
            p_content: {
              question: field("question"),
              answer: field("answer"),
              category: field("category"),
              branch: field("branch"),
              source: field("source"),
              aliases: parts("aliases", "\n"),
              tags: parts("tags", ","),
            },
          });
        }}
      >
        <h2 className="text-lg font-semibold">{t("Guardar borrador")}</h2>
        <div className="grid gap-4 md:grid-cols-2">
          {fields.map(([key, label, max]) => {
            const field = {
              name: key,
              maxLength: max,
              required: key === "question" || key === "answer",
              className: input,
              defaultValue:
                key === "aliases"
                  ? edit?.aliases.join("\n")
                  : key === "tags"
                    ? edit?.tags.join(", ")
                    : edit?.[key],
            };
            return (
              <label
                key={key}
                className={
                  ["question", "answer", "source"].includes(key)
                    ? "md:col-span-2"
                    : ""
                }
              >
                {label}
                {key === "answer" || key === "aliases" ? (
                  <textarea {...field} rows={key === "answer" ? 5 : 3} />
                ) : (
                  <input {...field} />
                )}
              </label>
            );
          })}
        </div>
        {error}
        <button disabled={change.isPending} className={primary}>
          {t("Guardar borrador")}
        </button>
        <button
          type="button"
          className={button + " ml-2"}
          onClick={() => {
            setEdit(undefined);
            change.reset();
          }}
        >
          {t("Cancelar")}
        </button>
      </form>
    );
  if (history)
    return (
      <section className={panel}>
        <button className={button} onClick={() => setHistory(undefined)}>
          {t("Volver")}
        </button>
        <h2 className="font-semibold">
          {t("Historial")} · {history.question}
        </h2>
        {error}
        {versions.isPending ? (
          t("Cargando…")
        ) : versions.isError ? (
          <button onClick={() => versions.refetch()}>{t("Reintentar")}</button>
        ) : (
          <>
            {!versions.data.length && t("Sin resultados")}
            {versions.data.slice(0, 10).map((r) => (
              <article
                key={r.version}
                className="space-y-2 break-words border-t border-border pt-4"
              >
                <small>
                  v{r.version} · {new Date(r.created_at).toLocaleString()} ·{" "}
                  {r.actor}
                </small>
                <h3 className="font-semibold">{r.question}</h3>
                <p className="whitespace-pre-wrap">{r.answer}</p>
                <p className="text-muted-foreground">
                  {[r.branch, r.category, ...r.aliases, ...r.tags, r.source]
                    .filter(Boolean)
                    .join(" · ")}
                </p>
                <button
                  disabled={change.isPending}
                  className={button}
                  onClick={() => {
                    if (confirm(t("¿Restaurar y publicar esta versión?")))
                      change.mutate({
                        p_action: "restore",
                        p_id: history.id,
                        p_version: history.version,
                        p_restore: r.version,
                      });
                  }}
                >
                  {t("Restaurar y publicar")}
                </button>
              </article>
            ))}
            {before && (
              <button className={button} onClick={() => setBefore(undefined)}>
                {t("Primera página")}
              </button>
            )}
            {versions.data.length > 10 && (
              <button
                className={button}
                onClick={() => setBefore(versions.data[9].version)}
              >
                {t("Página siguiente")}
              </button>
            )}
          </>
        )}
      </section>
    );
  return (
    <section className={panel}>
      <div className="flex flex-wrap gap-3 items-center justify-between">
        <h2 className="font-semibold text-lg">
          {t("Preguntas y respuestas")} · {list.data?.total ?? "…"}
        </h2>
        {!documentVersion && (
          <button
            className={primary}
            onClick={() => {
              change.reset();
              setEdit(null);
            }}
          >
            + {t("Nueva pregunta")}
          </button>
        )}
      </div>
      <p className="text-muted-foreground">
        {t("Solo las respuestas publicadas están disponibles para el agente.")}
      </p>
      {!documentVersion && (
        <Review
          org={org}
          find={(question) => {
            setSearch({
              p_search: question,
              p_category: "",
              p_branch: "",
              p_state: "",
            });
            setPage(1);
          }}
        />
      )}
      <div className="knowledge-filters">
        {(["p_search", "p_category", "p_branch"] as const).map((key, i) => {
          const label = [t("Buscar"), t("Categoría"), t("Sucursal")][i];
          return (
            <input
              type="search"
              className={input}
              key={key}
              placeholder={label}
              aria-label={label}
              value={search[key]}
              onChange={(e) => {
                setPage(1);
                setSearch({ ...search, [key]: e.target.value });
              }}
            />
          );
        })}
        <select
          aria-label={t("Estado")}
          className={input}
          value={search.p_state}
          onChange={(e) => {
            setPage(1);
            setSearch({ ...search, p_state: e.target.value });
          }}
        >
          <option value="">{t("Todos")}</option>
          {Object.entries(states).map(([key, value]) => (
            <option key={key} value={key}>
              {value}
            </option>
          ))}
        </select>
      </div>
      {error}
      {list.isPending ? (
        t("Cargando…")
      ) : list.isError ? (
        <button className={button} onClick={() => list.refetch()}>
          {t("Reintentar")}
        </button>
      ) : (
        <>
          {!list.data.rows.length && (
            <p className="py-8 text-center text-muted-foreground">
              {Object.values(search).some(Boolean)
                ? t("Sin resultados")
                : t(
                    "Agrega tu primera pregunta y guarda la respuesta como borrador.",
                  )}
            </p>
          )}
          {!!list.data.rows.length && (
            <div
              className="knowledge-question-grid knowledge-table-head"
              aria-hidden="true"
            >
              <span>{t("Pregunta")}</span>
              <span>{t("Categoría")}</span>
              <span>{t("Estado")}</span>
            </div>
          )}
          {list.data.rows.map((r) => (
            <details key={r.id} className="knowledge-row">
              <summary className="knowledge-question-grid flex flex-wrap gap-3 items-center">
                <span className="flex items-center gap-2 min-w-0 font-semibold flex-1">
                  <ChevronRight size={16} className="knowledge-chevron" />
                  {r.question}
                </span>
                <span className="text-xs text-muted-foreground">
                  {r.category || "—"}
                </span>
                <span
                  className="knowledge-badge w-fit"
                  data-tone={statusTone(r.state)}
                >
                  {states[r.state]} · v{r.version}
                  {r.state === "draft" && r.published_version
                    ? " · " + states.published + " v" + r.published_version
                    : ""}
                </span>
              </summary>
              <div className="knowledge-answer space-y-3">
                <p className="whitespace-pre-wrap">{r.answer}</p>
                <p className="text-xs text-muted-foreground">
                  {[r.category, r.branch, ...r.tags, r.source]
                    .filter(Boolean)
                    .join(" · ")}
                </p>
                {"conflicts" in r && Number(r.conflicts) > 0 && (
                  <p
                    role="status"
                    className="text-amber-700 dark:text-amber-300"
                  >
                    {t(
                      "Hay respuestas publicadas con la misma pregunta. Revisa los conflictos antes de publicar.",
                    )}
                  </p>
                )}
                <div className="flex flex-wrap gap-2">
                  <button
                    className={button}
                    onClick={() => {
                      change.reset();
                      setEdit(r);
                    }}
                  >
                    {t("Editar")}
                  </button>
                  {r.state !== "published" && (
                    <button
                      className={primary}
                      disabled={change.isPending}
                      onClick={() => {
                        if (confirm(t("¿Publicar esta respuesta?")))
                          change.mutate({
                            p_action: "publish",
                            p_id: r.id,
                            p_version: r.version,
                          });
                      }}
                    >
                      {t("Publicar")}
                    </button>
                  )}
                  {r.state !== "disabled" && (
                    <button
                      className={button}
                      disabled={change.isPending}
                      onClick={() => {
                        if (confirm(t("¿Desactivar esta respuesta?")))
                          change.mutate({
                            p_action: "disable",
                            p_id: r.id,
                            p_version: r.version,
                          });
                      }}
                    >
                      {t("Desactivar")}
                    </button>
                  )}
                  {r.published_version && (
                    <button
                      className={button}
                      onClick={() => {
                        setBefore(undefined);
                        setHistory(r);
                      }}
                    >
                      {t("Historial")}
                    </button>
                  )}
                </div>
              </div>
            </details>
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
    </section>
  );
}
