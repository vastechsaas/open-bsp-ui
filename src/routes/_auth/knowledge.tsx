import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { BookOpen, SlidersHorizontal, MessagesSquare } from "lucide-react";
import { useTranslation } from "@/hooks/useTranslation";
import { useCurrentAgent } from "@/queries/useAgents";
import { supabase } from "@/supabase/client";
import Library from "@/components/knowledge/Library";
import Documents from "@/components/knowledge/Documents";
import { Behavior, Preview } from "@/components/knowledge/Agent";
import Sources from "@/components/knowledge/Sources";
import { button, input } from "@/components/knowledge/styles";
import "@/components/knowledge/knowledge.css";

export const Route = createFileRoute("/_auth/knowledge")({ component: Page });
function Page() {
  const { data: member } = useCurrentAgent();
  const { translate: t } = useTranslation();
  if (!member || !["owner", "admin"].includes(member.extra?.role ?? ""))
    return <p>{t("Requiere permisos de administrador")}</p>;
  return (
    <Workspace key={member.organization_id} org={member.organization_id} />
  );
}

function Workspace({ org }: { org: string }) {
  const { translate: t } = useTranslation();
  const [tab, setTab] = useState(0);
  const [agent, setAgent] = useState("");
  const agents = useQuery({
    queryKey: ["knowledgeAgents", org],
    queryFn: async () => {
      const { data } = await supabase
        .from("agents")
        .select(
          "id,name,updated_at,knowledge:extra->knowledge,kind:extra->>kind,protocol:extra->>protocol",
        )
        .eq("organization_id", org)
        .eq("ai", true)
        .is("user_id", null)
        .order("name")
        .throwOnError();
      return data.filter(
        (a) =>
          !["external_chatbot", "chatbot_runtime"].includes(String(a.kind)) &&
          ["chat_completions", "responses"].includes(
            String(a.protocol ?? "chat_completions"),
          ),
      );
    },
  });
  const current = agents.data?.find((a) => a.id === agent) ?? agents.data?.[0];
  const tabs = [
    { id: 3, label: t("Documentos"), Icon: BookOpen },
    { id: 0, label: t("Preguntas y respuestas"), Icon: BookOpen },
    { id: 1, label: t("Comportamiento"), Icon: SlidersHorizontal },
    { id: 2, label: t("Prueba"), Icon: MessagesSquare },
  ];

  return (
    <div className="knowledge-workspace flex-1 min-w-0 overflow-y-auto bg-muted/30">
      <main className="mx-auto max-w-7xl p-4 sm:p-8 space-y-6 text-sm">
        <h1 className="text-2xl font-semibold tracking-tight">
          {t("Conocimiento e IA")}
        </h1>
        <nav
          aria-label={t("Conocimiento e IA")}
          className="flex gap-4 sm:gap-6 overflow-x-auto border-b border-border"
        >
          {tabs.map(({ id, label, Icon }) => (
            <button
              key={id}
              aria-pressed={tab === id}
              onClick={() => setTab(id)}
              className={
                "flex items-center gap-2 whitespace-nowrap border-b-2 px-1 py-3 " +
                (tab === id
                  ? "border-primary text-primary"
                  : "border-transparent text-muted-foreground")
              }
            >
              <Icon size={16} />
              {label}
            </button>
          ))}
        </nav>
        {tab === 0 ? (
          <Library org={org} />
        ) : tab === 3 ? (
          <Documents org={org} agents={agents.data ?? []} />
        ) : agents.isPending ? (
          <p>{t("Cargando…")}</p>
        ) : agents.isError ? (
          <button className={button} onClick={() => agents.refetch()}>
            {t("Reintentar")}
          </button>
        ) : !current ? (
          <p>{t("Primero crea un agente de IA.")}</p>
        ) : (
          <>
            <label className="block max-w-md">
              {t("Agente")}
              <select
                className={input}
                value={current.id}
                onChange={(e) => setAgent(e.target.value)}
              >
                {agents.data.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name}
                  </option>
                ))}
              </select>
            </label>
            {tab === 1 ? (
              <>
                <Sources
                  key={`sources:${current.id}`}
                  org={org}
                  agent={current.id}
                />
                <Behavior
                  key={current.id}
                  org={org}
                  agent={current}
                  refresh={() => agents.refetch()}
                />
              </>
            ) : (
              <Preview key={current.id} org={org} agent={current.id} />
            )}
          </>
        )}
      </main>
    </div>
  );
}
