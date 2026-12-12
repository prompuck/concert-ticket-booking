# Concert Ticket Booking

เว็บแอปจองตั๋วคอนเสิร์ต ผู้ใช้เลือกงาน → เลือกประเภทบัตร → เลือกที่นั่งจากผังที่นั่ง → กรอกข้อมูล → ได้รหัสการจอง
ข้อมูลการจองถูกบันทึกลง PostgreSQL และรองรับการแสดงผลบนมือถือ

```
Next.js (browser)  ──REST/JSON──▶  Next.js Route Handlers  ──pg──▶  PostgreSQL
                     same origin         localhost:3000              localhost:5434
```

หน้าเว็บกับ API อยู่ในแอป Next ตัวเดียวกัน รันโปรเซสเดียว พอร์ตเดียว

| ส่วน | เทคโนโลยี |
| --- | --- |
| Frontend | Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS v4 |
| Backend | Next.js Route Handlers (Node runtime), Drizzle ORM, node-postgres, Zod |
| Database | PostgreSQL 16 (Docker) |

---

## เอกสาร

| ไฟล์ | เนื้อหา |
| --- | --- |
| [`frontend/README.md`](frontend/README.md) | วิธี Run, รายการ API, โครงสร้างโค้ด และคำอธิบายการทำงาน |
| [`SUMMARY.md`](SUMMARY.md) | สรุปการทำงานของระบบทั้งหมด การออกแบบฐานข้อมูล และเหตุผลเบื้องหลังการตัดสินใจ |

---

## เริ่มใช้งานเร็ว ๆ

ต้องมี Docker และ Node.js 20.11+ ติดตั้งไว้ก่อน

```bash
# ฐานข้อมูล (ทำครั้งเดียว ค้างไว้เบื้องหลัง)
docker compose up -d

# แอป (หน้าเว็บ + API อยู่ในตัวเดียวกัน)
cd frontend && npm install && npm run dev
```

เปิด http://localhost:3000 — migration กับ seed รันให้เองตอนแอปขึ้น

---

## User Flow

| สเต็ป | หน้าจอ | สิ่งที่เกิดขึ้น |
| --- | --- | --- |
| 1 | รายการคอนเสิร์ต | `GET /api/events` แสดงชื่องาน วันแสดง ราคาเริ่มต้น และที่นั่งคงเหลือ |
| 2 | เลือกประเภทบัตร | `GET /api/events/:id` ได้โซนทั้งหมดพร้อมราคาและที่นั่งว่าง โซนที่เต็มจะกดไม่ได้ |
| 3 | เลือกที่นั่ง | `GET /api/zones/:id/seats` วาดผังที่นั่ง เลือกได้สูงสุด 8 ที่นั่ง ที่นั่งที่จองแล้วกดไม่ได้ |
| 4 | กรอกข้อมูลผู้จอง | ตรวจความถูกต้องฝั่ง client แล้ว `POST /api/bookings` |
| 5 | จองสำเร็จ | เด้งไป `/bookings/:code` แสดงรหัสการจอง ที่นั่ง และยอดรวม |
