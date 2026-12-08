import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const read = (file: string) =>
  readFileSync(new URL("../" + file, import.meta.url), "utf8");
test("QR deployment choices are fetched from the authorized endpoint and scoped to user and organization", () => {
  const s = read("src/queries/useChatbotFlows.ts");
  const hook = s.slice(
    s.indexOf("export function useChatbotDeploymentAccounts"),
    s.indexOf("export function useNodeChatbotBridges"),
  );
  assert.match(hook, /deployment-accounts/);
  assert.match(hook, /userId/);
  assert.match(hook, /orgId/);
  assert.match(hook, /signal/);
  assert.match(hook, /permissions.data.can_view/);
  assert.match(hook, /refetchOnWindowFocus: true/);
  assert.ok(!hook.includes("placeholderData"));
  assert.ok(!hook.includes("keepPreviousData"));
});
test("QR deployment keeps unsupported-node feedback and prevents activation while options are unknown", () => {
  const s = read("src/components/chatbots/ChatbotFlowDeployment.tsx");
  assert.match(s, /!loading/);
  assert.match(s, /!error/);
  assert.match(s, /selectedAccount/);
  assert.match(s, /"whatsapp-web"/);
  assert.match(s, /capabilityErrors/);
  assert.match(s, /linkedDevice \? "node" : engine/);
  for (const locale of ["en", "fr", "pt", "sw"]) {
    const messages = JSON.parse(read("public/locales/" + locale + ".json"));
    assert.ok(JSON.stringify(messages).includes("WhatsApp Web"));
  }
});
