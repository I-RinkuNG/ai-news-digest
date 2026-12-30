/** คำที่เสียงไทยในเครื่องมักอ่านผิด เพิ่มคำใหม่ได้ที่นี่ */
const WORDS: Record<string, string> = {
  Anthropic: "แอนโทรปิก", Claude: "คล็อด", OpenAI: "โอเพนเอไอ", ChatGPT: "แชตจีพีที", Codex: "โคเด็กซ์", Gemini: "เจมิไน", Copilot: "โคไพลอต", DeepSeek: "ดีปซีก",
  Google: "กูเกิล", Apple: "แอปเปิล", Microsoft: "ไมโครซอฟท์", Amazon: "แอมะซอน", Meta: "เมตา", Nvidia: "เอ็นวิเดีย", Intel: "อินเทล", Samsung: "ซัมซุง", Sony: "โซนี่", Nintendo: "นินเทนโด", Xiaomi: "เสียวหมี่", Huawei: "หัวเว่ย",
  iPhone: "ไอโฟน", iPad: "ไอแพด", iOS: "ไอโอเอส", macOS: "แมคโอเอส", Mac: "แมค", Xcode: "เอ็กซ์โค้ด", Android: "แอนดรอยด์", Galaxy: "กาแล็กซี", Pixel: "พิกเซล", Windows: "วินโดวส์", Linux: "ลินุกซ์",
  PlayStation: "เพลย์สเตชัน", Xbox: "เอ็กซ์บ็อกซ์", Steam: "สตีม", Switch: "สวิตช์",
  Chrome: "โครม", YouTube: "ยูทูบ", Facebook: "เฟซบุ๊ก", TikTok: "ติ๊กต็อก", GitHub: "กิตฮับ", JavaScript: "จาวาสคริปต์", TypeScript: "ไทป์สคริปต์", Python: "ไพทอน", Playwright: "เพลย์ไรต์", Puppeteer: "พัพเพตเทียร์", "Red Hat": "เรดแฮต",
  "ม็อด": "ม้อด", Brotato: "โบรเทโท", Megaspeed: "เมกะสปีด", Maybank: "เมย์แบงก์",
  dll: "ดีแอลแอล", npm: "เอ็นพีเอ็ม", NASA: "นาซา", RAM: "แรม", ROM: "รอม", GB: "กิกะไบต์", TB: "เทระไบต์", MB: "เมกะไบต์",
};

const LETTERS: Record<string, string> = {
  A: "เอ", B: "บี", C: "ซี", D: "ดี", E: "อี", F: "เอฟ", G: "จี", H: "เอช", I: "ไอ", J: "เจ", K: "เค", L: "แอล", M: "เอ็ม",
  N: "เอ็น", O: "โอ", P: "พี", Q: "คิว", R: "อาร์", S: "เอส", T: "ที", U: "ยู", V: "วี", W: "ดับเบิลยู", X: "เอ็กซ์", Y: "วาย", Z: "แซด",
};

const MONTHS: Record<string, string> = {
  "ม.ค.": "มกราคม", "ก.พ.": "กุมภาพันธ์", "มี.ค.": "มีนาคม", "เม.ย.": "เมษายน", "พ.ค.": "พฤษภาคม", "มิ.ย.": "มิถุนายน",
  "ก.ค.": "กรกฎาคม", "ส.ค.": "สิงหาคม", "ก.ย.": "กันยายน", "ต.ค.": "ตุลาคม", "พ.ย.": "พฤศจิกายน", "ธ.ค.": "ธันวาคม",
};

const anyOf = (words: Record<string, string>) =>
  Object.keys(words).sort((a, b) => b.length - a.length).map((word) => word.replaceAll(".", "\\.")).join("|");
const WORD_PATTERN = new RegExp(`(?<![A-Za-z])(?:${anyOf(WORDS)})(?![A-Za-z])`, "g");
const MONTH_PATTERN = new RegExp(`(?<![ก-๙])(?:${anyOf(MONTHS)})`, "g");

/** แปลงข้อความเป็นคำอ่านสำหรับเสียงไทย ตัวย่ออังกฤษที่ไม่รู้จักจะอ่านทีละตัวอักษร */
export function toSpeech(text: string): string {
  return text
    .replace(MONTH_PATTERN, (month) => MONTHS[month]!)
    .replace(WORD_PATTERN, (word) => WORDS[word]!)
    .replace(/(?<![A-Za-z])([A-Z]{2,5})(?![A-Za-z])-?(?=(\d?))/g, (match, letters: string, digit: string) =>
      [...letters].map((letter) => LETTERS[letter]).join("") + (digit ? " " : match.slice(letters.length)))
    .replace(/(\d)\s*%/g, "$1 เปอร์เซ็นต์")
    .replace(/\s+/g, " ")
    .trim();
}
