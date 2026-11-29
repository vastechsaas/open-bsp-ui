import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import {
  managementIntegration,
  integrationEnabled,
} from "../src/utils/IntegrationAvailabilityUtils.ts";
import { formatPhoneNumber } from "../src/utils/FormatUtils.ts";
const source = (path: string) =>
  readFileSync(new URL(`../${path}`, import.meta.url), "utf8");
const pairing = source("src/routes/_auth/integrations/whatsapp-web/index.tsx");
void test("WhatsApp Web has its own catalogue guard without gating templates", () => {
  assert.equal(
    managementIntegration("/integrations/whatsapp-web"),
    "whatsapp_web",
  );
  assert.equal(
    managementIntegration("/integrations/whatsapp/123/templates"),
    null,
  );
  assert.equal(integrationEnabled(undefined, "whatsapp_web"), false);
});
void test("direct numbers are displayed without conflating LIDs and real phone numbers", () => {
  assert.equal(
    formatPhoneNumber("whatsapp-web:923001234567"),
    formatPhoneNumber("923001234567"),
  );
  assert.equal(formatPhoneNumber("whatsapp-web:123456789@lid"), "WhatsApp Web");
});
void test("pairing is Owner-only and its temporary artifacts never enter persistent client caches", () => {
  assert.match(pairing, /agent\?\.extra\?\.role === "owner"/);
  assert.match(pairing, /key=\{`\$\{orgId\}:\$\{userId\}`\}/);
  assert.match(pairing, /operationRef/);
  assert.match(pairing, /sessions\/cancel/);
  assert.doesNotMatch(
    pairing,
    /sessionStorage|localStorage|indexedDB|useMutation|useQuery\(/,
  );
  assert.match(pairing, /QRCode/);
});
void test("manual chats bypass Node ownership polling but retain existing cloud protections", () => {
  const footer = source("src/components/ChatFooter.tsx").replace(/\s+/g, " ");
  assert.match(footer, /conv\?\.service === "whatsapp-web"[\s\S]*?undefined/);
  assert.match(
    footer,
    /conv\?\.service !== "whatsapp-web" &&[\s\S]*?nodeLifecycle\.status\.isPending/,
  );
  assert.match(
    footer,
    /conv\.service === "whatsapp" \|\| conv\.service === "whatsapp-web"/,
  );
  const header = source("src/components/ChatHeader.tsx");
  assert.match(
    header,
    /service !== "whatsapp-web" &&[\s\S]*?ResolveConversationControls/,
  );
});
void test("new direct chats namespace their peer separately from Cloud API contacts", () => {
  const page = source("src/routes/_auth/conversations/new.tsx").replace(
    /\s+/g,
    " ",
  );
  assert.match(page, /contact_address: "whatsapp-web:" \+/);
  assert.match(
    page,
    /address\.service === "whatsapp-web" && address\.status === "connected"/,
  );
});
void test("new pairing copy is translated in all supported non-source languages", () => {
  const keys = [...pairing.matchAll(/t\(\s*"([^"\n]+)"\s*\)/g)].map(
    (match) => match[1],
  );
  for (const language of ["en", "pt", "fr", "sw"]) {
    const dictionary = JSON.parse(
      source(`public/locales/${language}.json`),
    ) as Record<string, string>;
    for (const key of keys)
      assert.ok(dictionary[key], `${language}: missing ${key}`);
  }
});
