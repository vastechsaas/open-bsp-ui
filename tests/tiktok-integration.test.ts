import test from "node:test";
import assert from "node:assert/strict";
import {
  consumeTikTokContext,
  TIKTOK_CONTEXT_KEY,
} from "../src/utils/TikTokIntegrationUtils.ts";
import {
  managementIntegration,
  integrationEnabled,
} from "../src/utils/IntegrationAvailabilityUtils.ts";
void test("TikTok requires explicit availability and direct management URLs are guarded", () => {
  assert.equal(integrationEnabled(undefined, "tiktok"), false);
  assert.equal(
    integrationEnabled(
      {
        revision: 0,
        integrations: [{ id: "tiktok", name: "TikTok", enabled: false }],
      },
      "tiktok",
    ),
    false,
  );
  assert.equal(managementIntegration("/integrations/tiktok"), "tiktok");
  assert.equal(managementIntegration("/integrations/tiktok/new"), "tiktok");
});
void test("TikTok OAuth state is one-use, user/org bound and expiring", () => {
  const context = {
    state: "nonce",
    organizationId: "org",
    userId: "user",
    createdAt: 1000,
  };
  for (const [state, org, user, now, valid] of [
    ["nonce", "org", "user", 2000, true],
    ["wrong", "org", "user", 2000, false],
    ["nonce", "other", "user", 2000, false],
    ["nonce", "org", "other", 2000, false],
    ["nonce", "org", "user", 700000, false],
  ] as const) {
    let raw: string | null = JSON.stringify(context);
    const storage = {
      getItem: (key: string) => (key === TIKTOK_CONTEXT_KEY ? raw : null),
      removeItem: () => {
        raw = null;
      },
    };
    if (valid)
      assert.deepEqual(
        consumeTikTokContext(storage, state, org, user, now),
        context,
      );
    else
      assert.throws(() => consumeTikTokContext(storage, state, org, user, now));
    assert.equal(raw, null);
  }
});
