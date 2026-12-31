import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { statusTone } from "../src/components/knowledge/presentation.ts";

const source = (name: string) =>
  readFileSync(
    new URL("../src/components/knowledge/" + name, import.meta.url),
    "utf8",
  );
void test("Documents appears first without changing tab content or the default selection", () => {
  const page = readFileSync(
    new URL("../src/routes/_auth/knowledge.tsx", import.meta.url),
    "utf8",
  );
  const start = page.indexOf("const tabs = [");
  assert(start >= 0);
  const tabs = page.slice(start, page.indexOf("];", start));
  const entries = [...tabs.matchAll(/id: (\d), label: t\("([^"]+)"\)/g)].map(
    (match) => [Number(match[1]), match[2]],
  );
  assert.deepEqual(entries, [
    [3, "Documentos"],
    [0, "Preguntas y respuestas"],
    [1, "Comportamiento"],
    [2, "Prueba"],
  ]);
  assert.match(page, /tabs\.map\(\(\{ id, label, Icon \}\)/);
  assert.match(page, /key=\{id\}/);
  assert.match(page, /aria-pressed=\{tab === id\}/);
  assert.match(page, /onClick=\{\(\) => setTab\(id\)\}/);
  assert.match(page, /const \[tab, setTab\] = useState\(0\)/);
  assert.match(page, /tab === 0 \? \(\s*<Library/);
  assert.match(page, /tab === 3 \? \(\s*<Documents/);
  assert.match(page, /tab === 1 \? \(\s*<>\s*<Sources/);
  assert.match(page, /<Behavior\s+key=\{current.id\}/);
});
void test("document processing is never presented as published", () => {
  assert.equal(statusTone("ready"), "neutral");
  assert.equal(statusTone("published"), "success");
  assert.equal(statusTone("failed"), "error");
  assert.equal(statusTone("draft"), "review");
  for (const state of ["extracting", "queued", "uploading"])
    assert.equal(statusTone(state), "processing");
  assert.equal(statusTone("unknown"), "neutral");
});
void test("redesign retains server pagination and explicit approval contracts", () => {
  const library = source("Library.tsx"),
    docs = source("Documents.tsx");
  for (const page of [library, docs]) {
    assert.match(page, /DataTablePagination/);
    assert.match(page, /p_page_size/);
    assert.match(page, /useDebouncedValue/);
  }
  assert.match(library, /¿Publicar esta respuesta/);
  assert.match(docs, /confirm_cost: true/);
  assert.match(docs, /uploadToSignedUrl/);
  assert.match(docs, /accept="\.pdf,\.docx,\.txt,\.md"/);
});
void test("sandbox controls stay local, cost-labelled and preserve per-turn evidence", () => {
  const agent = source("Agent.tsx");
  assert.match(agent, /useState\(false\)/);
  assert.match(agent, /retry: false/);
  assert.match(agent, /role="log"/);
  assert.match(agent, /turn.evidence.map/);
  assert.match(agent, /Generar con IA \(puede tener costo\)/);
  assert.match(agent, /toggleLanguage\(form, language\)/);
  assert.match(agent, /default_language/);
  assert(!agent.includes('.from("messages")'));
});
