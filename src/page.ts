import { TOPICS } from "./config.ts";
import type { Digest, Story } from "./types.ts";

/** สีประจำวันแบบไทย เริ่มจากวันอาทิตย์ */
const DAY_COLORS = ["#ff7a70", "#ffd43b", "#ff9ebb", "#6ccb7f", "#ff9f45", "#6fb7f2", "#b79af0"];

const escapeHtml = (value: string) =>
  value.replace(/[&<>"']/g, (char) => `&#${char.charCodeAt(0)};`);

const format = (date: Date, options: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat("th-TH", { timeZone: "Asia/Bangkok", ...options }).format(date);

function renderStory(story: Story): string {
  const published = format(new Date(story.publishedAt), { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
  const links = story.sources.map((source) => `<a href="${escapeHtml(source.url)}">${escapeHtml(source.name)}</a>`).join(", ");
  const paragraphs = (story.summary ?? "").split(/\n+/).filter(Boolean).map((paragraph) => `<p>${escapeHtml(paragraph)}</p>\n`).join("");
  return `<article>
<h3${story.summary === null ? ' lang="en"' : ""}>${escapeHtml(story.title)}</h3>
${paragraphs}${story.caveat ? `<p class="caveat"><strong>ข้อควรระวัง</strong> ${escapeHtml(story.caveat)}</p>\n` : ""}<footer>
${story.basis ? `<p>ที่มาของข้อมูล: ${escapeHtml(story.basis)}</p>\n` : ""}<p>${story.sources.length > 1 ? `รายงานโดย ${story.sources.length} สื่อ` : "พบในสื่อเดียว"}: ${links}</p>
<time datetime="${escapeHtml(story.publishedAt)}">${published} น.</time>
</footer>
</article>`;
}

export function renderPage(digest: Digest): string {
  const day = new Date(`${digest.date}T12:00:00+07:00`);
  const weekday = format(day, { weekday: "long" });
  const fullDate = format(day, { day: "numeric", month: "long", year: "numeric" });
  const color = DAY_COLORS[new Date(`${digest.date}T00:00:00Z`).getUTCDay()]!;

  const sections = TOPICS.map((topic) => {
    const stories = digest.stories[topic.id];
    return `<section aria-labelledby="${topic.id}">
<h2 id="${topic.id}">${topic.name}</h2>
<div>${stories.length ? stories.map(renderStory).join("\n") : "<p>วันนี้ไม่มีข่าวที่ผ่านเกณฑ์ในหัวข้อนี้</p>"}</div>
</section>`;
  }).join("\n");

  return `<!doctype html>
<html lang="th">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="theme-color" content="${color}">
<meta name="description" content="สรุปข่าว AI เว็บ เกม และเทคโนโลยีเป็นภาษาไทย ทุกเช้า">
<title>ข่าวเช้า${weekday}ที่ ${fullDate}</title>
<link rel="icon" href="data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1 1"><circle cx=".5" cy=".5" r=".5" fill="${color}"/></svg>`)}">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Anuphan:wght@600;700&family=IBM+Plex+Sans+Thai+Looped:wght@400;500;700&display=swap">
<style>
:root { color-scheme: light dark; --day: ${color}; --page: light-dark(#ffffff, #1d1b26); --ink: light-dark(#211d2e, #f0eef6); --soft: light-dark(#625d73, #aaa4bb); }
* { box-sizing: border-box; margin: 0; }
body { background: var(--page); color: var(--ink); font: 1.0625rem/1.75 "IBM Plex Sans Thai Looped", sans-serif; }
h1, h2, h3 { font-family: Anuphan, sans-serif; text-wrap: balance; }
.day { background: var(--day); color: #211d2e; padding: 1.5rem max(1.25rem, calc((100vw - 60rem) / 2)) 1.5rem; }
.day h1 { font-size: clamp(3rem, 17vw, 10rem); font-weight: 700; line-height: 1.5; letter-spacing: -.02em; margin-left: -.04em; }
.day p { font-size: 1.125rem; font-weight: 500; }
main { max-width: 62.5rem; margin: auto; padding: 0 1.25rem 4rem; }
.notice { margin-top: 2rem; }
section { padding-top: 3rem; }
h2 { font-size: 1.75rem; line-height: 1.4; margin-bottom: 1.25rem; }
article footer { margin-top: .75rem; color: var(--soft); font-size: .9375rem; }
article footer p { margin-top: 0; }
.caveat { background: color-mix(in srgb, var(--day) 22%, transparent); padding: .5rem .875rem; }
article + article { margin-top: 2.75rem; }
article p { max-width: 38rem; margin-top: .5rem; }
h3 { max-width: 38rem; font-size: 1.25rem; font-weight: 600; line-height: 1.55; }
a { color: inherit; text-decoration: underline; text-decoration-color: var(--day); text-decoration-thickness: .15em; text-underline-offset: .28em; }
a:hover { background: var(--day); color: #211d2e; }
a:focus-visible { outline: 3px solid currentColor; outline-offset: 3px; }
@media (min-width: 52rem) {
  section { display: grid; grid-template-columns: 16rem 1fr; gap: 3rem; padding-top: 4.5rem; }
  h2 { position: sticky; top: 1.5rem; align-self: start; }
}
</style>
</head>
<body>
<header class="day">
<h1>${weekday}</h1>
<p>ข่าวเช้าวันที่ ${fullDate}</p>
</header>
<main>
${digest.summarized ? "" : '<p class="notice">วันนี้ยังไม่มีสรุปภาษาไทย ด้านล่างเป็นพาดหัวล่าสุดจากต้นฉบับ</p>\n'}${sections}
</main>
</body>
</html>
`;
}
