import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { canAccessPath } from "../src/utils/RoleAccess";

void test("Developer API routes require owner role", () => {
  for (const path of ["/developer-api", "/developer-api/credentials"]) {
    assert.equal(canAccessPath("owner", path), true);
    for (const role of ["admin", "agent", "supervisor", null] as const) {
      assert.equal(canAccessPath(role, path), false);
    }
  }
});

void test("Developer API shares integration controls with platform only", () => {
  const source = (path: string) =>
    readFileSync(new URL("../src/" + path, import.meta.url), "utf8");
  assert.match(
    source("routes/_auth/developer-api.tsx"),
    /TemplateIntegrations/,
  );
  assert.match(
    source("components/platform/PlatformApiManagement.tsx"),
    /TemplateIntegrations/,
  );
  assert.doesNotMatch(
    source("routes/_auth/settings/api-keys/index.tsx"),
    /TemplateIntegrations/,
  );
  assert.match(source("components/Menu.tsx"), /developer.allowed/);
});
