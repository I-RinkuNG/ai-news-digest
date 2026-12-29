export const MODEL = "claude-opus-5-6";
export const STORIES_PER_TOPIC = 3;
export const ARTICLES_PER_SOURCE = 10;
export const MAX_AGE_HOURS = 48;
/** ความยาวที่ใช้ตอนคัดข่าว และตอนอ่านเพื่อเขียนสรุป */
export const TEASER_CHARS = 300;
export const CONTENT_CHARS = 4000;
/** จำนวนสื่อสูงสุดที่อ่านเทียบกันต่อหนึ่งเรื่อง */
export const MAX_SOURCES_PER_STORY = 4;

export const TOPICS = [
  { id: "ai", name: "AI" },
  { id: "dev", name: "เว็บและ dev tools" },
  { id: "games", name: "เกม" },
  { id: "tech", name: "เทคโนโลยี" },
] as const;

export type TopicId = (typeof TOPICS)[number]["id"];

export interface Source {
  id: string;
  name: string;
  /** สื่อเจ้าของเดียวกันนับเป็นแหล่งเดียวตอนวัดว่ามีกี่สื่อรายงาน */
  owner: string;
  topic: TopicId;
  feed: string;
  /** feed ให้มาแค่คำโปรย จึงต้องเปิดหน้าข่าวเพื่ออ่านเนื้อหา */
  fullPage: boolean;
}

/**
 * ใช้เฉพาะสื่อที่ robots.txt ไม่ห้าม AI ตรวจเมื่อ 2026-12-30
 * ที่ห้าม: BBC, The Guardian, The Register, TechCrunch, The Verge, Eurogamer, MIT Technology Review
 * VGC และ Gematsu ปฏิเสธโปรแกรมและให้คำโปรยสั้นเกินไป จึงไม่ใช้
 * Ars Technica ไม่ให้โปรแกรมเปิดหน้าเว็บ จึงใช้แค่เนื้อหาใน RSS
 * THE STANDARD และ GamingDose: เงื่อนไขการใช้งานกำหนดให้ขออนุญาตเป็นลายลักษณ์อักษรก่อนนำเนื้อหาไปใช้ จึงไม่ใช้จนกว่าจะได้รับอนุญาต
 */
export const SOURCES: readonly Source[] = [
  { id: "decoder", name: "The Decoder", owner: "The Decoder", topic: "ai", feed: "https://the-decoder.com/feed/", fullPage: true },
  { id: "silicon", name: "SiliconANGLE", owner: "SiliconANGLE", topic: "ai", feed: "https://siliconangle.com/feed/", fullPage: true },
  { id: "infoq", name: "InfoQ", owner: "C4Media", topic: "dev", feed: "https://feed.infoq.com/", fullPage: true },
  { id: "github", name: "GitHub Blog", owner: "GitHub", topic: "dev", feed: "https://github.blog/feed/", fullPage: false },
  { id: "pcgamer", name: "PC Gamer", owner: "Future", topic: "games", feed: "https://www.pcgamer.com/rss/", fullPage: false },
  { id: "gol", name: "GamingOnLinux", owner: "GamingOnLinux", topic: "games", feed: "https://www.gamingonlinux.com/article_rss.php", fullPage: true },
  { id: "ars", name: "Ars Technica", owner: "Condé Nast", topic: "tech", feed: "https://feeds.arstechnica.com/arstechnica/index", fullPage: false },
  { id: "engadget", name: "Engadget", owner: "Engadget", topic: "tech", feed: "https://www.engadget.com/rss.xml", fullPage: true },
  { id: "toms", name: "Tom's Hardware", owner: "Future", topic: "tech", feed: "https://www.tomshardware.com/feeds/all", fullPage: false },
  { id: "blognone", name: "Blognone", owner: "Blognone", topic: "tech", feed: "https://www.blognone.com/atom.xml", fullPage: false },
  { id: "techsauce", name: "Techsauce", owner: "Techsauce", topic: "tech", feed: "https://techsauce.co/feed", fullPage: false },
  { id: "droidsans", name: "Droidsans", owner: "Droidsans", topic: "tech", feed: "https://droidsans.com/feed/", fullPage: false },
];
