import { mkdir, readdir, readFile, writeFile } from "node:fs/promises";
import { renderPage } from "./page.ts";
import type { Digest } from "./types.ts";

const root = new URL("../", import.meta.url);
const read = async (path: string) => JSON.parse(await readFile(new URL(path, root), "utf8")) as Digest;

const latest = await read("data/latest.json");
const saved = (await readdir(new URL("data/days/", root))).map((name) => /^(\d{4}-\d{2}-\d{2})\.json$/.exec(name)?.[1]).filter((date) => date !== undefined);
const dates = [...new Set([...saved, latest.date])].sort().reverse();

await mkdir(new URL("dist/days/", root), { recursive: true });
await writeFile(new URL("dist/index.html", root), renderPage(latest, dates));
for (const date of dates) {
  if (date !== latest.date) await writeFile(new URL(`dist/days/${date}.html`, root), renderPage(await read(`data/days/${date}.json`), dates));
}
