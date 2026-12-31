import { strict as assert } from "node:assert";
import { test } from "node:test";
import {
  parseSourceSelection,
  toggleSource,
} from "../src/components/knowledge/source-selection";

void test("source selection preserves explicit empty selection and revision", () => {
  assert.deepEqual(
    parseSourceSelection({
      revision: 3,
      mode: "selected",
      entry_ids: [],
      document_ids: [],
    }),
    { revision: 3, mode: "selected", entry_ids: [], document_ids: [] },
  );
});
void test("source selection rejects invalid server responses", () => {
  for (const data of [
    null,
    {},
    { revision: 1, mode: "other", entry_ids: [], document_ids: [] },
    { revision: -1, mode: "all", entry_ids: [], document_ids: [] },
    { revision: 1, mode: "selected", entry_ids: [null], document_ids: [] },
  ]) {
    assert.throws(() => parseSourceSelection(data));
  }
});
void test("source selections survive pagination without mutating the prior state", () => {
  const first = ["first-page"];
  const second = toggleSource(first, "next-page", 500);
  assert.deepEqual(first, ["first-page"]);
  assert.deepEqual(second, ["first-page", "next-page"]);
  assert.deepEqual(toggleSource(second, "first-page", 500), ["next-page"]);
});
void test("selection limits cannot silently drop selected items", () => {
  assert.throws(() => toggleSource(["first"], "second", 1));
  assert.deepEqual(toggleSource(["first"], "first", 1), []);
});
