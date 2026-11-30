import { defineConfig } from "astro/config";
import { rmSync } from "node:fs";
import { resolve } from "node:path";
import { assertNoPublicGpx, assertGeneratedGpx, assertGeneratedAnalysis, writeGpxHeaders } from "./src/lib/running.mjs";
import { clearSocialImages } from "./src/lib/social.mjs";
import { assertNoPublicGpsExif } from "./src/lib/image-privacy.mjs";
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
        },
        "astro:build:done": async () => {
          assertGeneratedGpx();
          assertGeneratedAnalysis();
          await assertNoPublicGpsExif(resolve("dist"));
          writeGpxHeaders();
        },
      },
    },
  ],
});
