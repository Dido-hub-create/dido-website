import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createHelpHighlighter, prepareHelpSearch, searchHelp } from "../src/help/search.mjs";

const html = readFileSync("dist/help/index.html", "utf8");
const indexJson = html.match(/<script[^>]+id="help-index"[^>]*>([\s\S]*?)<\/script>/)?.[1];
assert.ok(indexJson, "the help page includes a local search index");
const documents = JSON.parse(indexJson);
const index = prepareHelpSearch(documents);

test("help is a standalone Bulgarian guide with reachable, unique categories and instructions", () => {
  assert.match(html, /<html lang="bg"/);
  assert.match(html, /<title>DIDO Помощ<\/title>/);
  const fragments = [...html.matchAll(/\bid="([^"]+)"/g)].map(([, id]) => id);
  const ids = new Set(fragments);
  assert.equal(ids.size, fragments.length);
  for (const [, target] of html.matchAll(/href="#([^"]+)"/g)) {
    assert.ok(ids.has(target), `missing help fragment #${target}`);
  }
  const categories = [...html.matchAll(/<section class="guide-section" id="([^"]+)"/g)];
  const instructions = [...html.matchAll(/<details class="instruction" id="([^"]+)"[^>]*>([\s\S]*?)<\/details>/g)];
  assert.equal(categories.length, 10);
  assert.equal(instructions.length, 46);
  assert.deepEqual(instructions.map(([, id]) => id), documents.map(({ id }) => id));
  for (const [, id, content] of instructions) {
    for (const requirement of ["Започни от", "Подготви", "Запазване", "Проверка", "Чести грешки"]) {
      assert.ok(content.includes(requirement), `${id} is missing “${requirement}”`);
    }
    assert.ok(content.includes('<ol class="steps">'), `${id} is missing ordered steps`);
  }
});

test("help search ranks questions, aliases, formats, and errors without an exact phrase", () => {
  const cases = [
    ["как да вляза", "cms-login"],
    ["как да отворя редактор", "cms-login"],
    ["как да сменя логото", "branding"],
    ["как да избера водещата публикация", "home-features"],
    ["как да сменя портрета", "contact-profile"],
    ["как да обновя личния рекорд", "records-edit"],
    ["как да запазя промените", "first-save"],
    ["как да премахна началото на трасето", "route-map"],
    ["как да вмъкна документ в текста", "inline-document"],
    ["документ pdf линк текст", "inline-document"],
    ["прикачване на Word", "attach-document"],
    ["как да сменя надписа на връзката", "link-label"],
    ["откъде да взема адрес на документ", "document-address"],
    ["pdf линк не работи", "pdf-broken"],
    ["Configuration: Invalid", "cms-invalid"],
    ["Configuration Invalid", "cms-invalid"],
    ["лични рекорди", "records-edit"],
    ["как да добавя PDF", "inline-document"],
    ["не виждам редакторите", "missing-editors"],
    ["не виждам маркиран текст", "text-selection"],
    ["как да кача GPX", "route-create"],
    ["сравнение височинен профил", "route-analysis"],
    ["неуспешна публикация в Cloudflare", "deployment-failed"],
  ];
  for (const [query, expected] of cases) {
    assert.equal(searchHelp(index, query)[0]?.id, expected, query);
  }
  for (const query of ["PDF", "документ", "прикачване", "линк", "верижка", "снимка", "галерия", "маршрут", "GPX", "Invalid", "не работи", "не виждам", "публикация"]) {
    assert.ok(searchHelp(index, query).length > 0, query);
  }
  for (const query of ["", "как да", "луна космически кораби", "<img src=\u0000>"]) {
    assert.deepEqual(searchHelp(index, query), [], query);
  }
});

test("DIDO navigation and the public search index do not include the guide", () => {
  for (const path of ["index.html", "tehnologii/index.html", "galeria/index.html", "byagane/index.html"]) {
    assert.doesNotMatch(readFileSync("dist/" + path, "utf8"), /href="\/help\//, path);
  }
  const publicSearch = JSON.parse(readFileSync("dist/search-index.json", "utf8"));
  assert.ok(publicSearch.documents.length > 0);
  assert.ok(publicSearch.documents.every(document => !document.url.startsWith("/help/")));
});

test("highlight ranges keep the original spelling, prefer literal phrases, and avoid weak matches", () => {
  const highlights = (query, text) => createHelpHighlighter(query)(text)
    .map(({ start, end }) => text.slice(start, end));
  assert.deepEqual(highlights("лични рекорди?", "Провери „Лични рекорди“ и личния рекорд."),
    ["Лични рекорди", "личния", "рекорд"]);
  assert.deepEqual(highlights("Configuration Invalid", "Pages CMS: Configuration: Invalid."),
    ["Configuration", "Invalid"]);
  assert.deepEqual(highlights("Configuration: Invalid", "Pages CMS: Configuration: Invalid."),
    ["Configuration: Invalid"]);
  assert.deepEqual(highlights("публикуване", "Публикация, публикувай, публикувано."),
    ["Публикация", "публикувай", "публикувано"]);
  assert.deepEqual(highlights("редактиране", "Редакция, редактирай, промени, обнови."),
    ["Редакция", "редактирай", "промени", "обнови"]);
  assert.deepEqual(highlights("обновяване", "Обнови публикацията, запази промените и редактирай."),
    ["Обнови", "промените", "редактирай"]);
  assert.deepEqual(highlights("публикуване", "Непублична страница и публикация."),
    ["публикация"]);
  assert.deepEqual(highlights("верижка PDF", "Линк, PDF и pdfx"), ["Линк", "PDF"]);
  assert.deepEqual(highlights("как да добавя PDF", "Нов запис. Прикачи PDF."), ["PDF"]);
  assert.deepEqual(highlights("документ", "Документацията описва файлове."), ["файлове"]);
  assert.deepEqual(highlights("", "PDF"), []);
});
