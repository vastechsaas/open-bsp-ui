import test from "node:test";
import assert from "node:assert/strict";
import {
  initialBehavior,
  toggleLanguage,
} from "../src/components/knowledge/behavior.ts";

void test("legacy single language is preserved without forwarding old or secret fields", () => {
  const form = initialBehavior("FAQ", {
    language: "Urdu",
    enabled: false,
    api_key: "not-forwarded",
    mode: "active",
  });
  assert.deepEqual(form.languages, ["Urdu"]);
  assert.equal(form.default_language, "Urdu");
  assert.equal(form.enabled, false);
  for (const field of ["language", "api_key", "mode"]) assert(!(field in form));
});
void test("language selection never becomes empty; default follows allowed languages", () => {
  const initial = initialBehavior("FAQ", null);
  assert.equal(toggleLanguage(initial, "English"), initial);
  const both = toggleLanguage(initial, "Roman Urdu");
  assert.deepEqual(both.languages, ["English", "Roman Urdu"]);
  assert.equal(both.default_language, "English");
  const romanOnly = toggleLanguage(both, "English");
  assert.equal(romanOnly.default_language, "Roman Urdu");
  assert.deepEqual(initialBehavior("FAQ", romanOnly), romanOnly);
});
void test("invalid historical values normalize to nonempty supported languages and a valid default", () => {
  const form = initialBehavior("FAQ", {
    languages: ["Urdu", "Urdu", "invalid"],
    default_language: "English",
  });
  assert.deepEqual(form.languages, ["Urdu"]);
  assert.equal(form.default_language, "Urdu");
  assert.deepEqual(initialBehavior("FAQ", { languages: [] }).languages, [
    "English",
  ]);
});
