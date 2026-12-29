import assert from "node:assert/strict";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { test } from "node:test";
import Anthropic from "@anthropic-ai/sdk";
import { articleText, parseFeed, toPlainText } from "../src/feeds.ts";
import { renderPage } from "../src/page.ts";
import { matchPicks, summarize } from "../src/summarize.ts";
import type { Article, Candidates, Digest } from "../src/types.ts";

const now = new Date("2026-12-30T00:00:00Z");
const article = (id: string): Article => ({
  id, title: id, content: "x", url: `https://example.com/${id}`, publishedAt: "2026-12-29T12:00:00.000Z",
});
const candidates: Candidates = { ai: [1, 2, 3, 4].map((n) => article(`ai-${n}`)), dev: [article("dev-1")], games: [], tech: [] };
const pick = (id: string) => ({ id, title: `ไทย ${id}`, summary: "สรุป" });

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
  const result = parseFeed(xml, "ai", now, new Set(["https://e.com/4"]));
  assert.deepEqual(result.map((a) => [a.id, a.title, a.url, a.content]), [
    ["ai-1", "It’s new", "https://e.com/2?a=1&b=2", "A & B"],
    ["ai-2", "Older", "https://e.com/1", "A & B"],
  ]);
});

test("อ่าน Atom", () => {
  const xml = `<feed><entry><title type="html">Hi</title><link rel="self" href="https://e.com/self"/><link rel="alternate" href="https://e.com/a"/><updated>2026-12-29T20:00:00Z</updated><summary>S</summary></entry></feed>`;
  assert.equal(parseFeed(xml, "x", now, new Set())[0]?.url, "https://e.com/a");
});

test("ลบ HTML ที่ถูก escape", () => {
  assert.equal(toPlainText("&lt;p&gt;5 &amp;lt; 6&lt;/p&gt;<script>x()</script>"), "5 < 6");
});

test("อ่านเนื้อข่าวเฉพาะย่อหน้ายาวใน article", () => {
  const long = "x".repeat(61);
  assert.equal(articleText(`<p>${long}menu</p><article><p>short</p><p>${long}</p></article><p>${long}</p>`), long);
});

test("ใช้เฉพาะ id ที่มีจริง ไม่ซ้ำ และไม่เกิน 3 ข่าว", () => {
  const result = matchPicks(candidates, ["ai-9", "ai-1", "ai-1", "ai-2", "ai-3", "ai-4", "dev-1"].map(pick));
  assert.deepEqual(result.ai.map((s) => s.url), [1, 2, 3].map((n) => `https://example.com/ai-${n}`));
  assert.equal(result.dev.length, 1);
  assert.throws(() => matchPicks(candidates, [pick("ai-1")]));
});

async function withFakeApi(stopReason: string, run: (client: Anthropic) => Promise<void>) {
  const server = createServer((_req, res) => {
    res.setHeader("content-type", "application/json");
    res.end(JSON.stringify({
      id: "msg_1", type: "message", role: "assistant", model: "fake", stop_reason: stopReason, stop_sequence: null,
      content: stopReason === "end_turn" ? [{ type: "text", text: JSON.stringify({ stories: [pick("ai-2"), pick("dev-1")] }) }] : [],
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

test("แปลงคำตอบ AI เป็นข่าว และหยุดเมื่อคำตอบใช้ไม่ได้", async () => {
  await withFakeApi("end_turn", async (client) => {
    assert.equal((await summarize(candidates, client)).ai[0]?.title, "ไทย ai-2");
  });
  await withFakeApi("refusal", async (client) => {
    await assert.rejects(summarize(candidates, client), /refusal/);
  });
});

test("หน้าเว็บ escape ข้อความและใช้วันกับสีตามเวลาไทย", () => {
  const digest: Digest = {
    date: "2026-12-30", summarized: true,
    stories: { ai: [{ title: "<script>", summary: '"&\nย่อหน้าสอง', url: "https://e.com/?a=1&b=2", publishedAt: now.toISOString() }], dev: [], games: [], tech: [] },
  };
  const html = renderPage(digest);
  assert.ok(!html.includes("<script>"));
  assert.match(html, /<p>ย่อหน้าสอง<\/p>/);
  assert.match(html, /<h1>วันพุธ<\/h1>/);
  assert.match(html, /30 ธันวาคม 2569/);
  assert.match(html, /--day: #6ccb7f/);
});
