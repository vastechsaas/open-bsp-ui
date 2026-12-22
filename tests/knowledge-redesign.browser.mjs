// Run against a localhost Vite instance configured with the dummy backend below.
// No customer data, credentials, provider calls, uploads or messages.
import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import { pathToFileURL } from "node:url";
const { chromium } = await import(
  pathToFileURL(process.env.PLAYWRIGHT_MODULE_PATH).href
);
const browser = await chromium.launch({ channel: "chrome", headless: true });
const output = process.env.KNOWLEDGE_SCREENSHOT_DIR;
if (output) await mkdir(output, { recursive: true });
const results = [];
try {
  const context = await browser.newContext();
  let calls = [];
  await context.route("http://127.0.0.1:59999/**", async (route) => {
    const req = route.request(),
      url = req.url();
    if (req.method() === "OPTIONS")
      return route.fulfill({
        status: 200,
        headers: {
          "access-control-allow-origin": "*",
          "access-control-allow-headers": "*",
        },
      });
    const body = req.postDataJSON();
    calls.push({ url, body });
    let value = [];
    if (url.includes("knowledge_document_settings")) value = { enabled: true };
    if (url.includes("list_knowledge_page"))
      value = [
        {
          id: "entry",
          version: 1,
          published_version: 1,
          state: "published",
          updated_at: "2026-12-22",
          question: "How long does delivery take?",
          answer: "Three to five days.",
          aliases: [],
          tags: [],
          category: "Delivery",
          branch: "",
          source: "Delivery policy",
          total_count: 1,
        },
      ];
    if (url.includes("list_knowledge_documents_page"))
      value = [
        {
          id: "doc",
          version_id: "v1",
          number: 1,
          revision: 1,
          title: "Customer FAQs",
          state: "ready",
          disabled: false,
          answer_count: 8,
          updated_at: "2026-12-22T00:00:00Z",
          total_count: 1,
        },
      ];
    if (url.includes("functions/v1/knowledge-ai"))
      value =
        body.action === "save"
          ? { updated_at: "2026-12-22T01:00:00+00:00" }
          : {
              answer: "Three to five days.",
              reason: "exact",
              ms: 12,
              evidence: [
                {
                  entry_id: "entry",
                  question: "How long does delivery take?",
                  version: 1,
                  source: "Delivery policy",
                  branch: "",
                },
              ],
            };
    return route.fulfill({
      status: 200,
      contentType: "application/json",
      headers: { "access-control-allow-origin": "*" },
      body: JSON.stringify(value),
    });
  });
  for (const width of [390, 1440])
    for (const theme of ["light", "dark"])
      for (const section of ["qa", "behavior", "test", "documents"]) {
        const page = await context.newPage();
        const errors = [];
        page.on("pageerror", (e) => errors.push(e.message));
        await page.setViewportSize({ width, height: 1000 });
        calls = [];
        await page.goto(
          "http://127.0.0.1:5178/tests/fixtures/knowledge-redesign.html?section=" +
            section +
            "&theme=" +
            theme,
        );
        await page.locator(".knowledge-panel").first().waitFor();
        if (section === "qa") {
          await page
            .getByText("How long does delivery take?", { exact: true })
            .click();
          await page
            .getByText("Three to five days.", { exact: true })
            .waitFor();
        }
        if (section === "behavior") {
          await page.getByText("Agent behavior", { exact: true }).waitFor();
          assert.equal(
            await page.locator(".knowledge-language input:checked").count(),
            3,
          );
          const save = page.getByRole("button", {
            name: "Save changes",
            exact: true,
          });
          await save.click();
          await page.getByRole("status").waitFor();
          const call = calls.find((c) => c.body?.action === "save");
          assert(call);
          assert.equal(call.body.behavior.enabled, false);
          assert.equal(call.body.behavior.default_language, "English");
          assert(!("api_key" in call.body.behavior));
          assert(!("mode" in call.body.behavior));
        }
        if (section === "test") {
          await page
            .getByPlaceholder("Ask a test question…")
            .fill("How long does delivery take?");
          await page.getByRole("button", { name: "Test", exact: true }).click();
          await page
            .getByText("Three to five days.", { exact: true })
            .waitFor();
          assert.equal(
            calls.find((c) => c.body?.action === "test").body.generate,
            false,
          );
          await page
            .getByRole("button", { name: "New session", exact: true })
            .click();
          assert.equal(
            await page
              .getByText("Three to five days.", { exact: true })
              .count(),
            0,
          );
        }
        if (section === "documents") {
          await page
            .getByText("Customer FAQs", { exact: false })
            .first()
            .waitFor();
          await page.locator(".knowledge-doc-upload > summary").click();
          await page
            .locator('input[type="file"]')
            .waitFor({ state: "visible" });
        }
        assert.equal(
          await page.evaluate(
            () => document.documentElement.scrollWidth > innerWidth,
          ),
          false,
          section + " overflow at " + width,
        );
        assert.deepEqual(errors, []);
        if (output)
          await page.screenshot({
            path: output + "/" + section + "-" + width + "-" + theme + ".png",
            fullPage: true,
          });
        results.push({ section, width, theme, passed: true });
        await page.close();
      }
  console.log(JSON.stringify(results, null, 2));
} finally {
  await browser.close();
}
