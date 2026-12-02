import { defineConfig } from "astro/config";
import { appendFileSync, rmSync } from "node:fs";
import { resolve } from "node:path";
import { assertNoPublicGpx, assertGeneratedGpx, assertGeneratedAnalysis, writeGpxHeaders } from "./src/lib/running.mjs";
import { clearSocialImages } from "./src/lib/social.mjs";
import { assertNoPublicGpsExif } from "./src/lib/image-privacy.mjs";
import { assertPublicDocumentTypes } from "./src/lib/documents.mjs";
export default defineConfig({
  // Test projects share node_modules, but must never share content data stores.
  cacheDir: "./.astro/cache",
  output: "static",
  trailingSlash: "always",
  vite: { worker: { format: "es" } },
  integrations: [
    {
      name: "dido-gpx-publication-guard",
      hooks: {
        "astro:build:start": () => {
          rmSync(resolve("dist"), { recursive: true, force: true });
          clearSocialImages();
          assertNoPublicGpx();
          assertPublicDocumentTypes();
        },
        "astro:build:done": async () => {
          assertGeneratedGpx();
          assertGeneratedAnalysis();
          await assertNoPublicGpsExif(resolve("dist"));
          writeGpxHeaders();
          appendFileSync(resolve("dist/_headers"), "\n/documents/*\n  Content-Type: application/octet-stream\n  Content-Disposition: attachment\n  X-Content-Type-Options: nosniff\n");
        },
      },
    },
  ],
});
