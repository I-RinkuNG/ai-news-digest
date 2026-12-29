import { mkdir, readFile, writeFile } from "node:fs/promises";
import { renderPage } from "./page.ts";
import type { Digest } from "./types.ts";

const root = new URL("../", import.meta.url);
const digest = JSON.parse(await readFile(new URL("data/latest.json", root), "utf8")) as Digest;
await mkdir(new URL("dist/", root), { recursive: true });
await writeFile(new URL("dist/index.html", root), renderPage(digest));
