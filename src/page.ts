import { TOPICS } from "./config.ts";
import { toSpeech, WORDS } from "./speech.ts";
import type { Digest, Story } from "./types.ts";

/** สีประจำวันแบบไทย เริ่มจากวันอาทิตย์ */
const DAY_COLORS = ["#ff7a70", "#ffd43b", "#ff9ebb", "#6ccb7f", "#ff9f45", "#6fb7f2", "#b79af0"];

const escapeHtml = (value: string) =>
  value.replace(/[&<>"']/g, (char) => `&#${char.charCodeAt(0)};`);

const format = (date: Date, options: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat("th-TH", { timeZone: "Asia/Bangkok", ...options }).format(date);

function renderPost(story: Story, topic: string): string {
  const links = story.sources.map((source) => `<a href="${escapeHtml(source.url)}">${escapeHtml(source.name)}</a>`).join(", ");
  const speech = (text: string) => escapeHtml(toSpeech(text, WORDS, story.readings));
  return `<article>
<p class="topic">${topic}</p>
<h2${story.summary === null ? ' lang="en"' : ` data-speech="${speech(story.title)}"`}>${escapeHtml(story.title)}</h2>
${story.summary === null ? "" : `<p class="summary" data-speech="${speech(story.summary)}">${escapeHtml(story.summary)}</p>\n`}<p class="source">อ่านต่อที่ ${links}</p>
</article>`;
}

/** อ่านทีละข่าวด้วยเสียงในเครื่อง จำข่าวที่ค้างไว้ในเครื่อง เปิดหน้าใหม่ก็ฟังต่อได้ */
const REPO = "https://github.com/I-RinkuNG/ai-news-digest";
const LISTEN_SCRIPT = `
document.querySelector("#days")?.addEventListener("change", (event) => location.assign(event.target.value));
const button = document.querySelector("#listen"), restart = document.querySelector("#restart"), status = document.querySelector("#listen-status");
const posts = [...document.querySelectorAll("article")];
if ("speechSynthesis" in window && posts.length) {
  const KEY = "listen-position:" + document.body.dataset.date, titleOf = (post) => post.querySelector("h2").textContent;
  const load = () => {
    try {
      return Math.max(0, posts.findIndex((post) => titleOf(post) === localStorage.getItem(KEY)));
    } catch {
      return 0;
    }
  };
  const save = () => {
    try {
      if (current > 0 && current < posts.length) localStorage.setItem(KEY, titleOf(posts[current]));
      else localStorage.removeItem(KEY);
    } catch {}
  };
  const ICONS = {
    listen: '<path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5z"/><path d="M15.5 9a4.2 4.2 0 0 1 0 6M18 6.5a7.8 7.8 0 0 1 0 11"/>',
    stop: '<rect x="6.5" y="6.5" width="11" height="11" rx="1.5" fill="currentColor"/>',
    report: '<path d="M6 20.5V4.5h11.5l-2.5 4 2.5 4H6"/>',
  };
  const setIcon = (element, icon, label) => {
    element.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true">' + ICONS[icon] + "</svg>";
    element.setAttribute("aria-label", label);
    element.title = label.split(":")[0];
  };
  const hereButtons = posts.map((post, i) => {
    const here = document.createElement("button");
    here.type = "button";
    here.className = "icon";
    here.addEventListener("click", () => {
      if (utterance && current === i) return stop();
      current = i;
      start();
    });
    const report = document.createElement("a");
    report.className = "icon";
    setIcon(report, "report", "แจ้งอ่านผิด: " + titleOf(post));
    report.target = "_blank";
    report.rel = "noopener";
    report.href = "${REPO}/issues/new?" + new URLSearchParams({ title: "อ่านผิด: " + titleOf(post), body: "คำที่ผิด (ไม่ใส่ก็ได้): " });
    post.querySelector(".topic").append(here, report);
    return here;
  });
  // เสียงแบบ Natural เช่นใน Edge ฟังเป็นธรรมชาติกว่าเสียงเดิมของ Windows
  const thaiVoice = () => {
    const thai = speechSynthesis.getVoices().filter(({ lang }) => /^th\\b/i.test(lang.replace("_", "-")));
    return thai.find(({ name }) => /natural/i.test(name)) ?? thai[0];
  };
  let current = load(), session = 0, utterance = null, lock = null;
  const show = (playing) => {
    button.textContent = playing ? "หยุดฟัง" : current ? "ฟังต่อ" : "ฟังข่าว";
    restart.hidden = playing || !current;
    posts.forEach((post, i) => {
      const reading = playing && i === current;
      post.classList.toggle("reading", reading);
      setIcon(hereButtons[i], reading ? "stop" : "listen", (reading ? "หยุดฟัง: " : "ฟังจากข่าวนี้: ") + titleOf(post));
    });
  };
  const stop = (message = "") => {
    session++;
    utterance = null;
    speechSynthesis.cancel();
    lock?.release().catch(() => {});
    lock = null;
    status.textContent = message;
    show(false);
  };
  const keepAwake = async (id) => {
    try {
      const next = await navigator.wakeLock?.request("screen");
      if (id === session) lock = next ?? null;
      else await next?.release();
    } catch {}
  };
  const read = (id) => {
    if (id !== session) return;
    save();
    if (current >= posts.length) {
      current = 0;
      return stop();
    }
    show(true);
    posts[current].scrollIntoView({ block: "center", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
    const parts = [...posts[current].querySelectorAll("h2, .summary")];
    const next = () => {
      if (id !== session) return;
      const part = parts.shift();
      if (!part) {
        current++;
        return read(id);
      }
      utterance = new SpeechSynthesisUtterance(part.dataset.speech ?? part.textContent);
      utterance.lang = part.lang || "th-TH";
      const voice = part.lang ? undefined : thaiVoice();
      if (voice) utterance.voice = voice;
      utterance.onend = next;
      utterance.onerror = () => id === session && stop("อ่านออกเสียงไม่ได้ ลองเช็กว่าเครื่องมีเสียงภาษาไทยหรือยัง");
      speechSynthesis.speak(utterance);
    };
    next();
  };
  const start = () => {
    speechSynthesis.cancel();
    status.textContent = "";
    const id = ++session;
    read(id);
    keepAwake(id);
  };
  button.addEventListener("click", () => (utterance ? stop() : start()));
  restart.addEventListener("click", () => {
    current = 0;
    start();
  });
  addEventListener("pagehide", () => stop());
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden && utterance && !speechSynthesis.speaking) stop();
  });
  // เบราว์เซอร์ไม่ให้เล่นเสียงเองจนกว่าจะแตะหน้าเว็บ ลิงก์ #listen จากวิดเจ็ตจึงให้แตะตรงไหนก็ได้
  const welcome = document.querySelector("#welcome");
  const greet = () => {
    if (location.hash !== "#listen" || utterance) return;
    history.replaceState(null, "", location.pathname + location.search);
    document.querySelector("#welcome-title").textContent = titleOf(posts[current]);
    if (!welcome.open) welcome.showModal();
    welcome.focus();
  };
  document.querySelector("#welcome-listen").addEventListener("click", () => {
    welcome.close();
    start();
  });
  document.querySelector("#welcome-read").addEventListener("click", () => welcome.close());
  addEventListener("hashchange", greet);
  speechSynthesis.getVoices(); // บางเบราว์เซอร์เริ่มโหลดรายชื่อเสียงเมื่อถูกเรียกครั้งแรก
  show(false);
  button.hidden = false;
  greet();
}
`;

/** dates เรียงจากใหม่ไปเก่า วันล่าสุดอยู่ที่หน้าแรก วันอื่นอยู่ใน days/ */
function renderDays(current: string, dates: readonly string[]): string {
  if (dates.length < 2) return "";
  const root = current === dates[0] ? "" : "../";
  const hrefOf = (date: string) => (date === dates[0] ? root || "./" : `${root}days/${date}.html`);
  const nameOf = (date: string) => format(new Date(`${date}T12:00:00+07:00`), { weekday: "short", day: "numeric", month: "short", year: "2-digit" });
  const index = dates.indexOf(current);
  const older = dates[index + 1], newer = dates[index - 1];
  return `<nav class="days" aria-label="ข่าวย้อนหลัง">
${older ? `<a href="${hrefOf(older)}">วันก่อนหน้า</a>\n` : ""}${newer ? `<a href="${hrefOf(newer)}">วันถัดไป</a>\n` : ""}<select id="days" aria-label="เลือกวัน" autocomplete="off">
${dates.map((date) => `<option value="${hrefOf(date)}"${date === current ? " selected" : ""}>${nameOf(date)}</option>`).join("\n")}
</select>
</nav>
`;
}

export function renderPage(digest: Digest, dates: readonly string[] = [digest.date]): string {
  const day = new Date(`${digest.date}T12:00:00+07:00`);
  const weekday = format(day, { weekday: "long" });
  const fullDate = format(day, { day: "numeric", month: "long", year: "numeric" });
  const color = DAY_COLORS[new Date(`${digest.date}T00:00:00Z`).getUTCDay()]!;

  // ข่าวเด่นของทุกหัวข้อขึ้นก่อน แล้วตามด้วยอันดับถัดไป
  const longest = Math.max(...TOPICS.map((topic) => digest.stories[topic.id].length));
  const posts = Array.from({ length: longest }, (_, rank) =>
    TOPICS.flatMap((topic) => {
      const story = digest.stories[topic.id][rank];
      return story ? [renderPost(story, topic.name)] : [];
    }),
  ).flat().join("\n");

  return `<!doctype html>
<html lang="th">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="theme-color" content="${color}">
<meta name="description" content="ข่าวสั้น AI เว็บ เกม และเทคโนโลยี ภาษาไทย ทุกเช้า">
<title>ข่าวเช้า${weekday}ที่ ${fullDate}</title>
<link rel="icon" href="data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1 1"><circle cx=".5" cy=".5" r=".5" fill="${color}"/></svg>`)}">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Noto+Sans+Thai:wght@400;600;700&display=swap">
<style>
:root { color-scheme: light dark; --day: ${color}; --page: light-dark(#ffffff, #18191c); --ink: light-dark(#1c1e21, #eceef1); --soft: light-dark(#626770, #a3a8b1); --line: light-dark(#e3e5e8, #303338); }
* { box-sizing: border-box; margin: 0; }
body { background: var(--page); color: var(--ink); font: 1.125rem/1.65 "Noto Sans Thai", system-ui, sans-serif; }
.day { background: var(--day); color: #1c1e21; }
.day div, main { max-width: 38rem; margin: auto; padding: 1rem 1.25rem; }
h1 { font-size: 2.25rem; font-weight: 700; line-height: 1.5; }
#listen, #restart { margin-top: .75rem; min-height: 3rem; padding: .5rem 1.5rem; border: 0; border-radius: 999px; background: #1c1e21; color: #ffffff; font: inherit; font-weight: 600; cursor: pointer; }
#restart { margin-left: .5rem; background: none; box-shadow: inset 0 0 0 2px #1c1e21; color: #1c1e21; }
#listen[hidden], #restart[hidden], #listen-status:empty { display: none; }
#listen-status { margin-top: .5rem; }
.days { display: flex; flex-wrap: wrap; align-items: center; gap: 0 1.25rem; margin-top: .5rem; }
.days a { display: inline-flex; align-items: center; min-height: 3rem; color: inherit; font-weight: 600; text-underline-offset: .2em; }
.days select { min-height: 3rem; padding: 0 .75rem; border: 2px solid #1c1e21; border-radius: .75rem; background: transparent; color: #1c1e21; font: inherit; }
.days option { background: #ffffff; }
.icon { display: inline-flex; align-items: center; justify-content: center; width: 2.75rem; height: 2.75rem; padding: 0; border: 0; border-radius: 50%; background: none; color: var(--ink); cursor: pointer; }
button.icon { margin-left: auto; }
a.icon { margin-right: -.625rem; color: var(--soft); }
.icon:hover, .reading button.icon { background: var(--line); }
.icon svg { width: 1.5rem; height: 1.5rem; fill: none; stroke: currentColor; stroke-width: 2; stroke-linecap: round; stroke-linejoin: round; }
#welcome { outline: 0; width: 100%; max-width: none; height: 100dvh; max-height: none; padding: 0; border: 0; background: var(--day); color: #1c1e21; }
#welcome[open] { display: flex; flex-direction: column; }
#welcome button { border: 0; background: none; color: inherit; font: inherit; cursor: pointer; }
#welcome-listen { flex: 1; display: flex; flex-direction: column; justify-content: center; align-items: center; gap: .75rem; padding: 1.5rem; }
#welcome button:focus-visible { outline-offset: -.5rem; }
#welcome strong { font-size: 2.25rem; line-height: 1.5; }
#welcome-title { max-width: 24rem; }
#welcome-read { min-height: 4rem; padding-bottom: 1rem; text-decoration: underline; text-underline-offset: .2em; }
main { padding-block: 0 3rem; }
.notice { padding-top: 1.5rem; }
article { padding: .75rem 0 1.375rem; }
article + article { border-top: 1px solid var(--line); }
h2 { font-size: 1.3125rem; font-weight: 700; line-height: 1.5; margin-bottom: .25rem; }
.topic, .source { color: var(--soft); font-size: .9375rem; }
.topic { display: flex; align-items: center; min-height: 2.75rem; }
.topic::before { content: ""; display: inline-block; width: .625rem; height: .625rem; margin-right: .5rem; border-radius: 50%; background: var(--day); }
.source { margin-top: .5rem; }
.source a { color: inherit; text-underline-offset: .2em; }
.source a:hover { color: var(--ink); }
.reading { box-shadow: -.75rem 0 0 var(--page), -1rem 0 0 var(--day); }
:is(a, button, select):focus-visible { outline: 3px solid currentColor; outline-offset: 3px; }
</style>
</head>
<body data-date="${digest.date}">
<header class="day"><div>
<h1>${weekday}</h1>
<p>${fullDate}</p>
<button id="listen" type="button" hidden>ฟังข่าว</button>
<button id="restart" type="button" hidden>เริ่มใหม่</button>
<p id="listen-status" role="status"></p>
${renderDays(digest.date, dates)}</div></header>
<main>
${digest.summarized ? "" : '<p class="notice">วันนี้ยังไม่มีสรุปภาษาไทย ด้านล่างเป็นพาดหัวล่าสุดจากต้นฉบับ</p>\n'}${posts}
</main>
<dialog id="welcome" tabindex="-1" aria-label="ฟังข่าว">
<button id="welcome-listen" type="button"><strong>แตะเพื่อฟัง</strong><span id="welcome-title"></span></button>
<button id="welcome-read" type="button">อ่านเอง</button>
</dialog>
<script>${LISTEN_SCRIPT}</script>
</body>
</html>
`;
}
