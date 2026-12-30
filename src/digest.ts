import { mkdir, readFile, writeFile } from "node:fs/promises";
import { askClaude, canAsk } from "./claude.ts";
import { SOURCES, STORIES_PER_TOPIC, TOPICS } from "./config.ts";
import { edit } from "./editor.ts";
import { fetchText, parseFeed } from "./feeds.ts";
import type { Digest } from "./types.ts";

const DATA_FILE = new URL("../data/latest.json", import.meta.url);
const DAYS_DIR = new URL("../data/days/", import.meta.url);

const now = new Date();
const date = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Bangkok" }).format(now);

const previous = JSON.parse(await readFile(DATA_FILE, "utf8")) as Digest;
// ไม่เอาข่าวของเมื่อวานมาซ้ำ แต่ถ้ารันซ้ำในวันเดียวกันให้เลือกใหม่ได้
const skipUrls = new Set(
  previous.date === date ? [] : Object.values(previous.stories).flat().flatMap((story) => story.sources.map((source) => source.url)),
);

const articles = (
  await Promise.all(
    SOURCES.map(async (source) => {
      try {
        const found = parseFeed(await fetchText(source.feed), source, now, skipUrls);
        console.log(`${source.name}: ${found.length} ข่าว`);
        return found;
      } catch (error) {
        console.error(`${source.name}: ดึงไม่สำเร็จ`, error);
        return [];
      }
    }),
  )
).flat();
if (!articles.length) throw new Error("ไม่มีข่าวใหม่จากทุกแหล่ง จึงคงหน้าเดิมไว้");

const summarized = canAsk;
let stories: Digest["stories"];
if (summarized) {
  stories = await edit(articles, askClaude);
} else {
  console.warn("ไม่มี CLAUDE_CODE_OAUTH_TOKEN จึงแสดงพาดหัวต้นฉบับแทนสรุป");
  stories = { ai: [], dev: [], games: [], tech: [] };
  for (const topic of TOPICS) {
    stories[topic.id] = articles
      .filter((article) => article.source.topic === topic.id)
      .sort((a, b) => b.publishedAt.localeCompare(a.publishedAt))
      .slice(0, STORIES_PER_TOPIC)
      .map(({ title, url, publishedAt, source }) => ({
        title, summary: null, publishedAt, sources: [{ name: source.name, url }],
      }));
  }
}

const digest: Digest = { date, summarized, stories };
const json = JSON.stringify(digest, null, 2) + "\n";
await mkdir(DAYS_DIR, { recursive: true });
await writeFile(new URL(`${date}.json`, DAYS_DIR), json);
await writeFile(DATA_FILE, json);
