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
    for (const width of [320, 390, 1440]) {
      const context = await browser.newContext({ viewport: { width, height: 900 }, permissions: ["clipboard-read", "clipboard-write"] });
      const page = await context.newPage();
      page.on("pageerror", error => errors.push(error.message));
      assert.equal((await page.goto(new URL("/help/", DIDO_BROWSER_URL).href)).status(), 200);
      await page.keyboard.press("Tab");
      assert.equal(await page.locator(":focus").textContent(), "Към съдържанието");
      await page.keyboard.press("Enter");
      assert.equal(await page.locator(":focus").getAttribute("id"), "help-main");

      const query = page.getByRole("searchbox", { name: "Какво искаш да направиш?" });
      for (const [value, id] of [
        ["PDF", "inline-document"], ["как да добавя PDF", "inline-document"],
        ["лични рекорди", "records-edit"], ["Configuration Invalid", "cms-invalid"],
      ]) {
        await query.fill(value);
        await page.getByRole("button", { name: "Търси", exact: true }).click();
        const result = page.locator(`#help-result-list a[href="#${id}"]`);
        assert.equal(await result.isVisible(), true);
        assert.ok(await result.locator("strong mark").count() > 0);
      }

      await query.fill("изрязване на GPX маршрут");
      await query.press("Enter");
      assert.deepEqual(await page.locator("#help-result-list a").evaluateAll(links =>
        links.map(link => link.getAttribute("href"))), ["#route-map"]);
      await page.keyboard.press("Enter");
      await page.locator("#route-map summary mark").first().waitFor();
      assert.ok((await page.locator("#route-map summary mark").allTextContents()).includes("изрежи"));
      await query.fill("изтриване на снимка");
      await query.press("Enter");
      assert.match(await page.locator("#help-search-status").textContent(), /Няма намерени инструкции/);
      assert.equal(await page.locator("#route-map mark").count(), 0);

      const cmsLink = page.getByRole("navigation", { name: "Отвори инструмент" })
        .getByRole("link", { name: "Pages CMS" });
      assert.equal(await cmsLink.getAttribute("target"), "_blank");
      assert.match(await cmsLink.getAttribute("rel"), /noopener/);

      await query.fill("верижка");
      await query.press("Enter");
      const inlineResult = page.locator('#help-result-list a[href="#inline-document"]');
      assert.deepEqual(await inlineResult.locator("strong mark").allTextContents(), ["връзка"]);
      assert.deepEqual(await inlineResult.locator("span mark").allTextContents(), ["връзката"]);
      assert.deepEqual(await inlineResult.locator("mark").first().evaluate(element => {
        const { backgroundColor, color } = getComputedStyle(element);
        return [backgroundColor, color];
      }), ["rgb(255, 240, 163)", "rgb(36, 32, 18)"]);

      await query.fill("лични рекорди");
      await query.press("Enter");
      await page.keyboard.press("Enter");
      await page.waitForURL("**/#records-edit");
      const records = page.locator("#records-edit");
      await records.locator(".steps mark").getByText("Лични рекорди", { exact: true }).waitFor();
      assert.match(await records.ariaSnapshot(), /Лични рекорди/);
      await page.keyboard.press("Tab");
      await page.keyboard.press("Tab");
      assert.equal(await page.locator(":focus").textContent(), "Към търсенето");
      await page.keyboard.press("Enter");
      await page.waitForFunction(() => document.activeElement?.id === "help-query");
      await query.fill("");
      assert.equal(await page.locator("mark").count(), 0);

      await query.fill("как да вмъкна документ в текста");
      await query.press("Enter");
      assert.equal(await page.locator(":focus").getAttribute("href"), "#inline-document");
      await page.keyboard.press("Enter");
      await page.waitForURL("**/#inline-document");
      assert.equal(await page.locator("#inline-document").evaluate(element => element.open), true);
      assert.equal(await page.locator(":focus").evaluate(element => element.tagName), "SUMMARY");

      const inline = page.locator("#inline-document");
      await inline.locator(".steps mark").first().waitFor();
      const stepSize = await inline.locator(".steps").evaluate(element => parseFloat(getComputedStyle(element).fontSize));
      assert.ok(stepSize >= 17 && stepSize <= 18);
      assert.equal(await records.locator("mark").count(), 0);
      assert.match(await inline.ariaSnapshot(), /Копирай · Път към примерния PDF/);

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
      assert.equal(await page.locator("mark").count(), 0);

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
