import assert from "node:assert/strict";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { test } from "node:test";
import Anthropic from "@anthropic-ai/sdk";
import { articleText, parseFeed, toPlainText } from "../src/feeds.ts";
import { renderPage } from "../src/page.ts";
import { SOURCES } from "../src/config.ts";
import { type Candidate, edit, rank } from "../src/editor.ts";
import type { Article, Digest } from "../src/types.ts";

const now = new Date("2026-12-30T00:00:00Z");
const source = (id: string) => ({ ...SOURCES.find((s) => s.id === id)!, fullPage: false });
const article = (id: string): Article => ({
  id, source: source(id.split("-")[0]!), title: id, content: "x", url: `https://example.com/${id}`, publishedAt: "2026-12-29T12:00:00.000Z",
});
const articles = ["decoder-1", "decoder-2", "engadget-1", "pcgamer-1", "toms-1", "blognone-1"].map(article);
const candidate = (articleIds: string[], extra: Partial<Candidate> = {}): Candidate => ({
  articleIds, topic: "ai", kind: "news", impact: 3, relevance: 3, substance: 3, reason: "", ...extra,
});

test("อ่าน RSS: ตัดข่าวเก่า ข่าวซ้ำ ลิงก์อันตราย และเรียงใหม่สุดก่อน", () => {
  const item = (title: string, link: string, date: string) =>
    `<item><title>${title}</title><link>${link}</link><description><![CDATA[<p>A &amp; B</p>]]></description><pubDate>${date}</pubDate></item>`;
  const xml = `<rss><channel>${[
    item("Older", "https://e.com/1", "Tue, 29 Dec 2026 01:00:00 GMT"),
    item("It&#8217;s new", "https://e.com/2?a=1&amp;b=2", "Tue, 29 Dec 2026 20:00:00 GMT"),
    item("Stale", "https://e.com/3", "Mon, 21 Dec 2026 20:00:00 GMT"),
    item("Bad", "javascript:alert(1)", "Tue, 29 Dec 2026 20:00:00 GMT"),
    item("Yesterday", "https://e.com/4", "Tue, 29 Dec 2026 20:00:00 GMT"),
  ].join("")}</channel></rss>`;
  const result = parseFeed(xml, source("decoder"), now, new Set(["https://e.com/4"]));
  assert.deepEqual(result.map((a) => [a.id, a.title, a.url, a.content]), [
    ["decoder-1", "It’s new", "https://e.com/2?a=1&b=2", "A & B"],
    ["decoder-2", "Older", "https://e.com/1", "A & B"],
  ]);
});

test("อ่าน Atom", () => {
  const xml = `<feed><entry><title type="html">Hi</title><link rel="self" href="https://e.com/self"/><link rel="alternate" href="https://e.com/a"/><updated>2026-12-29T20:00:00Z</updated><summary>S</summary></entry></feed>`;
  assert.equal(parseFeed(xml, source("ars"), now, new Set())[0]?.url, "https://e.com/a");
});

test("ลบ HTML ที่ถูก escape", () => {
  assert.equal(toPlainText("&lt;p&gt;5 &amp;lt; 6&lt;/p&gt;<script>x()</script>"), "5 < 6");
});

test("อ่านเนื้อข่าวเฉพาะย่อหน้ายาวใน article", () => {
  const long = "x".repeat(61);
  assert.equal(articleText(`<p>${long}menu</p><article><p>short</p><p>${long}</p></article><p>${long}</p>`), long);
  assert.equal(articleText(`<div><p>${long}</p></div>`), long);
});

test("เรื่องที่หลายสื่อรายงานขึ้นก่อน และสื่อเจ้าของเดียวกันนับเป็นหนึ่ง", () => {
  const sameOwner = candidate(["pcgamer-1", "toms-1"]);
  const independent = candidate(["decoder-1", "engadget-1"]);
  const strongSingle = candidate(["blognone-1"], { impact: 4, relevance: 4 });
  const result = rank(articles, [sameOwner, independent, strongSingle]);
  assert.deepEqual(result.map((story) => story.articles[0]!.id), ["blognone-1", "decoder-1", "pcgamer-1"]);
});

test("ตัดความเห็น โฆษณา ข่าวลือ ข่าวเนื้อหาบาง และ id ที่ไม่มีจริงหรือใช้แล้ว", () => {
  const result = rank(articles, [
    candidate(["decoder-1"], { kind: "opinion" }),
    candidate(["engadget-1"], { kind: "promo" }),
    candidate(["toms-1"], { kind: "rumor" }),
    candidate(["pcgamer-1"], { substance: 2 }),
    candidate(["fake-1"]),
    candidate(["decoder-2"]),
    candidate(["decoder-2"]),
  ]);
  assert.deepEqual(result.map((story) => story.articles.map((a) => a.id)), [["decoder-2"]]);
});

async function withFakeApi(replies: unknown[], run: (client: Anthropic) => Promise<void>) {
  const server = createServer((_req, res) => {
    const reply = replies.shift();
    res.setHeader("content-type", "application/json");
    res.end(JSON.stringify({
      id: "msg_1", type: "message", role: "assistant", model: "fake", stop_reason: reply ? "end_turn" : "refusal", stop_sequence: null,
      content: reply ? [{ type: "text", text: JSON.stringify(reply) }] : [],
      usage: { input_tokens: 1, output_tokens: 1 },
    }));
  });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  try {
    await run(new Anthropic({ apiKey: "test", baseURL: `http://127.0.0.1:${(server.address() as AddressInfo).port}` }));
  } finally {
    server.closeAllConnections();
    server.close();
  }
}

test("คัด เทียบ เขียน และหยุดเมื่อคำตอบใช้ไม่ได้", async () => {
  const selection = { stories: [candidate(["decoder-1", "engadget-1"])] };
  const writing = { stories: [{ id: "ai-1", title: "ไทย", summary: "สรุป", basis: "แถลงการณ์", caveat: null }] };
  await withFakeApi([selection, writing], async (client) => {
    const [story] = (await edit(articles, client)).ai;
    assert.equal(story?.title, "ไทย");
    assert.deepEqual(story?.sources.map((s) => s.name), ["The Decoder", "Engadget"]);
  });
  await withFakeApi([selection, { stories: [] }], (client) => assert.rejects(edit(articles, client), /ai-1/));
  await withFakeApi([], (client) => assert.rejects(edit(articles, client), /refusal/));
});

test("หน้าเว็บ escape ข้อความและใช้วันกับสีตามเวลาไทย", () => {
  const digest: Digest = {
    date: "2026-12-30", summarized: true,
    stories: { ai: [{ title: "<script>", summary: '"&\nย่อหน้าสอง', basis: "B", caveat: "<b>", publishedAt: now.toISOString(), sources: [{ name: "S", url: "https://e.com/?a=1&b=2" }] }], dev: [], games: [], tech: [] },
  };
  const html = renderPage(digest);
  assert.ok(!html.includes("<script>") && !html.includes("<b>"));
  assert.match(html, /<p>ย่อหน้าสอง<\/p>/);
  assert.match(html, /<h1>วันพุธ<\/h1>/);
  assert.match(html, /30 ธันวาคม 2569/);
  assert.match(html, /--day: #6ccb7f/);
});
