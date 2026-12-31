import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/supabase/client";
import { useTranslation } from "@/hooks/useTranslation";
import { useDebouncedValue } from "@/hooks/useDebouncedValue";
import DataTablePagination from "@/components/DataTablePagination";
import { button, input, panel, primary } from "./styles";
import {
  parseSourceSelection,
  toggleSource,
  type SourceSelection,
} from "./source-selection";

export default function Sources({
  org,
  agent,
}: {
  org: string;
  agent: string;
}) {
  const { translate: t } = useTranslation();
  const query = useQuery({
    queryKey: ["knowledge", org, "sources", agent],
    queryFn: async () => {
      const { data } = await supabase
        .rpc("get_knowledge_agent_sources", {
          p_organization_id: org,
          p_agent_id: agent,
        })
        .throwOnError();
      return parseSourceSelection(data);
    },
  });
  if (query.isPending) return <p>{t("Cargando…")}</p>;
  if (query.isError)
    return (
      <button className={button} onClick={() => query.refetch()}>
        {t("Reintentar")}
      </button>
    );
  return (
    <Editor
      key={`${agent}:${query.data.revision}`}
      org={org}
      agent={agent}
      initial={query.data}
    />
  );
}

function Editor({
  org,
  agent,
  initial,
}: {
  org: string;
  agent: string;
  initial: SourceSelection;
}) {
  const { translate: t } = useTranslation();
  const cache = useQueryClient();
  const [form, setForm] = useState(initial);
  const [page, setPage] = useState(1);
  const [size, setSize] = useState(10);
  const [kind, setKind] = useState<"qa" | "document">("qa");
  const [search, setSearch] = useState("");
  const debounced = useDebouncedValue(search);
  const [limitError, setLimitError] = useState(false);
  const list = useQuery({
    queryKey: [
      "knowledge",
      org,
      "sourceOptions",
      agent,
      kind,
      page,
      size,
      debounced,
    ],
    queryFn: async () => {
      const { data } = await supabase
        .rpc("list_knowledge_sources_page", {
          p_organization_id: org,
          p_agent_id: agent,
          p_page: page,
          p_page_size: size,
          p_kind: kind,
          p_search: debounced,
        })
        .throwOnError();
      return { rows: data, total: Number(data[0]?.total_count ?? 0) };
    },
  });
  const save = useMutation({
    mutationFn: async () => {
      const { data } = await supabase
        .rpc("save_knowledge_agent_sources", {
          p_organization_id: org,
          p_agent_id: agent,
          p_revision: initial.revision,
          p_mode: form.mode,
          p_entry_ids: form.entry_ids,
          p_document_ids: form.document_ids,
        })
        .throwOnError();
      return parseSourceSelection(data);
    },
    onSuccess: async (data) => {
      cache.setQueryData(["knowledge", org, "sources", agent], data);
      await cache.invalidateQueries({ queryKey: ["knowledge", org] });
    },
  });
  const selected = kind === "qa" ? form.entry_ids : form.document_ids;
  const states: Record<string, string> = {
    published: t("Publicado"),
    draft: t("Borrador"),
    disabled: t("Desactivado"),
    document: t("Documento"),
  };
  return (
    <section className={panel}>
      <h2 className="text-xl font-semibold">{t("Fuentes del agente")}</h2>
      <p className="text-muted-foreground">
        {t(
          "Esta selección no activa el agente ni cambia el proveedor o el chatbot.",
        )}
      </p>
      <label className="block max-w-lg">
        {t("Conocimiento disponible")}
        <select
          className={input}
          value={form.mode}
          disabled={save.isPending}
          onChange={(e) => {
            save.reset();
            setForm({
              ...form,
              mode: e.target.value as SourceSelection["mode"],
            });
          }}
        >
          <option value="all">
            {t("Todo el conocimiento de la organización")}
          </option>
          <option value="selected">
            {t("Solo las fuentes seleccionadas")}
          </option>
        </select>
      </label>
      <p>
        {form.mode === "all"
          ? t("Se incluye contenido nuevo cuando se publica.")
          : t(
              "Una selección vacía no permite usar conocimiento. Los documentos incluyen solo sus respuestas publicadas.",
            )}
      </p>
      <p className="text-sm text-muted-foreground">
        {t("Seleccionadas")}: {form.entry_ids.length}{" "}
        {t("Preguntas y respuestas")} · {form.document_ids.length}{" "}
        {t("Documentos")}
      </p>
      <div className="flex flex-wrap gap-3">
        <select
          className={input + " max-w-xs"}
          aria-label={t("Tipo de fuente")}
          value={kind}
          onChange={(e) => {
            setKind(e.target.value as typeof kind);
            setPage(1);
            setSearch("");
          }}
        >
          <option value="qa">{t("Preguntas y respuestas")}</option>
          <option value="document">{t("Documentos")}</option>
        </select>
        <input
          className={input + " max-w-md"}
          type="search"
          aria-label={t("Buscar")}
          placeholder={t("Buscar")}
          value={search}
          onChange={(e) => {
            setSearch(e.target.value);
            setPage(1);
          }}
        />
      </div>
      {list.isPending ? (
        <p>{t("Cargando…")}</p>
      ) : list.isError ? (
        <button className={button} onClick={() => list.refetch()}>
          {t("Reintentar")}
        </button>
      ) : (
        <>
          {!list.data.rows.length && <p>{t("Sin resultados")}</p>}
          <fieldset
            disabled={form.mode === "all" || save.isPending}
            className="space-y-2"
          >
            {list.data.rows.map((row) => (
              <label
                key={row.id}
                className="flex items-start gap-3 rounded-xl border border-border p-3"
              >
                <input
                  className="mt-1"
                  type="checkbox"
                  checked={selected.includes(row.id)}
                  onChange={() => {
                    try {
                      const ids = toggleSource(
                        selected,
                        row.id,
                        kind === "qa" ? 500 : 100,
                      );
                      setForm({
                        ...form,
                        [kind === "qa" ? "entry_ids" : "document_ids"]: ids,
                      });
                      setLimitError(false);
                      save.reset();
                    } catch {
                      setLimitError(true);
                    }
                  }}
                />
                <span className="min-w-0 break-words flex-1">{row.title}</span>
                <small>{states[row.state] ?? row.state}</small>
              </label>
            ))}
          </fieldset>
          <DataTablePagination
            page={page}
            pageSize={size}
            total={list.data.total}
            disabled={list.isFetching || save.isPending}
            onPageChange={setPage}
            onPageSizeChange={(next) => {
              setSize(next);
              setPage(1);
            }}
          />
        </>
      )}
      {limitError && (
        <p role="alert">
          {t("Límite: 500 respuestas y 100 documentos por agente.")}
        </p>
      )}
      {save.isError && (
        <div role="alert">
          <p>
            {t("No se guardó. Actualiza la selección y vuelve a intentarlo.")}
          </p>
          <button
            className={button}
            onClick={() =>
              cache.invalidateQueries({
                queryKey: ["knowledge", org, "sources", agent],
              })
            }
          >
            {t("Actualizar selección")}
          </button>
        </div>
      )}
      <button
        className={primary}
        disabled={save.isPending}
        onClick={() => save.mutate()}
      >
        {save.isPending ? t("Guardando…") : t("Guardar selección")}
      </button>
      <button
        className={button + " ml-2"}
        disabled={save.isPending}
        onClick={() => {
          setForm(initial);
          save.reset();
          setLimitError(false);
        }}
      >
        {t("Descartar cambios")}
      </button>
    </section>
  );
}
