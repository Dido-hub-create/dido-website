import { readFile, readdir } from "node:fs/promises";
import { join, relative } from "node:path";
import sharp from "sharp";

const exifHeader = Buffer.from("Exif\0\0");
const pngHeader = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
const heifBrands = new Set(["avif", "avis", "heic", "heix", "hevc", "hevx", "mif1", "msf1"]);

function isTiff(bytes) {
  return bytes.length >= 4 && [0x49492a00, 0x4d4d002a, 0x49492b00, 0x4d4d002b].includes(bytes.readUInt32BE(0));
}

function isExifImage(bytes) {
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return true;
  if (bytes.subarray(0, 8).equals(pngHeader)) return true;
  if (bytes.toString("ascii", 0, 4) === "RIFF" && bytes.toString("ascii", 8, 12) === "WEBP") return true;
  if (bytes.length < 16 || bytes.toString("ascii", 4, 8) !== "ftyp") return false;
  if (heifBrands.has(bytes.toString("ascii", 8, 12))) return true;
  const end = Math.min(bytes.readUInt32BE(0), bytes.length);
  for (let offset = 16; offset + 4 <= end; offset += 4) {
    if (heifBrands.has(bytes.toString("ascii", offset, offset + 4))) return true;
  }
  return false;
}

function hasGpsExif(exif) {
  const tiff = exif.subarray(0, 6).equals(exifHeader) ? exif.subarray(6) : exif;
  const order = tiff.toString("ascii", 0, 2);
  if (tiff.length < 8 || (order !== "II" && order !== "MM")) throw new Error("Invalid EXIF header");
  const read16 = order === "II" ? tiff.readUInt16LE.bind(tiff) : tiff.readUInt16BE.bind(tiff);
  const read32 = order === "II" ? tiff.readUInt32LE.bind(tiff) : tiff.readUInt32BE.bind(tiff);
  if (read16(2) !== 42) throw new Error("Unsupported TIFF header");

  const visited = new Set();
  let directory = read32(4);
  while (directory !== 0) {
    if (directory < 8 || directory + 2 > tiff.length || visited.has(directory)) throw new Error("Invalid EXIF directory");
    visited.add(directory);
    const firstEntry = directory + 2;
    const nextDirectory = firstEntry + read16(directory) * 12;
    if (nextDirectory + 4 > tiff.length) throw new Error("Incomplete EXIF directory");
    for (let entry = firstEntry; entry < nextDirectory; entry += 12) {
      // The GPS IFD pointer alone is enough. Never read or log coordinates.
      if (read16(entry) === 0x8825) return true;
    }
    directory = read32(nextDirectory);
  }
  return false;
}

export async function assertNoPublicGpsExif(root) {
  for (const item of await readdir(root, { recursive: true, withFileTypes: true })) {
    if (!item.isFile()) continue;
    const file = join(item.parentPath, item.name);
    const bytes = await readFile(file);
    const tiff = isTiff(bytes);
    if (!tiff && !isExifImage(bytes)) continue;
    let hasGps;
    try {
      const exif = tiff ? bytes : (await sharp(bytes).metadata()).exif;
      hasGps = exif && hasGpsExif(exif);
    } catch {
      throw new Error(`EXIF не може да бъде проверен: ${relative(root, file)}`);
    }
    if (hasGps) throw new Error(`GPS EXIF в публично изображение: ${relative(root, file)}. Премахнете GPS метаданните преди публикуване.`);
  }
}
