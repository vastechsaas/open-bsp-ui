import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { statusTone } from "../src/components/knowledge/presentation.ts";

const source = (name: string) =>
  readFileSync(
    new URL("../src/components/knowledge/" + name, import.meta.url),
    "utf8",
  );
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
