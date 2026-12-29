export const MODEL = "claude-opus-5-6";
export const STORIES_PER_TOPIC = 3;
/** จำนวนข่าวล่าสุดต่อหัวข้อที่ส่งให้ AI คัด */
export const CANDIDATES_PER_TOPIC = 12;
export const MAX_AGE_HOURS = 48;
/** ตัดเนื้อหาจาก feed ต่อข่าว เพื่อคุมค่าใช้จ่าย */
export const MAX_EXCERPT_CHARS = 1200;

export const TOPICS = [
  { id: "ai", name: "AI", source: "TechCrunch", feed: "https://techcrunch.com/category/artificial-intelligence/feed/" },
  { id: "dev", name: "เว็บและ dev tools", source: "InfoQ", feed: "https://feed.infoq.com/" },
  { id: "games", name: "เกม", source: "Eurogamer", feed: "https://www.eurogamer.net/feed" },
  { id: "tech", name: "เทคโนโลยี", source: "Ars Technica", feed: "https://feeds.arstechnica.com/arstechnica/index" },
] as const;

export type TopicId = (typeof TOPICS)[number]["id"];
