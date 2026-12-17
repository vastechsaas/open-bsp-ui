import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { supabase } from "@/supabase/client";
import { useTranslation } from "@/hooks/useTranslation";
import { panel, input, primary, button } from "./styles";
import { languageOptions, initialBehavior, toggleLanguage } from "./behavior";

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
      <fieldset disabled={save.isPending} className="grid gap-4 md:grid-cols-2">
        {fields.map(([key, label, max]) => (
          <label key={key}>
            {label}
            <input
              className={input}
              required={key !== "topics" && key !== "greeting"}
              maxLength={max}
              value={form[key]}
              onChange={(e) => setForm({ ...form, [key]: e.target.value })}
            />
          </label>
        ))}
        <label>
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
        <fieldset className="space-y-2">
          <legend>{t("Idiomas permitidos")}</legend>
          {languageOptions.map((language) => (
            <label key={language} className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={form.languages.includes(language)}
                disabled={
                  form.languages.length === 1 && form.languages[0] === language
                }
                onChange={() => setForm(toggleLanguage(form, language))}
              />
              {language}
            </label>
          ))}
          <p className="text-muted-foreground">
            {t(
              "Selecciona al menos un idioma. La IA responde en el idioma del cliente si está permitido.",
            )}
          </p>
        </fieldset>
        <label>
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

        <label className="flex items-center gap-2">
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
      <button disabled={save.isPending} className={primary}>
        {t("Guardar")}
      </button>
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
  reason: "exact" | "clarify" | "keywords" | "no_match";
  ms: number;
  usage?: { input: number; output: number };
  evidence: {
    entry_id: string;
    question: string;
    version: number;
    source: string;
    branch: string;
  }[];
};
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
  };
  return (
    <section className={panel}>
      <fieldset
        disabled={test.isPending}
        className="flex flex-wrap items-center gap-3"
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
        <label>
          <input
            type="checkbox"
            checked={generate}
            onChange={(e) => {
              reset();
              setGenerate(e.target.checked);
            }}
          />{" "}
          {t("Generar con IA (puede tener costo)")}
        </label>
        <button className={button + " sm:ml-auto"} onClick={reset}>
          {t("Nueva sesión")}
        </button>
      </fieldset>
      <p className="text-muted-foreground">
        {t("No se envían mensajes. Al recargar se borra la sesión.")}{" "}
        {!generate && t("Solo búsqueda, sin IA.")}
      </p>
      <div aria-live="polite" className="min-h-28 space-y-5 break-words">
        {history.map((turn, i) => (
          <article className="space-y-2" key={i}>
            <p className="ml-auto w-fit max-w-[85%] rounded-xl bg-primary/10 p-3">
              {turn.question}
            </p>
            <p className="whitespace-pre-wrap rounded-xl bg-muted p-3">
              {turn.answer}
            </p>
            <div className="text-xs text-muted-foreground">
              {reasons[turn.reason]} · {turn.ms} ms{" "}
              {turn.usage &&
                " · " + (turn.usage.input + turn.usage.output) + " tokens"}
              {turn.evidence.map((r) => (
                <details key={r.entry_id}>
                  <summary className="cursor-pointer py-2">
                    {r.question} · v{r.version}
                  </summary>
                  {[r.branch, r.source, r.entry_id].filter(Boolean).join(" · ")}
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
        className="flex gap-2"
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
          placeholder={t("Pregunta")}
          disabled={test.isPending}
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
        />
        <button
          disabled={test.isPending || !question.trim()}
          className={primary}
        >
          {t("Probar")}
        </button>
      </form>
    </section>
  );
}
