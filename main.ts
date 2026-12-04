// news-image-20261203 — copy the approved entry image to the output dir.
//
// Run:  MAKEFUN_OUTPUT_DIR=out node main.ts
// The grader may run this from any working directory, so the source
// image is always resolved from this file's own location, never from
// process.cwd(). The copy is verified byte-for-byte with SHA-256, the
// source is checked against the 1 MiB size cap, and its PNG signature
// + IHDR dimensions are validated (1024x1024) before anything is copied.
// The output directory itself is never deleted — only files inside it
// that this program is about to replace are touched.
import { createHash } from "node:crypto";
import { copyFileSync, mkdirSync, readFileSync, statSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const OUTPUT_NAME = "entry.png";
const MAX_BYTES = 1_048_576; // 1 MiB entry cap from the bounty brief

function sha256Hex(bytes: Buffer): string {
  return createHash("sha256").update(bytes).digest("hex");
}

function checkSize(bytes: Buffer, path: string): void {
  if (bytes.length > MAX_BYTES) {
    throw new Error(
      `entry.png too large: ${bytes.length} bytes at ${path} exceeds the 1 MiB cap (${MAX_BYTES} bytes)`,
    );
  }
}

function checkPngHeader(bytes: Buffer, path: string): void {
  // PNG signature: 89 50 4E 47 0D 0A 1A 0A, then the IHDR chunk whose
  // first 8 data bytes are the big-endian width and height.
  const signature = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  if (bytes.length < 33 || !bytes.subarray(0, 8).equals(signature)) {
    throw new Error(`entry.png at ${path} is not a PNG file (bad signature)`);
  }
  const chunkLength = bytes.readUInt32BE(8);
  const chunkType = bytes.subarray(12, 16).toString("ascii");
  if (chunkLength !== 13 || chunkType !== "IHDR") {
    throw new Error(
      `entry.png at ${path} has no IHDR first chunk (type ${chunkType}, length ${chunkLength})`,
    );
  }
  const width = bytes.readUInt32BE(16);
  const height = bytes.readUInt32BE(20);
  if (width !== 1024 || height !== 1024) {
    throw new Error(
      `entry.png at ${path} is ${width}x${height}, expected 1024x1024`,
    );
  }
}

function main(): void {
  const here = dirname(fileURLToPath(import.meta.url));
  const sourcePath = join(here, OUTPUT_NAME);
  const sourceBytes = readFileSync(sourcePath);
  checkSize(sourceBytes, sourcePath);
  checkPngHeader(sourceBytes, sourcePath);
  const sourceHash = sha256Hex(sourceBytes);

  const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? "/output";
  mkdirSync(outDir, { recursive: true });
  const destPath = join(outDir, OUTPUT_NAME);
  copyFileSync(sourcePath, destPath);

  const copiedBytes = readFileSync(destPath);
  const copiedHash = sha256Hex(copiedBytes);
  if (copiedHash !== sourceHash) {
    throw new Error(
      `entry.png copy mismatch: source ${sourceHash} != copied ${copiedHash}`,
    );
  }
  const size = statSync(destPath).size;
  console.log(`copied ${OUTPUT_NAME} (${size} bytes, sha256 ${copiedHash}) to ${destPath}`);
}

main();
