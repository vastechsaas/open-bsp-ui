import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

void test("Shopify Test presents fresh catalog evidence without calling Shopify or exposing credentials in the browser", () => {
  const source = readFileSync(
    new URL("../src/components/knowledge/Agent.tsx", import.meta.url),
    "utf8",
  );
  assert.match(source, /catalog: t\("Catálogo de desarrollo de Shopify"\)/);
  assert.match(source, /catalog_unavailable: t\("Catálogo no disponible"\)/);
  assert.match(source, /turn\.catalog && \(\s*<details>/);
  assert.match(source, /latest\.catalog/);
  assert.match(source, /dateTime=\{catalog\.fetched_at\}/);
  assert.match(source, /supabase\.functions\.invoke<T>\("knowledge-ai"/);
  assert(
    !/X-Shopify-Access-Token|SHOPIFY_STAGING_SECRET|api\.openai\.com|graphql\.json/.test(
      source,
    ),
  );
  assert.match(source, /retry: false/);
  assert.match(source, /history\.slice\(-4\)/);
});
void test("Shopify source labels are translated in every supported locale", () => {
  for (const locale of ["en", "fr", "pt", "sw"]) {
    const strings = JSON.parse(
      readFileSync(
        new URL("../public/locales/" + locale + ".json", import.meta.url),
        "utf8",
      ),
    ) as Record<string, string>;
    for (const key of [
      "Catálogo de desarrollo de Shopify",
      "Catálogo no disponible",
      "Hasta 20 productos publicados. No incluye existencias ni pedidos.",
    ])
      assert(strings[key], locale + ": " + key);
  }
});
