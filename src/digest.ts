import { readFile, writeFile } from "node:fs/promises";
import Anthropic from "@anthropic-ai/sdk";
import { SOURCES, STORIES_PER_TOPIC, TOPICS } from "./config.ts";
import { edit } from "./editor.ts";
import { fetchText, parseFeed } from "./feeds.ts";
import type { Digest } from "./types.ts";

const DATA_FILE = new URL("../data/latest.json", import.meta.url);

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

const summarized = Boolean(process.env.ANTHROPIC_API_KEY);
let stories: Digest["stories"];
if (summarized) {
  stories = await edit(articles, new Anthropic());
} else {
  console.warn("ไม่มี ANTHROPIC_API_KEY จึงแสดงพาดหัวต้นฉบับแทนสรุป");
  stories = { ai: [], dev: [], games: [], tech: [] };
  for (const topic of TOPICS) {
    stories[topic.id] = articles
      .filter((article) => article.source.topic === topic.id)
      .sort((a, b) => b.publishedAt.localeCompare(a.publishedAt))
      .slice(0, STORIES_PER_TOPIC)
      .map(({ title, url, publishedAt, source }) => ({
        title, summary: null, basis: null, caveat: null, publishedAt, sources: [{ name: source.name, url }],
      }));
  }
}

const digest: Digest = { date, summarized, stories };
await writeFile(DATA_FILE, JSON.stringify(digest, null, 2) + "\n");
