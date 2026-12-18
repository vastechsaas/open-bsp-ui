import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  uploadMetadata,
  documentBusy,
} from "../src/components/knowledge/document-upload.ts";
void test("document upload metadata is bounded, hashed and contains no credentials", async () => {
  const file = new File(["Shop hours 11 to 7"], "FAQ.TXT", {
    type: "text/plain",
  });
  const a = await uploadMetadata(file),
    b = await uploadMetadata(file);
  assert.deepEqual(a, b);
  assert.equal(a.extension, "txt");
  assert.match(a.sha256, /^[a-f0-9]{64}$/);
  assert.deepEqual(Object.keys(a).sort(), ["bytes", "extension", "sha256"]);
  await assert.rejects(() => uploadMetadata(new File(["x"], "bad.exe")));
  await assert.rejects(() => uploadMetadata(new File([], "empty.txt")));
  await assert.rejects(() =>
    uploadMetadata({ name: "huge.pdf", size: 10485761 } as File),
  );
});
void test("processing status is separate from publication and approval", () => {
  for (const state of ["queued", "extracting", "processing"])
    assert(documentBusy(state));
  for (const state of ["ready", "finished", "failed", "published", undefined])
    assert(!documentBusy(state));
  const source = readFileSync(
    new URL("../src/components/knowledge/Documents.tsx", import.meta.url),
    "utf8",
  );
  assert(source.includes("uploadToSignedUrl"));
  assert.match(source, /confirm_cost:\s*true/);
  assert(source.includes("manualRequest.current"));
  assert(!source.includes("api_key"));
  const library = readFileSync(
    new URL("../src/components/knowledge/Library.tsx", import.meta.url),
    "utf8",
  );
  assert(library.includes("list_knowledge_document_answers_page"));
  assert(library.includes("manage_knowledge_document"));
});
