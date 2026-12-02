import { existsSync, lstatSync, readdirSync, realpathSync } from "node:fs";
import { extname, join, relative, resolve } from "node:path";

export const documentExtensions = ["pdf", "doc", "docx", "xls", "xlsx", "ppt", "pptx", "txt", "zip"];
const allowedExtension = (name) => documentExtensions.includes(extname(name).slice(1).toLowerCase());
const publicPrefix = "/documents/";

/** @param {string[] | null | undefined} values */
export function postDocuments(values, root = process.cwd()) {
  const directory = resolve(root, "public/documents");
  const documents = new Map();
  for (const value of values ?? []) {
    if (!value.startsWith(publicPrefix)) continue;
    try {
      const parts = value.slice(publicPrefix.length).split("/").map(decodeURIComponent);
      if (parts.some((part) => !part || part.startsWith(".") || /[\\/%?#:\p{Cc}]/u.test(part))) continue;
      const filename = parts.at(-1);
      if (!filename || !allowedExtension(filename)) continue;
      const file = join(directory, ...parts);
      if (!lstatSync(file).isFile() || realpathSync(file) !== file) continue;
      const href = publicPrefix + parts.map(encodeURIComponent).join("/");
      const extension = extname(filename);
      const title = filename.slice(0, -extension.length).replace(/[-_]+/g, " ").trim();
      documents.set(href, { href, label: title ? `${title}${extension}` : filename });
    } catch {
      // Missing files, invalid URL encoding and symlinks never produce links.
    }
  }
  return [...documents.values()];
}

export function assertPublicDocumentTypes(root = process.cwd()) {
  const directory = resolve(root, "public/documents");
  if (!existsSync(directory)) return;
  for (const entry of readdirSync(directory, { recursive: true, withFileTypes: true })) {
    if (entry.isDirectory()) continue;
    if (entry.isFile() && (entry.name === ".gitkeep" || allowedExtension(entry.name))) continue;
    throw new Error(`Неразрешен файл в библиотеката „Документи“: ${relative(directory, join(entry.parentPath, entry.name))}`);
  }
}
