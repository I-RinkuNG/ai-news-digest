import type { TopicId } from "./config.ts";

export interface Article {
  id: string;
  title: string;
  excerpt: string;
  url: string;
  publishedAt: string;
}

export type Candidates = Record<TopicId, Article[]>;

export interface Story {
  title: string;
  /** null เมื่อยังไม่ได้สรุปด้วย AI */
  summary: string | null;
  url: string;
  publishedAt: string;
}

export interface Digest {
  /** วันที่ตามเวลาไทย YYYY-MM-DD */
  date: string;
  summarized: boolean;
  stories: Record<TopicId, Story[]>;
}
