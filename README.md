# ข่าวเช้า

สรุปข่าว AI เว็บ เกม และเทคโนโลยีเป็นภาษาไทย หัวข้อละ 3 ข่าว อัปเดตทุกเช้า

เว็บ: https://i-rinkung.github.io/ai-news-digest/

## ทำงานอย่างไร

GitHub Actions รันทุกวันราว 05:43 เวลาไทย: ดึง RSS 4 แหล่ง → อ่านเนื้อข่าว → Claude คัดและสรุป → บันทึก `data/latest.json` → deploy ขึ้น GitHub Pages

ถ้าไม่มี `ANTHROPIC_API_KEY` หน้าเว็บจะแสดงพาดหัวต้นฉบับแทน

## คำสั่ง

ต้องใช้ Node 22.18 ขึ้นไป

```sh
npm ci
npm run digest     # ดึงและสรุปข่าว (เสียค่า API ถ้ามี key ใน .env)
npm run render     # สร้าง dist/index.html
npm test
npm run typecheck
```

หัวข้อ แหล่งข่าว จำนวนข่าว และโมเดล แก้ได้ที่ `src/config.ts`
