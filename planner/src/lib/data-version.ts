/**
 * Version of the bundled dataset.
 *
 * Bump together with `data/sky` (the files are copied from
 * `skygame-data@<DATA_VERSION>/assets`). Progress saves carry this string so a
 * future schema change can tell old saves apart.
 */

export const DATA_VERSION = "1.5.3";

export const DATA_SOURCE = {
  package: "skygame-data",
  version: DATA_VERSION,
  license: "MIT",
  url: "https://github.com/Silverfeelin/SkyGame-Data",
} as const;
