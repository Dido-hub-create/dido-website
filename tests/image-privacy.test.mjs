import assert from "node:assert/strict";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import sharp from "sharp";
import { assertNoPublicGpsExif } from "../src/lib/image-privacy.mjs";

test("public image guard rejects GPS EXIF without reading coordinates", async () => {
  const folder = await mkdtemp(join(tmpdir(), "dido-image-privacy-"));
  const image = { create: { width: 2, height: 2, channels: 3, background: "white" } };
  try {
    for (const format of ["jpeg", "png", "webp", "avif"]) {
      // GPSVersionID creates a GPS directory without embedding any coordinates.
      const photo = await sharp(image)[format]().withExif({ IFD3: { GPSVersionID: "2 3 0 0" } }).toBuffer();
      const file = join(folder, `${format}.bin`);
      await writeFile(file, photo);
      await assert.rejects(assertNoPublicGpsExif(folder), /GPS EXIF.*\.bin/);
      const safePhoto = await sharp(photo)[format]().withExif({ IFD0: { Orientation: "1" } }).toBuffer();
      await writeFile(file, safePhoto);
      await assert.doesNotReject(assertNoPublicGpsExif(folder));
    }
  } finally {
    await rm(folder, { recursive: true, force: true });
  }
});
