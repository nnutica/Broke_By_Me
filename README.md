# Broke By Me

**Zero Balance Wallet Cry ทนอีกนิด เงินจะออกแล้ว**

เว็บแอพวางแผนเงินเดือน รายรับรายจ่าย และภาษี

## เปิดในเครื่อง

ต้องมี Node.js 22.12 ขึ้นไป

1. `npm install`
2. คัดลอก `.env.example` เป็น `.env` แล้วใส่ค่าตาม `docs/SETUP.md`
3. `npm run migrate` สร้างตารางใน Neon
4. `npm run dev`
5. เปิดอีกหน้าต่าง รัน `npm run invite -- อีเมลของพี่` แล้วเปิดลิงก์ที่ได้เพื่อตั้งรหัสผ่าน

## คำสั่ง

| คำสั่ง | ทำอะไร |
|---|---|
| `npm run check` | ตรวจ type, lint และ test สูตร |
| `npm run test:db` | test ชั้นข้อมูล ใช้ branch `dev` เท่านั้น |
| `npm run test:e2e` | คลิกทดสอบทั้งแอพ ใช้ branch `dev` เท่านั้น ครั้งแรกรัน `npx playwright install chromium` ก่อน |
| `npm run invite -- friend@example.com` | ออกลิงก์ตั้งรหัสผ่าน ใช้ครั้งเดียว ใช้กับคนลืมรหัสได้ด้วย ไม่ใส่อีเมล = ดูรายชื่อ |
| `npm run backup` | สำรองข้อมูลลง `backups/` |
| `npm run restore -- backups/ไฟล์.json` | กู้คืนลงฐานข้อมูลเปล่า |

## เอกสาร

| ไฟล์ | คืออะไร |
|---|---|
| `docs/SETUP.md` | สิ่งที่พี่นัทต้องทำเอง |
| `docs/SCOPE.md` | ขอบเขตและ requirement |
| `docs/progress/` | สถานะงานและผล test |
| `prisma/schema.prisma` | โครงฐานข้อมูล |
| `design/prototype/index.html` | ต้นแบบหน้าจอ |
