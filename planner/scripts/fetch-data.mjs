#!/usr/bin/env node
/**
 * Downloads the raw SkyGame-Data assets this project reads at build time.
 *
 * The assets are ~1.9 MB of JSON from the MIT-licensed skygame-data package.
 * They are not committed: this script fetches the exact published version into
 * `data/sky/`, so a fresh clone only needs `npm install && npm run fetch-data`.
 *
 * Run again after bumping DATA_VERSION in `src/lib/data-version.ts`.
 */

import { mkdir, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const VERSION = "1.5.3";
const BASE = `https://unpkg.com/skygame-data@${VERSION}/assets`;

const FILES = [
  "areas.json",
  "event-instance-spirits.json",
  "event-instances.json",
  "events.json",
  "item-lists.json",
  "items.json",
  "nodes.json",
  "realms.json",
  "seasons.json",
  "shops.json",
  "special-visit-spirits.json",
  "special-visits.json",
  "spirit-tree-tiers.json",
  "spirit-trees.json",
  "spirits.json",
  "traveling-spirits.json",
];

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const target = resolve(root, "data/sky");

await mkdir(target, { recursive: true });

let total = 0;
for (const file of FILES) {
  const url = `${BASE}/${file}`;
  const response = await fetch(url);
  if (!response.ok) {
    console.error(`✗ ${file} — HTTP ${response.status}`);
    process.exitCode = 1;
    continue;
  }
  const text = await response.text();
  // Fail loudly on a truncated download instead of writing broken JSON.
  JSON.parse(text);
  await writeFile(resolve(target, file), text);
  total += text.length;
  console.log(`✓ ${file} — ${(text.length / 1024).toFixed(0)} KB`);
}

console.log(`\n${FILES.length} files, ${(total / 1024 / 1024).toFixed(2)} MB → data/sky/`);
