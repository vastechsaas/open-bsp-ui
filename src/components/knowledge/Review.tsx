import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/supabase/client";
import { useTranslation } from "@/hooks/useTranslation";
import DataTablePagination from "@/components/DataTablePagination";
import { button } from "./styles";

export default function Review({
  org,
  find,
}: {
  org: string;
  find: (question: string) => void;
}) {
  const { translate: t } = useTranslation();
  const [open, setOpen] = useState(false);
  const [page, setPage] = useState(1);
  const [size, setSize] = useState(10);
  const review = useQuery({
    queryKey: ["knowledge", org, "review", page, size],
    enabled: open,
    queryFn: async () => {
      const { data } = await supabase
        .rpc("list_knowledge_review_page", {
          p_organization_id: org,
          p_page: page,
          p_page_size: size,
        })
        .throwOnError();
      return { rows: data, total: Number(data[0]?.total_count ?? 0) };
    },
  });
  return (
    <aside className="rounded-xl border border-border p-4 space-y-3">
      <button
        className={button}
        aria-expanded={open}
        onClick={() => setOpen(!open)}
      >
        {t("Revisar duplicados y posibles conflictos")}
      </button>
      {open && (
        <>
          <p className="text-muted-foreground">
            {t(
              "Compara preguntas y variaciones iguales en ámbitos coincidentes. No detecta todas las contradicciones ni cambia respuestas automáticamente.",
            )}
          </p>
          {review.isPending ? (
            <p>{t("Cargando…")}</p>
          ) : review.isError ? (
            <button className={button} onClick={() => review.refetch()}>
              {t("Reintentar")}
            </button>
          ) : (
            <>
              {!review.data.rows.length && (
                <p>
                  {t(
                    "No se encontraron duplicados ni posibles conflictos en esta revisión.",
                  )}
                </p>
              )}
              {review.data.rows.map((r) => (
                <article
                  key={`${r.id}:${r.other_id}`}
                  className="rounded-xl bg-muted/50 p-4 space-y-3"
                >
                  <strong>
                    {r.kind === "duplicate"
                      ? t("Posible duplicado")
                      : t("Posible conflicto")}
                  </strong>
                  <div className="grid gap-4 md:grid-cols-2">
                    {[
                      {
                        question: r.question,
                        answer: r.answer,
                        branch: r.branch,
                        source: r.source,
                      },
                      {
                        question: r.other_question,
                        answer: r.other_answer,
                        branch: r.other_branch,
                        source: r.other_source,
                      },
                    ].map((row, i) => (
                      <div key={i} className="min-w-0 break-words space-y-2">
                        <h3 className="font-semibold">{row.question}</h3>
                        <p className="whitespace-pre-wrap">{row.answer}</p>
                        <p className="text-xs text-muted-foreground">
                          {t("Sucursal")}: {row.branch || t("General")} ·{" "}
                          {t("Fuente")}: {row.source || "—"}
                        </p>
                        <button
                          className={button}
                          onClick={() => {
                            find(row.question);
                            setOpen(false);
                          }}
                        >
                          {t("Buscar esta pregunta")}
                        </button>
                      </div>
                    ))}
                  </div>
                </article>
              ))}
              <DataTablePagination
                page={page}
                pageSize={size}
                total={review.data.total}
                disabled={review.isFetching}
                onPageChange={setPage}
                onPageSizeChange={(next) => {
                  setSize(next);
                  setPage(1);
                }}
              />
            </>
          )}
        </>
      )}
    </aside>
  );
}
