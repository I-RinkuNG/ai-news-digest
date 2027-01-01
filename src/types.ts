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
  /** null เมื่อยังไม่ได้สรุปด้วย AI */
  summary: string | null;
  /** คำอ่านไทยของคำอังกฤษในข่าวนี้ ข่าวเก่าไม่มี */
  readings?: Record<string, string>;
  publishedAt: string;
  sources: { name: string; url: string }[];
}

export interface Digest {
  /** วันที่ตามเวลาไทย YYYY-MM-DD */
  date: string;
  summarized: boolean;
  stories: Record<TopicId, Story[]>;
}
