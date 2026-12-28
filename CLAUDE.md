# Broke By Me

เว็บแอพวางแผนเงินเดือน ตอบคำถามเดียวให้ได้ก่อน: **เดือนนี้ใช้ได้อีกเท่าไหร่**

## อ่านก่อนเริ่มทุกครั้ง
1. `docs/progress/task.md` ว่าถึง task ไหน
2. แผนของ task นั้นใน `docs/plans/`
3. `docs/SCOPE.md` เฉพาะข้อที่แผนอ้างถึง
4. งานหน้าจอ: เปิด `design/prototype/index.html` ในเบราว์เซอร์ หน้าตาให้ยึดไฟล์นี้

## วิธีทำงาน
- ทำทีละ task ตามลำดับ เขียน test ก่อนโค้ด
- จบ task: ติ๊ก `docs/progress/task.md`, ต่อท้าย `docs/progress/Report.md` และ `docs/progress/changelog.md` ห้ามแก้ของเก่า
- **หยุดถามพี่นัทเมื่อ:** แผนขัดกับ scope · ต้องเปลี่ยน schema หรือสูตร · ต้องเพิ่ม library ที่ไม่อยู่ในแผน · แก้ปัญหาเดิม 2 ครั้งแล้วไม่ผ่าน
- ห้ามตัดหรือเปลี่ยน requirement เอง

## กฎที่พังแล้วเงินเพี้ยน
- เงินเป็นสตางค์จำนวนเต็ม ห้ามคำนวณด้วยทศนิยมของบาท
- ยอดบัญชีคำนวณจากรายการเสมอ ห้ามเก็บยอดแยก
- โอนและจ่ายบัตรไม่ใช่รายจ่าย
- วันที่คิดตาม `Asia/Bangkok`

## กฎความปลอดภัย
- `userId` มาจาก session เท่านั้น ของคนอื่นตอบ 404
- ห้ามอ่านหรือพิมพ์ค่าใน `.env` ถ้าขาดค่าไหน บอกชื่อตัวแปรแล้วชี้ไปที่ `docs/SETUP.md`
- ห้ามใช้ข้อมูลการเงินจริงใน test, seed หรือ commit

## เวอร์ชันที่ห้ามอัปเอง
`prisma`, `@prisma/client`, `@prisma/adapter-neon`, `@prisma/adapter-pg` ล็อกที่ **7.10.1** (Better Auth ยังไม่รองรับ Prisma 8)

## โค้ดอยู่ตรงไหน
- `src/domain/` สูตรเงินและภาษี ไม่แตะ DB
- `src/server/` ชั้นข้อมูล ทุกฟังก์ชันรับ `userId`
- `src/app/actions.ts` server action ทั้งหมด ตรวจ session กับ input ที่นี่
- `src/components/ui/` shadcn/ui ที่แต่งเป็นกระจก · `src/components/` หน้าจอ ใช้ Tailwind 4 · สีกับกระจกอยู่ที่ `src/app/globals.css`
- `src/server/storage.ts` Object Storage ของ Neon ใช้เก็บรูปโปรไฟล์เท่านั้น
- ใช้ Bun ห้ามสร้าง `package-lock.json`
- ก่อนเขียนโค้ด Next.js อ่าน `AGENTS.md`
