import assert from "node:assert/strict";
import test from "node:test";
import { createRequire } from "node:module";

const { DIDO_BROWSER_MODULE, DIDO_BROWSER_URL, DIDO_BROWSER_EXECUTABLE, DIDO_AXE_PATH } = process.env;

test("help: search, anchors, clipboard, keyboard, accessibility and responsive layout", {
  skip: !DIDO_BROWSER_MODULE || !DIDO_BROWSER_URL,
  timeout: 60000,
}, async () => {
  const require = createRequire(import.meta.url);
  const { chromium } = require(DIDO_BROWSER_MODULE);
  const browser = await chromium.launch({ executablePath: DIDO_BROWSER_EXECUTABLE, args: ["--no-sandbox"] });
  const errors = [];
  try {
    for (const width of [390, 1440]) {
      const context = await browser.newContext({ viewport: { width, height: 900 }, permissions: ["clipboard-read", "clipboard-write"] });
      const page = await context.newPage();
      page.on("pageerror", error => errors.push(error.message));
      assert.equal((await page.goto(new URL("/help/", DIDO_BROWSER_URL).href)).status(), 200);
      await page.keyboard.press("Tab");
      assert.equal(await page.locator(":focus").textContent(), "Към съдържанието");
      await page.keyboard.press("Enter");
      assert.equal(await page.locator(":focus").getAttribute("id"), "help-main");

      const query = page.getByRole("searchbox", { name: "Какво искаш да направиш?" });
      await query.fill("как да вмъкна документ в текста");
      await query.press("Enter");
      assert.equal(await page.locator(":focus").getAttribute("href"), "#inline-document");
      await page.keyboard.press("Enter");
      await page.waitForURL("**/#inline-document");
      assert.equal(await page.locator("#inline-document").evaluate(element => element.open), true);
      assert.equal(await page.locator(":focus").evaluate(element => element.tagName), "SUMMARY");

      await page.getByRole("button", { name: "Копирай · Път към примерния PDF" }).click();
      await page.waitForFunction(() => document.getElementById("help-copy-status")?.textContent === "Копирано.");
      assert.equal(await page.evaluate(() => navigator.clipboard.readText()), "/documents/certificate.pdf");

      await page.getByRole("link", { name: "Откъде да вземеш адреса" }).click();
      await page.waitForURL("**/#document-address");
      assert.equal(await page.locator("#document-address").evaluate(element => element.open), true);
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), true);

      await query.fill("тема без съвпадение xyz");
      await page.waitForFunction(() => document.getElementById("help-search-status")?.textContent.includes("Няма намерени инструкции"));
      assert.equal(await page.getByRole("region", { name: "Резултати от търсенето" }).count(), 0);

      await page.getByRole("navigation", { name: "Категории" }).getByRole("link", { name: "Маршрути и GPX" }).click();
      await page.waitForURL("**/#routes");
      await page.waitForFunction(() => document.activeElement?.id === "routes");
      await page.locator("#routes").getByRole("link", { name: "Навигация в помощта" }).click();
      await page.waitForFunction(() => document.activeElement?.id === "help-categories");
      assert.equal(await page.getByRole("link", { name: "Към сайта DIDO" }).getAttribute("href"), "/");

      if (DIDO_AXE_PATH) {
        await page.addScriptTag({ path: DIDO_AXE_PATH });
        const { violations } = await page.evaluate(() => globalThis.axe.run({
          runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21aa", "best-practice"] },
        }));
        assert.deepEqual(violations.map(({ id, nodes }) => ({ id, targets: nodes.map(node => node.target) })), []);
      }

      await page.reload();
      assert.equal(await page.getByRole("navigation", { name: "Категории" }).isVisible(), true);
      await page.goto(new URL("/help/#text-selection", DIDO_BROWSER_URL).href);
      await page.waitForFunction(() => document.getElementById("text-selection")?.open);
      await context.close();
    }

    const noJs = await browser.newContext({ javaScriptEnabled: false, viewport: { width: 390, height: 900 } });
    const page = await noJs.newPage();
    await page.goto(new URL("/help/#posts", DIDO_BROWSER_URL).href);
    assert.equal(await page.getByRole("searchbox").count(), 0);
    await page.locator("#inline-document summary").click();
    assert.equal(await page.locator("#inline-document .steps").isVisible(), true);
    await noJs.close();
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
});
