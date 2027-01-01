import assert from "node:assert/strict";
import { test } from "node:test";
import type { Ask } from "../src/claude.ts";
import { articleText, parseFeed, toPlainText } from "../src/feeds.ts";
import { renderPage } from "../src/page.ts";
import { fixSpeech, type Issue } from "../src/fix-speech.ts";
import { toSpeech } from "../src/speech.ts";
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

const fakeAsk = (...replies: unknown[]): Ask => async (_system, _input, schema) => schema.parse(replies.shift());

test("คัด เทียบ เขียน และหยุดเมื่อคำตอบใช้ไม่ได้", async () => {
  const selection = { stories: [candidate(["decoder-1", "engadget-1"])] };
  const writing = { stories: [{ id: "ai-1", title: "ไทย", summary: "สรุป Vercel", readings: [
    { word: "Vercel", reading: "เวอร์เซล" }, { word: "Zed", reading: "เซด" }, { word: "สรุป", reading: "สะหรุบ" },
  ] }] };
  const [story] = (await edit(articles, fakeAsk(selection, writing))).ai;
  assert.equal(story?.title, "ไทย");
  assert.deepEqual(story?.readings, { Vercel: "เวอร์เซล" });
  assert.deepEqual(story?.sources.map((s) => s.name), ["The Decoder", "Engadget"]);
  await assert.rejects(edit(articles, fakeAsk(selection, { stories: [] })), /ai-1/);
  await assert.rejects(edit(articles, fakeAsk({ stories: [] })), /เกณฑ์/);
});

test("หน้าเว็บ escape ข้อความและใช้วันกับสีตามเวลาไทย", () => {
  const digest: Digest = {
    date: "2026-12-30", summarized: true,
    stories: { ai: [{ title: "<script>", summary: "<b>", publishedAt: now.toISOString(), sources: [{ name: "S", url: "https://e.com/?a=1&b=2" }] }], dev: [], games: [], tech: [] },
  };
  const html = renderPage(digest);
  assert.ok(html.includes('<h2 data-speech="&#60;script&#62;">&#60;script&#62;</h2>') && html.includes('<p class="summary" data-speech="&#60;b&#62;">&#60;b&#62;</p>'));
  assert.equal(html.split("<script>").length, 2, "มีแค่ script ของปุ่มฟังข่าว");
  assert.match(html, /<h1>วันพุธ<\/h1>/);
  assert.match(html, /30 ธันวาคม 2569/);
  assert.match(html, /--day: #6ccb7f/);
});

test("แปลงตัวย่อเป็นคำอ่าน", () => {
  assert.equal(toSpeech("AI เจาะ RSA และ SHA-256 บน PS3", { Claude: "คล็อด" }), "เอไอ เจาะ อาร์เอสเอ และ เอสเอชเอ 256 บน พีเอส 3");
  assert.equal(toSpeech("OpenAI โต 10% ใน ธ.ค.", { OpenAI: "โอเพนเอไอ" }), "โอเพนเอไอ โต 10 เปอร์เซ็นต์ ใน ธันวาคม");
  assert.equal(toSpeech("แอปMacบน iPhone 9 และ Machine", { Mac: "แมค", iPhone: "ไอโฟน" }), "แอปแมคบน ไอโฟน 9 และ Machine");
});

test("ใช้คำอ่านที่มากับข่าว แต่คลังคำอ่านมาก่อน และไม่สนตัวพิมพ์", () => {
  const readings = { Vercel: "เวอร์เซล", claude: "คลาวด์" };
  assert.equal(toSpeech("vercel กับ Claude และ CLAUDE", { Claude: "คล็อด" }, readings), "เวอร์เซล กับ คล็อด และ คล็อด");
  assert.equal(toSpeech("v3 v3.5 v30", { v3: "วีสาม" }), "วีสาม v3.5 v30");
});

test("ลิงก์ข่าวย้อนหลังไปถูกหน้า", () => {
  const dates = ["2027-01-02", "2026-12-31", "2026-12-30"];
  const page = (date: string, days?: string[]) => renderPage({ date, summarized: true, stories: { ai: [], dev: [], games: [], tech: [] } }, days);
  assert.match(page("2027-01-02", dates), /<a href="days\/2026-12-31.html">วันก่อนหน้า<\/a>/);
  assert.ok(!page("2027-01-02", dates).includes("วันถัดไป"));
  assert.match(page("2026-12-31", dates), /<a href="..\/days\/2026-12-30.html">วันก่อนหน้า<\/a>\n<a href="..\/">วันถัดไป<\/a>/);
  assert.ok(!page("2026-12-30", dates).includes("วันก่อนหน้า"));
  assert.ok(!page("2026-12-30").includes('<nav class="days"'));
});

test("แก้คำอ่านเฉพาะคำที่อยู่ในข่าวและเป็นอักษรไทย", async () => {
  const issue = (number: number, title: string): Issue => ({ number, title: `อ่านผิด: ${title}`, body: "", comments: [] });
  const stories = new Map([["Zed ออกรุ่นใหม่", "Zed ออกรุ่นใหม่\nเร็วกว่า C++ เดิม"]]);
  const answer = { issues: [{ number: 1, fixes: [
    { word: "Zed", reading: "เซด" }, { word: "C++", reading: "ซีพลัสพลัส" }, { word: "Claude", reading: "คลาวด์" }, { word: "ออก", reading: "<script>" },
  ] }] };
  const { words, replies } = await fixSpeech([issue(1, "Zed ออกรุ่นใหม่"), issue(2, "อื่น")], stories, { Claude: "คล็อด" }, fakeAsk(answer));
  assert.deepEqual(words, { Claude: "คล็อด", Zed: "เซด", "C++": "ซีพลัสพลัส" });
  assert.match(replies[0]!.body, /Zed → เซด/);
  assert.match(replies[1]!.body, /ยังไม่รู้/);
  assert.equal(toSpeech("Zed กับ C++", words), "เซด กับ ซีพลัสพลัส");
});
