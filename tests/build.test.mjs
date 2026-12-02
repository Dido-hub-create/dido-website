import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, existsSync, statSync } from "node:fs";
import { resolve, join } from "node:path";
const output = resolve("dist");
const read = (path) => readFileSync(join(output, path), "utf8");
const oldPost = "posts/2026-11-06-moyata-purva-probna-publikaciya/index.html";

test("all requested pages are generated as Bulgarian static HTML", () => {
  for (const page of [
    "index.html",
    "byagane/index.html",
    "tehnologii/index.html",
    "polezno/index.html",
    "za-men/index.html",
    "finansi/index.html",
    "404.html",
    oldPost,
  ]) {
    const html = read(page);
    assert.match(html, /<html lang="bg"/);
    assert.match(html, /<title>[^<]*DIDO[^<]*<\/title>/);
  }
});
test("existing article retains its text, cover, inline photo and gallery", () => {
  const html = read(oldPost);
  assert.match(html, /Моята първа пробна публикация/);
  assert.match(html, /Това е първата публикация/);
  for (const name of [
    "IMG-4a64148048c44ebcb450fa03afe7d8c7-V-1.jpg",
    "IMG-39abdac7b2b4087b8449eee5b19e537e-V.jpg",
    "IMG-76dcf8302e6b897299ac8f9aafe90daf-V.jpg",
  ])
    assert.ok(html.includes(`/images/${name}`), name);
  assert.match(html, /data-gallery-image/);
  const source = readFileSync("src/content/posts/2026-11-06-moyata-purva-probna-publikaciya.md", "utf8");
  const frontmatter = source.match(/^---\\s*\\n([\\s\\S]*?)\\n---/)?.[1] ?? "";
  const dateField = frontmatter.match(/^date:\\s*(.*?)\\s*$/m)?.[1]?.replace(/^["']|["']$/g, "");
  const renderedDate = html.match(/<time datetime="([^"]+)">/);
  if (dateField) {
    assert.ok(renderedDate, "an article with a date field displays its date");
    assert.equal(renderedDate[1], new Date(dateField).toISOString());
  } else {
    assert.equal(renderedDate, null, "an article without a date field does not invent a date");
  }
  assert.match(read("index.html"), /Моята първа пробна публикация/);
  assert.match(read("polezno/index.html"), /Моята първа пробна публикация/);
});
test("every generated local link, image, stylesheet, script and fragment has a target", () => {
  const walk = (dir) =>
    readdirSync(dir).flatMap((name) =>
      statSync(join(dir, name)).isDirectory()
        ? walk(join(dir, name))
        : [join(dir, name)],
    );
  for (const file of walk(output).filter((file) => file.endsWith(".html"))) {
    const html = readFileSync(file, "utf8");
    const base = new URL(
      file.slice(output.length) === "/index.html"
        ? "/"
        : file.slice(output.length).replace(/index\.html$/, ""),
      "https://dido.invalid",
    );
    for (const match of html.matchAll(/(?:href|src)="([^"]+)"/g)) {
      const url = new URL(match[1].replaceAll("&amp;", "&"), base);
      if (url.origin !== base.origin) continue;
      let target = join(output, decodeURIComponent(url.pathname));
      if (existsSync(target) && statSync(target).isDirectory())
        target = join(target, "index.html");
      assert.ok(existsSync(target), `${file}: missing ${match[1]}`);
      if (url.hash && target.endsWith(".html")) {
        const fragment = decodeURIComponent(url.hash.slice(1));
        assert.ok(
          readFileSync(target, "utf8").includes(`id="${fragment}"`),
          `missing #${fragment} in ${target}`,
        );
      }
    }
  }
});
test("saved running results are shown and apps have no pretend launch links", () => {
  const html = read("index.html");
  const records = JSON.parse(readFileSync("src/data/site.json", "utf8")).records ?? {};
  const values = ['oneKm','fiveKm','tenKm','halfMarathon'].map(key => typeof records[key]==='string' ? records[key].trim() : '');
  const section = html.match(/<section\b[^>]*\bid="lichni-rekordi"[^>]*>[\s\S]*?<\/section>/)?.[0];
  assert.ok(section, 'the personal records section exists');
  const escaped = value => value.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
  assert.deepEqual(Array.from(section.matchAll(/<strong\b[^>]*>([^<]*)<\/strong>/g), match=>match[1]), values.map(value=>escaped(value || '—')));
  assert.equal((section.match(/<small(?:\s[^>]*)?>Предстои<\/small>/g) ?? []).length, values.filter(value=>!value).length);
  assert.doesNotMatch(html, /Планирано|В разработка|Достъпно/);
  assert.ok(html.includes('/prilozheniya/'));
  assert.doesNotMatch(html, /href="#"/);
});
