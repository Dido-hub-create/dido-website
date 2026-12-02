import test from "node:test";
import assert from "node:assert/strict";
import {
  cpSync,
  mkdirSync,
  mkdtempSync,
  rmSync,
  symlinkSync,
  writeFileSync,
  readFileSync,
  existsSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { resolve, join } from "node:path";
import { execFileSync } from "node:child_process";
import { zipSync, strToU8 } from "fflate";

test(
  "a fresh build handles empty fields, missing images, dated articles and drafts without changing real content",
  { timeout: 60000 },
  () => {
    const root = resolve(".");
    const fixtureRoot = mkdtempSync(join(tmpdir(), "dido-content-"));
    try {
      for (const entry of [
        "src",
        "public",
        "package.json",
        "tsconfig.json",
        "astro.config.mjs",
      ])
        cpSync(join(root, entry), join(fixtureRoot, entry), {
          recursive: true,
        });
      symlinkSync(
        join(root, "node_modules"),
        join(fixtureRoot, "node_modules"),
        "dir",
      );
      const documents = join(fixtureRoot, "public/documents");
      mkdirSync(documents, { recursive: true });
      writeFileSync(join(documents, "учебен-план.txt"), "Публичен учебен план.");
      const archive = zipSync({ "readme.txt": strToU8("Публичен пример.") });
      writeFileSync(join(documents, "материали.zip"), archive);
      const fixture = (name, value) =>
        writeFileSync(
          join(fixtureRoot, "src/content/posts", `${name}.md`),
          value,
        );
      fixture(
        "qa-empty",
        "---\ntitle: Празни полета\ncover:\ngallery:\ncategory:\ndescription:\ndate:\nstatus:\n---\nТекст без допълнителни данни.",
      );
      fixture(
        "qa-missing",
        "---\ntitle: Липсващи снимки\ncover: /images/missing.jpg\ngallery:\n  - /images/missing.jpg\n---\nСъдържание.",
      );
      fixture("qa-attachment", `---
title: Един документ
attachments: ["/documents/учебен-план.txt"]
---
Текст към документа.`);
      fixture("qa-attachments", `---
title: Няколко документа
attachments:
  - /documents/учебен-план.txt
  - /documents/материали.zip
  - /documents/учебен-план.txt
  - /documents/%2e%2e/downloads/digitalen-kabinet.html
  - https://example.com/documents/external.pdf
  - /documents/липсва.txt
---
Текст към документите.`);
      fixture(
        "qa-dated",
        "---\ntitle: Ново състезание\ncategory: Бягане\ntopic: Състезания\ndate: 2026-11-06\nstatus: published\ncover: public/images/IMG-4a64148048c44ebcb450fa03afe7d8c7-V-1.jpg\n---\n**Форматиран** български текст.",
      );
      fixture(
        "qa-draft",
        "---\ntitle: Скрито съдържание\nstatus: draft\n---\nТова не трябва да се публикува.",
      );
      fixture(
        "qa-old-draft",
        "---\ntitle: Стара чернова\ndraft: true\n---\nСкрита публикация.",
      );
      // An invalid filename must never reach Astro's Markdown parser.
      fixture("Bad.gpx", "---\ninvalid: [\n---\nPRIVATE_BAD_POST");
      const settingsPath = join(fixtureRoot, "src/data/site.json");
      const settings = JSON.parse(readFileSync(settingsPath, "utf8"));
      writeFileSync(settingsPath, JSON.stringify({ ...settings,
        siteName: 'Тест & <име>', siteSubtitle: "Моят дневник",
        logoImage: "/images/dido-bitcoin.svg", navigation: { home: "Старт", running: "Тичане" },
      }));
      execFileSync(
        process.execPath,
        [join(root, "node_modules/astro/bin/astro.mjs"), "build"],
        {
          cwd: fixtureRoot,
          env: { ...process.env, ASTRO_TELEMETRY_DISABLED: "1" },
          stdio: "pipe",
        },
      );
      const page = (name) =>
        readFileSync(join(fixtureRoot, "dist", name), "utf8");
      const textHref = `/documents/${encodeURIComponent("учебен-план.txt")}`;
      const zipHref = `/documents/${encodeURIComponent("материали.zip")}`;
      const single = page("posts/qa-attachment/index.html");
      const multiple = page("posts/qa-attachments/index.html");
      assert.match(single, /Прикачени файлове/);
      assert.ok(single.includes(`href="${textHref}" download`));
      assert.ok(multiple.includes(`href="${zipHref}" download`));
      assert.equal(multiple.split(`href="${textHref}"`).length - 1, 1);
      assert.doesNotMatch(multiple, /external\.pdf|%2e%2e|липсва/);
      assert.doesNotMatch(page("posts/qa-empty/index.html"), /Прикачени файлове/);
      assert.equal(page("documents/учебен-план.txt"), "Публичен учебен план.");
      assert.deepEqual(readFileSync(join(fixtureRoot, "dist/documents/материали.zip")), Buffer.from(archive));
      assert.match(page("_headers"), /\/documents\/\*\n  Content-Type: application\/octet-stream\n  Content-Disposition: attachment\n  X-Content-Type-Options: nosniff/);
      assert.match(
        page("posts/qa-empty/index.html"),
        /Текст без допълнителни данни/,
      );
      assert.doesNotMatch(
        page("posts/qa-empty/index.html"),
        /undefined|null|Invalid Date|<time /,
      );
      assert.doesNotMatch(
        page("posts/qa-missing/index.html"),
        /src="\/images\/missing.jpg"|article-gallery/,
      );
      assert.match(
        page("posts/qa-dated/index.html"),
        /<strong>Форматиран<\/strong>/,
      );
      assert.match(
        page("posts/qa-dated/index.html"),
        /datetime="2026-11-06T00:00:00.000Z"/,
      );
      assert.match(
        page("posts/qa-dated/index.html"),
        /src="\/images\/IMG-4a64148048c44ebcb450fa03afe7d8c7-V-1.jpg"/,
      );
      assert.match(page("byagane/index.html"), /Ново състезание/);
      const home = page("index.html");
      assert.match(home, /Моят дневник/);
      assert.match(home, /class="brand-logo"/);
      assert.match(home, /Тест &amp; &lt;име&gt;/);
      assert.match(home, /href="\/byagane\/"[^>]*>Тичане<\/a>/);
      assert.match(home, /href="\/"[^>]*>Старт<\/a>/);
      assert.ok(!existsSync(join(fixtureRoot, "dist/posts/Bad.gpx")));
      assert.doesNotMatch(home, /PRIVATE_BAD_POST/);
      assert.ok(!existsSync(join(fixtureRoot, "dist/posts/qa-draft")));
      assert.ok(!existsSync(join(fixtureRoot, "dist/posts/qa-old-draft")));
      assert.doesNotMatch(
        page("index.html"),
        /Скрито съдържание|Стара чернова/,
      );
    } finally {
      rmSync(fixtureRoot, { recursive: true, force: true });
    }
  },
);
