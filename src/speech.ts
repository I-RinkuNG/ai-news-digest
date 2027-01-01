import saved from "../data/pronunciations.json" with { type: "json" };

/** คลังคำอ่าน แก้หรือเพิ่มคำได้ที่ data/pronunciations.json */
export const WORDS: Readonly<Record<string, string>> = saved;

const LETTERS: Record<string, string> = {
  A: "เอ", B: "บี", C: "ซี", D: "ดี", E: "อี", F: "เอฟ", G: "จี", H: "เอช", I: "ไอ", J: "เจ", K: "เค", L: "แอล", M: "เอ็ม",
  N: "เอ็น", O: "โอ", P: "พี", Q: "คิว", R: "อาร์", S: "เอส", T: "ที", U: "ยู", V: "วี", W: "ดับเบิลยู", X: "เอ็กซ์", Y: "วาย", Z: "แซด",
};

const MONTHS: Record<string, string> = {
  "ม.ค.": "มกราคม", "ก.พ.": "กุมภาพันธ์", "มี.ค.": "มีนาคม", "เม.ย.": "เมษายน", "พ.ค.": "พฤษภาคม", "มิ.ย.": "มิถุนายน",
  "ก.ค.": "กรกฎาคม", "ส.ค.": "สิงหาคม", "ก.ย.": "กันยายน", "ต.ค.": "ตุลาคม", "พ.ย.": "พฤศจิกายน", "ธ.ค.": "ธันวาคม",
};

const anyOf = (words: Readonly<Record<string, string>>) =>
  Object.keys(words).sort((a, b) => b.length - a.length).map((word) => word.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|");
// คำที่ลงท้ายด้วยเลข เช่น v3 ต้องไม่ไปตรงกับ v3.5 หรือ v30
const patternOf = (words: Readonly<Record<string, string>>) => new RegExp(`(?<![A-Za-z])(?:${anyOf(words)})(?![A-Za-z])(?!(?<=\\d)\\.?\\d)`, "gi");
const MONTH_PATTERN = new RegExp(`(?<![ก-๙])(?:${anyOf(MONTHS)})`, "g");

export const isReading = (text: string) => /^[ก-๙]+(?: [ก-๙]+)*$/.test(text) && text.length <= 80;

/**
 * แปลงข้อความเป็นคำอ่านสำหรับเสียงไทย ตัวย่ออังกฤษที่ไม่รู้จักจะอ่านทีละตัวอักษร
 * readings คือคำอ่านที่มากับข่าว คลังคำอ่านมาก่อนเพราะมีคำที่ผู้ใช้แก้เอง
 */
export function toSpeech(text: string, words = WORDS, readings: Readonly<Record<string, string>> = {}): string {
  const anyCase = new Map([...Object.entries(readings), ...Object.entries(words)].map(([word, reading]) => [word.toLowerCase(), reading]));
  const all = { ...readings, ...words };
  return text
    .replace(MONTH_PATTERN, (month) => MONTHS[month]!)
    .replace(patternOf(all), (word) => words[word] ?? anyCase.get(word.toLowerCase())!)
    .replace(/(?<![A-Za-z])([A-Z]{2,5})(?![A-Za-z])-?(?=(\d?))/g, (match, letters: string, digit: string) =>
      [...letters].map((letter) => LETTERS[letter]).join("") + (digit ? " " : match.slice(letters.length)))
    .replace(/(\d)\s*%/g, "$1 เปอร์เซ็นต์")
    .replace(/\s+/g, " ")
    .trim();
}
