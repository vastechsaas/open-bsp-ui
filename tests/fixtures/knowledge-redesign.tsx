// Local visual test only. The runner intercepts all backend requests.
import { createRoot } from "react-dom/client";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { TranslationLanguageProvider } from "../../src/hooks/useTranslation";
import { Behavior, Preview } from "../../src/components/knowledge/Agent";
import Library from "../../src/components/knowledge/Library";
import Documents from "../../src/components/knowledge/Documents";
import "../../src/global.css";
import "../../src/components/knowledge/knowledge.css";
import { loadTranslations } from "../../src/i18n/translations";

await loadTranslations("en");
document.body.style.background = "var(--background)";

const params = new URLSearchParams(location.search);
document.documentElement.classList.toggle(
  "dark",
  params.get("theme") === "dark",
);
const section = params.get("section");
const agent = {
  id: "00000000-0000-4000-8000-000000000002",
  name: "Test Assistant",
  updated_at: "2026-12-22T00:00:00+00:00",
  knowledge: {
    brand: "Example",
    name: "Assistant",
    languages: ["English", "Urdu", "Roman Urdu"],
    default_language: "English",
    tone: "friendly",
    topics: "Delivery",
    greeting: "Hello!",
    fallback: "I don’t have a confirmed answer.",
    enabled: false,
  },
};
createRoot(document.getElementById("root")!).render(
  <QueryClientProvider
    client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
  >
    <TranslationLanguageProvider language="en">
      <main className="knowledge-workspace p-4 sm:p-8 max-w-7xl mx-auto">
        {section === "behavior" ? (
          <Behavior agent={agent} org="test" refresh={() => {}} />
        ) : section === "test" ? (
          <Preview org="test" agent={agent.id} />
        ) : section === "documents" ? (
          <Documents org="test" agents={[agent]} />
        ) : (
          <Library org="test" />
        )}
      </main>
    </TranslationLanguageProvider>
  </QueryClientProvider>,
);
