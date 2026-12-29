import type { Source, TopicId } from "./config.ts";

export interface Article {
  id: string;
  source: Source;
  title: string;
  content: string;
  url: string;
  publishedAt: string;
}

export interface Story {
  title: string;
  /** สามช่องนี้เป็น null เมื่อยังไม่ได้สรุปด้วย AI */
  summary: string | null;
  /** ข้อมูลมาจากใคร เช่น แถลงการณ์บริษัท หรือแหล่งข่าวไม่เปิดเผยชื่อ */
  basis: string | null;
  /** จุดที่สื่อขัดกันหรือยังไม่มีการยืนยัน */
  caveat: string | null;
  publishedAt: string;
  sources: { name: string; url: string }[];
}

export interface Digest {
  /** วันที่ตามเวลาไทย YYYY-MM-DD */
  date: string;
  summarized: boolean;
  stories: Record<TopicId, Story[]>;
}
