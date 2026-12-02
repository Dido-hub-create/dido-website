import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { assertPublicDocumentTypes, documentExtensions, postDocuments } from "../src/lib/documents.mjs";

test("post documents link to existing allowed files inside the library only", (t) => {
  const root = mkdtempSync(join(tmpdir(), "dido-documents-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const library = join(root, "public/documents");
  mkdirSync(join(library, "учебни ресурси"), { recursive: true });
  for (const extension of documentExtensions) writeFileSync(join(library, `test.${extension}`), "fixture");
  const filename = "План-за_урок.TXT";
  writeFileSync(join(library, "учебни ресурси", filename), "План за урок");
  writeFileSync(join(root, "public/secret.txt"), "outside");
  assert.doesNotThrow(() => assertPublicDocumentTypes(root));
  assert.equal(postDocuments(documentExtensions.map((ext) => `/documents/test.${ext}`), root).length, 9);

  writeFileSync(join(library, "page.html"), "example");
  writeFileSync(join(library, "program.exe"), "example");
  symlinkSync(join(root, "public/secret.txt"), join(library, "alias.txt"));
  assert.throws(() => assertPublicDocumentTypes(root), /Неразрешен файл/);
  const valid = `/documents/учебни ресурси/${filename}`;
  const encoded = `/documents/${encodeURIComponent("учебни ресурси")}/${encodeURIComponent(filename)}`;
  assert.deepEqual(postDocuments([
    valid, encoded, "/documents/page.html", "/documents/program.exe", "/documents/alias.txt",
    "/documents/missing.txt", "/documents/../secret.txt", "/documents/%2e%2e/secret.txt",
    "/documents/%252e%252e/secret.txt", "/documents/sub%2F..%2Ftest.txt", "/documents/%00.txt",
    "/documents/test.txt?x", "/documents/test.txt#x", "/documents/test%ZZ.txt", "/documents\\test.txt",
    "https://example.com/documents/test.txt", "//example.com/documents/test.txt", "/secret.txt"
  ], root), [{ href: encoded, label: "План за урок.TXT" }]);
  assert.deepEqual(postDocuments(undefined, root), []);
  assert.deepEqual(postDocuments(null, root), []);
});
