import { readFile, writeFile } from "node:fs/promises";
import Anthropic from "@anthropic-ai/sdk";
import { STORIES_PER_TOPIC, TOPICS } from "./config.ts";
import { fetchText, parseFeed, withFullText } from "./feeds.ts";
import { summarize } from "./summarize.ts";
import type { Candidates, Digest } from "./types.ts";

const DATA_FILE = new URL("../data/latest.json", import.meta.url);

const now = new Date();
const date = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Bangkok" }).format(now);

const previous = await readFile(DATA_FILE, "utf8").then(
  (json) => JSON.parse(json) as Digest,
  (error: NodeJS.ErrnoException) => {
    if (error.code === "ENOENT") return null;
    throw error;
  },
);
// ไม่เอาข่าวของเมื่อวานมาซ้ำ แต่ถ้ารันซ้ำในวันเดียวกันให้เลือกใหม่ได้
const skipUrls = new Set(
  previous && previous.date !== date ? Object.values(previous.stories).flat().map((story) => story.url) : [],
);

const entries = await Promise.all(
  TOPICS.map(async (topic) => {
    try {
      const latest = parseFeed(await fetchText(topic.feed), topic.id, now, skipUrls);
      const articles = topic.fullPage ? await Promise.all(latest.map(withFullText)) : latest;
      console.log(`${topic.source}: ${articles.length} ข่าว`);
      return [topic.id, articles];
    } catch (error) {
      console.error(`${topic.source}: ดึงไม่สำเร็จ`, error);
      return [topic.id, []];
    }
  }),
);
const candidates = Object.fromEntries(entries) as Candidates;
if (Object.values(candidates).every((articles) => articles.length === 0)) {
  throw new Error("ไม่มีข่าวใหม่จากทุกแหล่ง จึงคงหน้าเดิมไว้");
}

const summarized = Boolean(process.env.ANTHROPIC_API_KEY);
if (!summarized) console.warn("ไม่มี ANTHROPIC_API_KEY จึงแสดงพาดหัวต้นฉบับแทนสรุป");

const stories = summarized
  ? await summarize(candidates, new Anthropic())
  : (Object.fromEntries(
      TOPICS.map((topic) => [
        topic.id,
        candidates[topic.id]
          .slice(0, STORIES_PER_TOPIC)
          .map(({ title, url, publishedAt }) => ({ title, summary: null, url, publishedAt })),
      ]),
    ) as Digest["stories"]);

const digest: Digest = { date, summarized, stories };
await writeFile(DATA_FILE, JSON.stringify(digest, null, 2) + "\n");
