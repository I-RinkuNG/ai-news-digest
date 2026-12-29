export const MODEL = "claude-opus-5-6";
export const STORIES_PER_TOPIC = 3;
/** จำนวนข่าวล่าสุดต่อหัวข้อที่ส่งให้ AI คัด */
export const CANDIDATES_PER_TOPIC = 8;
export const MAX_AGE_HOURS = 48;
/** ตัดเนื้อหาต่อข่าว เพื่อคุมค่าใช้จ่าย */
export const MAX_CONTENT_CHARS = 4000;

/**
 * fullPage: feed ให้มาแค่คำโปรย จึงเปิดหน้าข่าวเพื่ออ่านเนื้อหาด้วย
 * ใช้เฉพาะเว็บที่ robots.txt ไม่ห้าม AI (TechCrunch, The Verge และ Eurogamer ห้าม)
 */
export const TOPICS = [
  { id: "ai", name: "AI", source: "The Decoder", feed: "https://the-decoder.com/feed/", fullPage: true },
  { id: "dev", name: "เว็บและ dev tools", source: "InfoQ", feed: "https://feed.infoq.com/", fullPage: true },
  { id: "games", name: "เกม", source: "PC Gamer", feed: "https://www.pcgamer.com/rss/", fullPage: false },
  { id: "tech", name: "เทคโนโลยี", source: "Ars Technica", feed: "https://feeds.arstechnica.com/arstechnica/index", fullPage: false },
] as const;

export type TopicId = (typeof TOPICS)[number]["id"];
