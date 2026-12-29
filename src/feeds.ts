import { XMLParser } from "fast-xml-parser";
import { ARTICLES_PER_SOURCE, CONTENT_CHARS, MAX_AGE_HOURS, type Source } from "./config.ts";
import type { Article } from "./types.ts";

const parser = new XMLParser({
  ignoreAttributes: false,
  parseTagValue: false,
  processEntities: false,
  isArray: (name) => name === "item" || name === "entry" || name === "link",
});

const NAMED: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " " };

function decode(text: string): string {
  return text.replace(/&(#x[\da-f]+|#\d+|[a-z]+);/gi, (match, entity: string) => {
    if (!entity.startsWith("#")) return NAMED[entity.toLowerCase()] ?? match;
    const code = /^#x/i.test(entity) ? parseInt(entity.slice(2), 16) : parseInt(entity.slice(1), 10);
    return code <= 0x10ffff ? String.fromCodePoint(code) : match;
  });
}

export function toPlainText(html: string): string {
  const withoutTags = decode(html)
    .replace(/<(script|style)\b[\s\S]*?<\/\1>/gi, " ")
    .replace(/<\/?[a-z!][^>]*>/gi, " ");
  return decode(withoutTags).replace(/\s+/g, " ").trim();
}

type Node = Record<string, unknown>;

function text(value: unknown): string {
  if (typeof value === "string") return value;
  if (Array.isArray(value)) return text(value[0]);
  if (value && typeof value === "object") return text((value as Node)["#text"]);
  return "";
}

function linkOf(item: Node): string | null {
  const links = Array.isArray(item.link) ? item.link : [];
  const alternate = links.find((l) => l?.["@_rel"] === "alternate") ?? links[0];
  const raw = decode(typeof alternate === "string" ? alternate : (alternate?.["@_href"] ?? text(alternate))).trim();
  try {
    const url = new URL(raw);
    return url.protocol === "https:" || url.protocol === "http:" ? url.href : null;
  } catch {
    return null;
  }
}

export function parseFeed(xml: string, source: Source, now: Date, skipUrls: ReadonlySet<string>): Article[] {
  const doc = parser.parse(xml);
  const items: Node[] = doc.rss?.channel?.item ?? doc.feed?.entry ?? [];
  const oldest = now.getTime() - MAX_AGE_HOURS * 3_600_000;
  const seen = new Set(skipUrls);
  const articles: Omit<Article, "id" | "source">[] = [];

  for (const item of items) {
    const title = toPlainText(text(item.title));
    const url = linkOf(item);
    const published = Date.parse(text(item.pubDate ?? item.published ?? item.updated ?? item["dc:date"]));
    if (!title || !url || seen.has(url) || !(published >= oldest)) continue;
    seen.add(url);
    const content = [item["content:encoded"], item.content, item.description, item.summary]
      .map((value) => toPlainText(text(value)))
      .reduce((longest, value) => (value.length > longest.length ? value : longest), "");
    articles.push({ title, url, content: content.slice(0, CONTENT_CHARS), publishedAt: new Date(published).toISOString() });
  }

  return articles
    .sort((a, b) => b.publishedAt.localeCompare(a.publishedAt))
    .slice(0, ARTICLES_PER_SOURCE)
    .map((article, index) => ({ id: `${source.id}-${index + 1}`, source, ...article }));
}

/** ดึงย่อหน้าจากตัวข่าว ถ้ามี <article> จะข้ามเมนูและข้อความสมัครสมาชิกที่อยู่ข้างนอก */
export function articleText(html: string): string {
  const body = html.match(/<article\b[\s\S]*<\/article>/i)?.[0] ?? html;
  return [...body.matchAll(/<p\b[^>]*>([\s\S]*?)<\/p>/gi)]
    .map((match) => toPlainText(match[1]!))
    .filter((paragraph) => paragraph.length > 60)
    .join("\n");
}

/** ถ้าเปิดหน้าข่าวไม่ได้ ใช้คำโปรยจาก feed ต่อไป */
export async function withFullText(article: Article): Promise<Article> {
  if (!article.source.fullPage) return article;
  try {
    const full = articleText(await fetchText(article.url));
    return full.length > article.content.length ? { ...article, content: full.slice(0, CONTENT_CHARS) } : article;
  } catch (error) {
    console.warn(`อ่านหน้าเต็มไม่ได้: ${article.url}`, error);
    return article;
  }
}

export async function fetchText(url: string): Promise<string> {
  const response = await fetch(url, {
    headers: { "user-agent": "ai-news-digest/1.0" },
    signal: AbortSignal.timeout(20_000),
  });
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  return response.text();
}
