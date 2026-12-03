import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import { creditModelsFromCosts } from "../src/utils/AgentModelUtils.ts";
const source = (path: string) =>
  readFileSync(new URL(`../${path}`, import.meta.url), "utf8");
const now = Date.parse("2026-12-03T12:00:00Z");
void test("model catalogue uses the latest effective billing prices, cheapest first", () => {
  assert.deepEqual(
    creditModelsFromCosts(
      [
        {
          provider: "groq",
          product: "costly",
          effective_at: "2026-01-01",
          pricing: { input: 10 },
        },
        {
          provider: "groq",
          product: "cheap",
          effective_at: "2026-01-01",
          pricing: { input: 1 },
        },
        {
          provider: "groq",
          product: "future",
          effective_at: "2027-01-01",
          pricing: { input: 0 },
        },
        {
          provider: "groq",
          product: "costly",
          effective_at: "2025-01-01",
          pricing: { input: 0 },
        },
      ],
      now,
    ),
    { groq: ["cheap", "costly"] },
  );
});
void test("withdrawn models disappear without replacing saved custom model values", () => {
  assert.deepEqual(
    creditModelsFromCosts(
      [
        {
          provider: "openai",
          product: "withdrawn",
          effective_at: "2026-01-01",
          pricing: { input: 1 },
        },
        {
          provider: "openai",
          product: "withdrawn",
          effective_at: "2026-12-01",
          pricing: null,
        },
      ],
      now,
    ),
    {},
  );
  const detail = source("src/routes/_auth/agents/$agentId.tsx");
  assert.doesNotMatch(
    detail,
    /useEffect\([\s\S]*?creditModels[\s\S]*?setValue\("extra.model"/,
  );
});
void test("Responses is additive and existing A2A agents remain supported", () => {
  const page = source("src/routes/_auth/agents/new.tsx");
  assert.match(page, /openai: \["chat_completions", "responses"\]/);
  assert.match(page, /custom: \["chat_completions", "responses", "a2a"\]/);
  assert.match(page, /google: \["chat_completions"\]/);
  assert.doesNotMatch(page, /gpt-5.3-chat-latest|export const creditModels/);
});
void test("existing tenant role checks remain in both agent editors", () => {
  for (const path of [
    "src/routes/_auth/agents/new.tsx",
    "src/routes/_auth/agents/$agentId.tsx",
  ]) {
    const page = source(path);
    assert.match(page, /currentAgent\?\.extra\?\.role/);
    assert.match(page, /AgentBehaviorFields register=\{register\}/);
    assert.match(page, /modelsLoading/);
    assert.match(page, /modelsError/);
    assert.match(page, /reloadModels/);
  }
});
void test("agent behavior controls allow inherited delay, zero delay, and bounded overrides", () => {
  const fields = source("src/components/AgentBehaviorFields.tsx");
  for (const field of [
    "extra.response_delay_seconds",
    "extra.welcome_message",
    "extra.multi_message_response",
  ])
    assert(fields.includes(field));
  assert.match(fields, /max=\{30\}/);
  assert.match(fields, /value === "" \? undefined : Number\(value\)/);
});
void test("new SQL tools default read-only without overwriting existing configurations", () => {
  const tools = source("src/components/ToolsSection.tsx");
  assert.match(tools, /read_only: true/);
  assert.match(tools, /config.read_only/);
  assert.match(tools, /UseFormRegister/);
});
void test("catalogue is scoped to the organization and user and stale requests can be cancelled", () => {
  const billing = source("src/queries/useBilling.ts");
  assert.match(
    billing,
    /queryKey: \[orgId, userId, "billing", "credit_models"\]/,
  );
  assert.match(billing, /abortSignal\(signal\)/);
  assert.match(billing, /enabled: !!orgId && !!userId/);
});
void test("all added behavior and safety labels have translations", () => {
  const fields = source("src/components/AgentBehaviorFields.tsx");
  const keys = [...fields.matchAll(/t\(\s*"([^"\n]+)"\s*\)/g)].map((m) => m[1]);
  for (const lang of ["en", "pt", "fr", "sw"]) {
    const dict = JSON.parse(source(`public/locales/${lang}.json`)) as Record<
      string,
      unknown
    >;
    for (const key of keys)
      assert.equal(typeof dict[key], "string", `${lang}: ${key}`);
  }
});

void test("untouched blank welcome fields inherit organization defaults and delayed catalogues respect the selected provider", () => {
  const fields = source("src/components/AgentBehaviorFields.tsx");
  assert.match(fields, /value\?\.trim\(\) \? value : undefined/);
  const page = source("src/routes/_auth/agents/new.tsx");
  assert.match(page, /creditModels\?\.\[provider\]\?\.\[0\]/);
  assert.match(page, /getFieldState\("extra.model"\)\.isDirty/);
});
