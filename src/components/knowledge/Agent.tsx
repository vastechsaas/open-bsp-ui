import { useEffect, useRef, useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { supabase } from "@/supabase/client";
import { useTranslation } from "@/hooks/useTranslation";
import { panel, input, primary, button } from "./styles";
import { languageOptions, initialBehavior, toggleLanguage } from "./behavior";
import { ArrowUp, RotateCcw, ShieldCheck, BookOpen } from "lucide-react";

type Agent = {
  id: string;
  updated_at: string;
  knowledge: unknown;
  name: string;
};
async function invoke<T>(body: Record<string, unknown>) {
  const response = await supabase.functions.invoke<T>("knowledge-ai", {
    body,
  });
  if (response.error || !response.data) throw Error("Knowledge unavailable");
  return response.data;
}
export function Behavior({
  agent,
  org,
  refresh,
}: {
  agent: Agent;
  org: string;
  refresh: () => void;
}) {
  const { translate: t } = useTranslation();
  const [version, setVersion] = useState(agent.updated_at);
  const [form, setForm] = useState(() =>
    initialBehavior(agent.name, agent.knowledge),
  );
  const save = useMutation({
    mutationFn: () =>
      invoke<{ updated_at: string }>({
        action: "save",
        org,
        agent: agent.id,
        updated: version,
        behavior: form,
      }),
    onSuccess: (result) => {
      setVersion(result.updated_at);
      refresh();
    },
  });
  const fields = [
    ["brand", t("Marca"), 100],
    ["name", t("Nombre del asistente"), 80],
    ["topics", t("Temas permitidos"), 500],
    ["greeting", t("Saludo"), 350],
    ["fallback", t("Respuesta si falta información"), 350],
  ] as const;
  const tones: Record<string, string> = {
    friendly: t("Amable"),
    formal: t("Formal"),
    neutral: t("Neutral"),
  };
  return (
    <form
      className={panel}
      onChange={() => save.reset()}
      onSubmit={(e) => {
        e.preventDefault();
        save.mutate();
      }}
    >
      <h2 className="text-xl font-semibold">
        {t("Comportamiento del agente")}
      </h2>
      <fieldset disabled={save.isPending} className="grid gap-5 lg:grid-cols-2">
        <div className="space-y-5 rounded-xl border border-border p-4 sm:p-5">
          {fields.slice(0, 2).map(([key, label, max]) => (
            <label
              key={key}
              className={
                "block space-y-1 " +
                (["topics", "greeting", "fallback"].includes(key)
                  ? "md:col-span-2"
                  : "")
              }
            >
              {label}
              {["topics", "greeting", "fallback"].includes(key) ? (
                <textarea
                  rows={key === "topics" ? 2 : 3}
                  className={input}
                  required={key === "fallback"}
                  maxLength={max}
                  value={form[key]}
                  onChange={(e) => setForm({ ...form, [key]: e.target.value })}
                />
              ) : (
                <input
                  className={input}
                  required={key !== "topics" && key !== "greeting"}
                  maxLength={max}
                  value={form[key]}
                  onChange={(e) => setForm({ ...form, [key]: e.target.value })}
                />
              )}
            </label>
          ))}
          <label className="block">
            {t("Tono")}
            <select
              className={input}
              value={form.tone}
              onChange={(e) => setForm({ ...form, tone: e.target.value })}
            >
              {Object.keys(tones).map((k) => (
                <option value={k} key={k}>
                  {tones[k]}
                </option>
              ))}
            </select>
          </label>
          <fieldset className="space-y-3 md:col-span-2">
            <legend>{t("Idiomas permitidos")}</legend>
            <div className="flex flex-wrap gap-2">
              {languageOptions.map((language) => (
                <label key={language} className="knowledge-language">
                  <input
                    type="checkbox"
                    checked={form.languages.includes(language)}
                    disabled={
                      form.languages.length === 1 &&
                      form.languages[0] === language
                    }
                    onChange={() => setForm(toggleLanguage(form, language))}
                  />
                  {language}
                </label>
              ))}
            </div>
            <p className="text-muted-foreground">
              {t(
                "Selecciona al menos un idioma. La IA responde en el idioma del cliente si está permitido.",
              )}
            </p>
          </fieldset>
          <label className="block">
            {t("Idioma predeterminado")}
            <select
              className={input}
              value={form.default_language}
              onChange={(e) =>
                setForm({
                  ...form,
                  default_language: e.target
                    .value as typeof form.default_language,
                })
              }
            >
              {form.languages.map((k) => (
                <option key={k}>{k}</option>
              ))}
            </select>
            <p className="text-muted-foreground">
              {t(
                "Se usa si el idioma del cliente no está permitido o no está claro. Solo afecta las respuestas generadas con IA.",
              )}
            </p>
          </label>
        </div>
        <div className="space-y-5 rounded-xl border border-border p-4 sm:p-5">
          {fields.slice(2).map(([key, label, max]) => (
            <label key={key} className="block">
              {label}
              <textarea
                rows={3}
                className={input}
                maxLength={max}
                required={key === "fallback"}
                value={form[key]}
                onChange={(e) => setForm({ ...form, [key]: e.target.value })}
              />
            </label>
          ))}
        </div>
        <label className="flex items-center gap-2 lg:col-span-2">
          <input
            type="checkbox"
            checked={form.enabled}
            onChange={(e) => setForm({ ...form, enabled: e.target.checked })}
          />
          {t("Usar respuestas publicadas sin activar el agente")}
        </label>
      </fieldset>
      <aside className="rounded-xl p-4 bg-muted space-y-1 break-words">
        <strong>
          {t("Vista previa")} · {form.name} · {form.brand}
        </strong>
        <p>{form.greeting}</p>
        <p>{form.fallback}</p>
      </aside>
      <div className="sticky bottom-0 bg-background/95 border-t border-border pt-4 flex justify-end">
        <button
          disabled={save.isPending}
          className={primary + " w-full sm:w-auto"}
        >
          {save.isPending ? t("Guardando…") : t("Guardar cambios")}
        </button>
      </div>
      {save.isSuccess && <p role="status">{t("Guardado")}</p>}
      {save.isError && (
        <p role="alert">
          {t("No se guardó. Actualiza la página y vuelve a intentarlo.")}
        </p>
      )}
    </form>
  );
}
type Result = {
  answer: string;
  reason:
    | "exact"
    | "clarify"
    | "keywords"
    | "no_match"
    | "catalog"
    | "catalog_unavailable";
  ms: number;
  usage?: { input: number; output: number };
  evidence: {
    entry_id: string;
    question: string;
    version: number;
    source: string;
    branch: string;
  }[];
  catalog?: {
    store: string;
    available: boolean;
    count: number;
    limit: number;
    fetched_at?: string;
  };
};
function CatalogSource({
  catalog,
}: {
  catalog: NonNullable<Result["catalog"]>;
}) {
  const { translate: t } = useTranslation();
  return (
    <div className="space-y-1 break-words">
      <p className="font-medium">{t("Catálogo de desarrollo de Shopify")}</p>
      <p>{catalog.store}</p>
      {catalog.available ? (
        <p>
          {catalog.count} / {catalog.limit}
        </p>
      ) : (
        <p>{t("Catálogo no disponible")}</p>
      )}
      {catalog.fetched_at && (
        <time dateTime={catalog.fetched_at}>
          {new Date(catalog.fetched_at).toLocaleString()}
        </time>
      )}
      <p>
        {t("Hasta 20 productos publicados. No incluye existencias ni pedidos.")}
      </p>
    </div>
  );
}
export function Preview({ org, agent }: { org: string; agent: string }) {
  const { translate: t } = useTranslation();
  const [drafts, setDrafts] = useState(false);
  const [generate, setGenerate] = useState(false);
  const [history, setHistory] = useState<(Result & { question: string })[]>([]);
  const [question, setQuestion] = useState("");
  const test = useMutation({
    gcTime: 0,
    retry: false,
    mutationFn: () =>
      invoke<Result>({
        action: "test",
        org,
        agent,
        question,
        prior: history.slice(-4).map((h) => h.question),
        drafts,
        generate,
      }),
    onSuccess: (result) => {
      setHistory([...history.slice(-7), { ...result, question }]);
      setQuestion("");
    },
  });
  const reset = () => {
    setHistory([]);
    setQuestion("");
    test.reset();
  };
  const reasons = {
    exact: t("Coincidencia exacta"),
    keywords: t("Palabras clave"),
    clarify: t("Se necesita aclaración"),
    no_match: t("Sin resultados"),
    catalog: t("Catálogo de desarrollo de Shopify"),
    catalog_unavailable: t("Catálogo no disponible"),
  };
  const latest = history.at(-1);
  const chatLog = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const log = chatLog.current;
    if (log) log.scrollTop = log.scrollHeight;
  }, [history.length, test.isPending]);
  return (
    <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_280px]">
      <section className={panel + " min-w-0"}>
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-xl font-semibold">{t("Prueba tu agente")}</h2>
          <button disabled={test.isPending} className={button} onClick={reset}>
            <RotateCcw size={16} />
            {t("Nueva sesión")}
          </button>
        </div>
        <p className="text-muted-foreground flex gap-2 items-start">
          <ShieldCheck size={17} className="shrink-0 mt-0.5" />
          {t("No se envían mensajes. Al recargar se borra la sesión.")}
        </p>
        <fieldset
          disabled={test.isPending}
          className="knowledge-test-controls flex flex-wrap items-center gap-3"
        >
          <select
            className={button}
            aria-label={t("Estado")}
            value={String(drafts)}
            onChange={(e) => {
              reset();
              setDrafts(e.target.value === "true");
            }}
          >
            <option value="false">{t("Publicado")}</option>
            <option value="true">{t("Incluir borradores")}</option>
          </select>
          <div
            className="inline-flex rounded-lg border border-border p-1"
            role="group"
            aria-label={t("Modo de prueba")}
          >
            {[false, true].map((ai) => (
              <button
                key={String(ai)}
                aria-pressed={generate === ai}
                className={
                  "rounded-md px-3 py-2 " +
                  (generate === ai
                    ? "bg-primary/15 text-primary font-semibold"
                    : "text-muted-foreground")
                }
                onClick={() => {
                  reset();
                  setGenerate(ai);
                }}
              >
                {ai ? t("Generar con IA") : t("Solo búsqueda")}
              </button>
            ))}
          </div>
        </fieldset>
        <p className="text-muted-foreground">
          {generate
            ? t("Generar con IA (puede tener costo)")
            : t("Solo búsqueda, sin IA.")}
        </p>
        <div
          ref={chatLog}
          role="log"
          aria-label={t("Vista previa")}
          aria-live="polite"
          className="knowledge-chat space-y-5 break-words"
        >
          {!history.length && !test.isPending && (
            <div className="py-12 text-center text-muted-foreground">
              <BookOpen className="mx-auto mb-3" size={28} />
              <p>{t("Haz una pregunta para comprobar tus respuestas.")}</p>
            </div>
          )}
          {history.map((turn, i) => (
            <article className="space-y-2" key={i}>
              <p className="ml-auto w-fit max-w-[85%] rounded-xl bg-primary/10 p-3">
                {turn.question}
              </p>
              <p className="whitespace-pre-wrap w-fit max-w-[95%] rounded-xl bg-muted p-4">
                {turn.answer}
              </p>
              <div className="text-xs text-muted-foreground">
                <span className="knowledge-badge">{reasons[turn.reason]}</span>{" "}
                · {turn.ms} ms{" "}
                {turn.usage &&
                  " · " + (turn.usage.input + turn.usage.output) + " tokens"}
                {turn.catalog && (
                  <details>
                    <summary className="cursor-pointer py-2 text-primary">
                      {t("Fuentes de la respuesta")}
                    </summary>
                    <CatalogSource catalog={turn.catalog} />
                  </details>
                )}
                {turn.evidence.map((r) => (
                  <details key={r.entry_id}>
                    <summary className="cursor-pointer py-2 text-primary">
                      {r.question} · v{r.version}
                    </summary>
                    {[r.branch, r.source, r.entry_id]
                      .filter(Boolean)
                      .join(" · ")}
                  </details>
                ))}
              </div>
            </article>
          ))}
          {test.isPending && t("Cargando…")}
          {test.isError && (
            <p role="alert">
              {t(
                "Prueba no disponible. Revisa el proveedor o prueba solo la búsqueda.",
              )}
            </p>
          )}
        </div>
        <form
          className="knowledge-composer"
          onSubmit={(e) => {
            e.preventDefault();
            if (question.trim() && !test.isPending) test.mutate();
          }}
        >
          <input
            required
            maxLength={1000}
            className={input}
            aria-label={t("Pregunta")}
            placeholder={t("Haz una pregunta de prueba…")}
            disabled={test.isPending}
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
          />
          <button
            disabled={test.isPending || !question.trim()}
            className={primary}
          >
            <ArrowUp size={18} />
            <span className="sr-only">{t("Probar")}</span>
          </button>
        </form>
      </section>
      <aside className={panel + " min-w-0 self-start hidden xl:block"}>
        <h3 className="text-lg font-semibold flex items-center gap-2">
          <BookOpen size={18} />
          {t("Fuentes de la respuesta")}
        </h3>
        {!latest ? (
          <p className="text-muted-foreground">
            {t("Las fuentes aparecerán después de la prueba.")}
          </p>
        ) : latest.catalog ? (
          <CatalogSource catalog={latest.catalog} />
        ) : !latest.evidence.length ? (
          <p className="text-muted-foreground">{reasons[latest.reason]}</p>
        ) : (
          latest.evidence.map((source) => (
            <article
              key={source.entry_id}
              className="border-t border-border pt-4 space-y-2"
            >
              <h4 className="font-medium">{source.question}</h4>
              <span className="knowledge-badge">v{source.version}</span>
              <p className="text-xs text-muted-foreground whitespace-pre-wrap">
                {[source.branch, source.source].filter(Boolean).join(" · ")}
              </p>
            </article>
          ))
        )}
      </aside>
    </div>
  );
}
