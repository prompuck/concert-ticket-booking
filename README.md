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

| หัวข้อ | เนื้อหา |
| --- | --- |
| [1. วิธี Run](#1-วิธี-run) | เตรียมฐานข้อมูล รัน Backend/Frontend ค่า config และวิธีเปิดดูข้อมูลในฐานข้อมูล |
| [2. User Flow](#2-user-flow) | ผู้ใช้เห็นอะไรและระบบยิง API อะไรในแต่ละสเต็ป |
| [3. API](#3-api) | รายการ endpoint กติกาการตรวจข้อมูล และรหัส error |
| [4. คำอธิบายการทำงาน](#4-คำอธิบายการทำงาน) | โครงสร้างไฟล์ และการทำงานของทั้งฝั่ง Backend (4.2–4.6) และ Frontend (4.7–4.11) |
| [5. Test](#5-test) | Integration test ที่ครอบการกันจองที่นั่งซ้ำ |
| [`SUMMARY.md`](SUMMARY.md) | การออกแบบฐานข้อมูล เหตุผลเบื้องหลังการตัดสินใจ และสิ่งที่ยังไม่ได้ทำ |

---

# 1. วิธี Run

ต้องมี Docker และ Node.js 20.11+ ติดตั้งไว้ก่อน

## 1.1 เตรียมฐานข้อมูล

จาก root ของโปรเจกต์

```bash
docker compose up -d
```

เปิด PostgreSQL ที่ `localhost:5434` (ใช้ 5434 เพื่อไม่ชนกับ PostgreSQL ที่อาจติดตั้งอยู่ในเครื่องแล้ว)
ข้อมูลเก็บใน Docker volume จึงไม่หายเมื่อปิด container

## 1.2 รัน Backend และ Frontend

ทั้งสองส่วนอยู่ในแอป Next ตัวเดียวกัน จึงขึ้นพร้อมกันด้วยคำสั่งเดียว

```bash
npm install
npm run dev
```

เปิด http://localhost:3000 — migration กับ seed รันให้เองตอนแอปขึ้น

| ส่วน | โค้ดอยู่ที่ | คำสั่งรัน | ตรวจว่าขึ้นแล้ว | คำอธิบายการทำงาน |
| --- | --- | --- | --- | --- |
| **Backend** (REST API + ฐานข้อมูล) | `src/app/api/` (ชั้น HTTP) + `src/server/` (ตรรกะ + Drizzle) | `npm run dev` | `curl localhost:3000/api/events` ได้ JSON | [หัวข้อ 4.2–4.6](#42-ลำดับตอนเริ่มระบบ) |
| **Frontend** (หน้าเว็บ) | `src/app/` (หน้า) + `src/components/` + `src/lib/` | คำสั่งเดียวกัน | เปิด http://localhost:3000 | [หัวข้อ 4.7–4.11](#47-การคุยกับ-api-จากฝั่ง-browser) |

ตรวจสถานะรวมด้วย

```bash
curl localhost:3000/health
# {"status":"ok"}
```

### ทำไมไม่แยกเป็นสองโปรเจกต์

หน้าเว็บกับ API อยู่ใต้ origin เดียวกัน จึงไม่ต้องตั้ง CORS ไม่ต้องตั้ง base URL และรันด้วยคำสั่งเดียว
แต่ทั้งสองฝั่งยังคุยกันผ่าน REST/JSON เหมือนเดิม ไม่ได้เรียกฟังก์ชันข้ามกันตรง ๆ

การแยกชั้นยังอยู่ครบ — ไฟล์ใน `server/` ไม่ import อะไรจาก `next/server` เลย (ยกเว้น `httpx/` ที่เป็นชั้นแปลง HTTP)
ถ้าวันหนึ่งต้องแยกเป็นคนละ service จริง ก็ย้ายโฟลเดอร์ `server/` ออกไปแล้วเปลี่ยนแค่ชั้น HTTP ที่ครอบมัน
สัญญาของ API ไม่ได้ผูกกับ React อยู่แล้ว ถ้ามีแอปมือถือเพิ่มก็ใช้ API ชุดเดิมได้เลย

### คำสั่งทั้งหมด

ทุกคำสั่งรันจาก root ของโปรเจกต์

| คำสั่ง | ใช้ทำอะไร |
| --- | --- |
| `npm run dev` | รันแบบ dev — แก้ไฟล์แล้วรีโหลดให้เอง |
| `npm run build` | build สำหรับ production |
| `npm run start` | รันไฟล์ที่ build แล้ว |
| `npm run typecheck` | ตรวจ type ทั้งโปรเจกต์โดยไม่สร้างไฟล์ |
| `npm run lint` | ตรวจ ESLint |
| `npm test` | รัน integration test (ดูหัวข้อ 5) |

## 1.3 ค่า Config

ไฟล์ `.env` ติดมากับ repo แล้ว (เป็นค่าสำหรับรันบนเครื่อง ไม่มีความลับจริง) clone มาแล้วรันได้เลย
Next อ่าน `.env` ให้เองตั้งแต่ก่อน boot และ environment variable ของเครื่องทับค่าใน `.env` เสมอ

| ตัวแปร | ค่าเริ่มต้น | ใช้ทำอะไร |
| --- | --- | --- |
| `DATABASE_URL` | `postgres://ticket:ticket@localhost:5434/ticket_booking?sslmode=disable` | ที่อยู่ฐานข้อมูล |
| `NEXT_PUBLIC_API_URL` | ว่าง | ตั้งเฉพาะตอนต้องให้ browser ยิง API ไป origin อื่น ปกติปล่อยว่างแล้วยิง path ตรง ๆ |

ไม่มี `PORT` กับ `CORS_ORIGIN` — API อยู่ origin เดียวกับหน้าเว็บ จึงไม่มี cross-origin ให้ต้องอนุญาต
และพอร์ตเป็นของ Next (`npm run dev -- -p 4000` ถ้าอยากเปลี่ยน)

## 1.4 เปิดดูข้อมูลในฐานข้อมูล

เข้า psql ของ container ที่รันอยู่

```bash
docker exec -it ticket_postgres psql -U ticket -d ticket_booking
```

คำสั่งที่ใช้บ่อย

```sql
\dt                      -- ดูตารางทั้งหมด
\d bookings              -- ดูโครงสร้างตาราง bookings
SELECT * FROM bookings ORDER BY created_at DESC;
```

ดูรายการจองพร้อมที่นั่งในคำสั่งเดียว

```sql
SELECT b.booking_code,
       b.customer_name,
       b.customer_phone,
       z.name AS zone,
       string_agg(s.row_label || s.seat_number, ', ' ORDER BY s.row_label, s.seat_number) AS seats,
       b.total_amount,
       b.created_at
FROM bookings b
         JOIN booking_seats bs ON bs.booking_id = b.id
         JOIN seats s ON s.id = bs.seat_id
         JOIN zones z ON z.id = s.zone_id
GROUP BY b.id, z.name
ORDER BY b.created_at DESC;
```

สั่งจากนอก container แบบไม่ต้องเข้า psql ก็ได้ (เหมาะกับตอนเดโม)

```bash
docker exec ticket_postgres psql -U ticket -d ticket_booking \
  -c "SELECT booking_code, customer_name, total_amount, created_at FROM bookings ORDER BY created_at DESC;"
```

ถ้าอยากเริ่มข้อมูลใหม่หมด ลบ volume แล้วรันแอปใหม่ migration กับ seed จะทำงานเองอัตโนมัติ

```bash
docker compose down -v && docker compose up -d
```

---

# 2. User Flow

| สเต็ป | หน้าจอ | สิ่งที่เกิดขึ้น |
| --- | --- | --- |
| 1 | รายการคอนเสิร์ต | `GET /api/events` แสดงชื่องาน วันแสดง ราคาเริ่มต้น และที่นั่งคงเหลือ |
| 2 | เลือกประเภทบัตร | `GET /api/events/:id` ได้โซนทั้งหมดพร้อมราคาและที่นั่งว่าง โซนที่เต็มจะกดไม่ได้ |
| 3 | เลือกที่นั่ง | `GET /api/zones/:id/seats` วาดผังที่นั่ง เลือกได้สูงสุด 8 ที่นั่ง ที่นั่งที่จองแล้วกดไม่ได้ |
| 4 | กรอกข้อมูลผู้จอง | ตรวจความถูกต้องฝั่ง client แล้ว `POST /api/bookings` |
| 5 | จองสำเร็จ | เด้งไป `/bookings/:code` แสดงรหัสการจอง ที่นั่ง และยอดรวม |

ที่นั่งถูกจองจริงตอนกดยืนยันในสเต็ป 5 เท่านั้น — รายละเอียดการไหลของข้อมูลถึงชั้นฐานข้อมูลอยู่ใน [`SUMMARY.md`](SUMMARY.md) หัวข้อ 2

---

# 3. API

| Method | Path | ใช้ทำอะไร |
| --- | --- | --- |
| `GET` | `/health` | ตรวจสถานะ server และ database |
| `GET` | `/api/events` | รายการคอนเสิร์ตทั้งหมด |
| `GET` | `/api/events/:id` | รายละเอียดคอนเสิร์ต + โซนทั้งหมด |
| `GET` | `/api/zones/:id/seats` | ที่นั่งทั้งหมดของโซน พร้อมสถานะว่าจองแล้วหรือยัง |
| `POST` | `/api/bookings` | สร้างรายการจอง |
| `GET` | `/api/bookings/:code` | ดูรายการจองด้วยรหัสการจอง |

มี Postman collection ให้ที่ [`postman/`](postman) ตั้ง `baseUrl` เป็น `http://localhost:3000` ไว้แล้ว

## ตัวอย่างการจอง

```bash
curl -X POST localhost:3000/api/bookings \
  -H 'Content-Type: application/json' \
  -d '{
        "eventId": "11111111-1111-1111-1111-111111111111",
        "zoneId": "a1111111-0000-0000-0000-000000000003",
        "seatIds": ["<seat-uuid>", "<seat-uuid>"],
        "customerName": "สมชาย ใจดี",
        "customerEmail": "somchai@example.com",
        "customerPhone": "0812345678"
      }'
```

## กติกาการตรวจข้อมูล

| ฟิลด์ | เงื่อนไข |
| --- | --- |
| `eventId`, `zoneId`, `seatIds` | ต้องเป็น UUID และ `seatIds` ต้องมี 1–8 รายการ ห้ามซ้ำกัน |
| `customerName` | 2–100 ตัวอักษร |
| `customerEmail` | ต้องเป็นรูปแบบอีเมล |
| `customerPhone` | **ตัวเลขล้วน 10 หลักเท่านั้น** |

## รหัส Error

| HTTP | code | ความหมาย |
| --- | --- | --- |
| 400 | `INVALID_REQUEST` | payload ไม่ผ่าน validation (มี `details` บอกเป็นรายฟิลด์) หรือ body ไม่ใช่ JSON |
| 400 | `INVALID_ID` | รหัสใน URL ไม่ใช่ UUID |
| 400 | `DUPLICATE_SEAT` | ส่งที่นั่งซ้ำกันมาในคำขอเดียว |
| 400 | `SEAT_NOT_IN_ZONE` | ที่นั่งที่ส่งมาไม่ได้อยู่ในโซนที่ระบุ |
| 400 | `ZONE_MISMATCH` | โซนที่เลือกไม่ได้อยู่ในคอนเสิร์ตนั้น |
| 404 | `EVENT_NOT_FOUND` / `ZONE_NOT_FOUND` / `BOOKING_NOT_FOUND` | ไม่พบข้อมูล |
| 404 | `NOT_FOUND` | `/api/*` ที่ไม่ตรงเส้นไหนเลย |
| 409 | `SEAT_TAKEN` | ที่นั่งถูกจองตัดหน้าไปแล้ว |

---

# 4. คำอธิบายการทำงาน

หัวข้อ 4.2–4.6 เป็นฝั่ง **Backend** และ 4.7–4.11 เป็นฝั่ง **Frontend**
path ทั้งหมดในหัวข้อนี้อ้างจากโฟลเดอร์ `src/`

## 4.1 โครงสร้างไฟล์

```
concert-ticket-booking/
├── docker-compose.yml              PostgreSQL สำหรับรันบนเครื่อง
├── postman/                        collection สำหรับยิง API
├── .env                            ค่า config สำหรับรันบนเครื่อง
├── next.config.ts
├── vitest.config.mts
└── src/
    ├── instrumentation.ts          ต่อฐานข้อมูล + รัน migration ตอนโปรเซสขึ้น
    ├── instrumentation-client.ts   ว่าง — กัน Next เอา instrumentation.ts ลง browser bundle
    ├── app/
    │   ├── layout.tsx              โครงหน้าเว็บ: header, footer, ฟอนต์, ธีม
    │   ├── page.tsx                หน้ารายการคอนเสิร์ต
    │   ├── events/[id]/page.tsx    หน้าจองตั๋ว (ส่งต่อให้ BookingFlow)
    │   ├── bookings/[code]/page.tsx หน้าจองสำเร็จ (ส่งต่อให้ BookingResult)
    │   ├── health/route.ts         health check
    │   └── api/                    ชั้น HTTP ของ API — รับ/ตอบอย่างเดียว ไม่มี SQL
    │       ├── events/route.ts
    │       ├── events/[id]/route.ts
    │       ├── zones/[id]/seats/route.ts
    │       ├── bookings/route.ts
    │       ├── bookings/[code]/route.ts
    │       └── [...rest]/route.ts  404 แบบ JSON สำหรับ /api/* ที่ไม่มีจริง
    ├── server/                     โค้ดฝั่งเซิร์ฟเวอร์ ไม่รู้จัก Request/Response
    │   ├── config.ts               อ่าน environment
    │   ├── database/
    │   │   ├── schema.ts           โครงตารางที่ Drizzle ใช้ประกอบ query
    │   │   ├── db.ts               สร้าง Drizzle instance ครั้งเดียวต่อโปรเซส
    │   │   ├── pool.ts             connection pool ของ node-postgres
    │   │   ├── migrate.ts          migration runner
    │   │   └── migrations/         ไฟล์ .sql
    │   ├── httpx/                  รูปแบบ response กลาง + ตัวครอบจับ error
    │   ├── event/                  คอนเสิร์ต โซน และที่นั่ง — อ่านอย่างเดียว
    │   └── booking/                การจอง — มี business logic และคุม transaction
    ├── components/
    │   ├── BookingFlow.tsx         คุมขั้นตอนการจองทั้ง 3 สเต็ป
    │   ├── BookingResult.tsx       ใบยืนยันการจอง
    │   ├── ZoneSelector.tsx        รายการประเภทบัตร
    │   ├── SeatMap.tsx             ผังที่นั่ง
    │   ├── CustomerForm.tsx        ฟอร์มข้อมูลผู้จอง
    │   ├── StepIndicator.tsx       แถบบอกว่าอยู่สเต็ปไหน
    │   ├── SummaryBar.tsx          แถบสรุปราคา + ปุ่มหลัก (ติดอยู่ล่างจอ)
    │   └── StateMessage.tsx        หน้าตาตอน loading และตอน error
    └── lib/
        ├── api.ts                  เรียก API + type ของข้อมูลทั้งหมด
        ├── useAsync.ts             hook กลางสำหรับ loading / error / reload
        └── format.ts               จัดรูปแบบเงินบาทและวันที่ไทย
```

`app/` กับ `server/` แยกกันตั้งใจ — ไฟล์ใน `server/` ไม่ import อะไรจาก `next/server` เลย (ยกเว้น `httpx/`)
จึงเรียกจากเทสต์ได้ตรง ๆ โดยไม่ต้องยกเซิร์ฟเวอร์ขึ้น และย้ายไปรันที่อื่นได้ถ้าวันหนึ่งต้องแยก service

ภายใน `server/` แบ่งตาม domain ไม่ได้แบ่งตามชนิดไฟล์ — อยากแก้เรื่องการจอง เปิดโฟลเดอร์ `booking/` โฟลเดอร์เดียวจบ
`event` เป็นการอ่านล้วน ๆ จึงมีแค่ `repository` ส่วน `booking` มีกติกาทางธุรกิจและต้องคุม transaction จึงมี `service`
route handler ทั้งหมดจึงไม่มี SQL เลย ทำแค่แปลง request/response และแปลง error เป็น HTTP status

## 4.2 ลำดับตอนเริ่มระบบ

`instrumentation.ts` ทำงานครั้งเดียวตอนโปรเซสขึ้น ก่อนรับ request แรก แล้วเรียก `getDb()` ซึ่ง

1. **`connect()`** เปิด connection pool (สูงสุด 10 connection) แล้วยิง query ทดสอบเพื่อยืนยันว่าต่อฐานข้อมูลได้จริง
2. **`migrate()`** รันไฟล์ SQL ใน `server/database/migrations/` ตามลำดับชื่อไฟล์

`getDb()` เก็บผลไว้บน `globalThis` ไม่ใช่ตัวแปรระดับโมดูล เพราะ dev ของ Next โหลดโมดูลฝั่ง server ใหม่ทุกครั้งที่แก้ไฟล์
ถ้าเก็บไว้ในโมดูลจะได้ pool ใหม่เรื่อย ๆ จน connection ของ Postgres เต็ม

ถ้าต่อฐานข้อมูลไม่ได้ `instrumentation.ts` จะ log บอกสาเหตุแต่ไม่ล้มโปรเซส ไม่งั้น dev server จะรีสตาร์ทวนไม่จบ
และเพราะ `getDb()` ล้าง cache ทิ้งตอน fail request ถัดไปจึงลองต่อใหม่ได้เองโดยไม่ต้องรีสตาร์ท

`instrumentation-client.ts` ที่ว่างเปล่ามีไว้เพราะถ้าไม่มีไฟล์นี้ Next จะเอา `instrumentation.ts` ไป compile
ลง browser bundle ด้วย แล้วพังตรงที่ resolve `pg` ไม่ได้

## 4.3 Drizzle ORM

`server/database/schema.ts` ประกาศว่าแต่ละตารางมีคอลัมน์อะไรชนิดไหน แล้ว query builder ตรวจชนิดข้อมูลให้ตั้งแต่ตอนคอมไพล์
เลือก Drizzle เพราะสอง query ที่สำคัญที่สุดของระบบนี้เขียนด้วย builder ได้โดยไม่ต้องหนีไป raw SQL

```ts
// ล็อกแถวที่นั่ง — of: seats ทำให้ล็อกแค่ seats ไม่ลามไป zones ที่ join มาด้วย
.orderBy(seats.id)
.for("update", { of: seats })

// นับที่นั่งว่าง — FILTER อ่านง่ายกว่า SUM(CASE WHEN ...) และ PostgreSQL optimize ได้ดีกว่า
sql<number>`count(${seats.id}) filter (where ${bookingSeats.seatId} is null)`
```

ชนิดตัวเลข: `NUMERIC` ประกาศเป็น `mode: "number"` ใน schema และยังตั้ง type parser ของ `pg` ไว้ที่ `pool.ts` ด้วย
ตัวหลังจำเป็นเพราะ `count()` คืน `BIGINT` ซึ่งอยู่ใน `sql<number>` ที่ Drizzle ไม่รู้ชนิดล่วงหน้า
ถ้าไม่ตั้ง JSON ที่ออกไปจะเป็น `"3500.00"` กับ `"59"` แทนที่จะเป็นตัวเลข

**จุดที่พลาดง่าย** — Drizzle ห่อ error ของ driver ไว้ใน `DrizzleQueryError` อีกชั้น SQLSTATE จริงจึงอยู่ใน `cause`
ไม่ใช่บนตัว error โดยตรง `isUniqueViolation()` จึงไล่ตามสาย `cause` และมี test ปักไว้กันเรื่องนี้โดยเฉพาะ
(ผลกระทบถ้าพลาดอยู่ใน [`SUMMARY.md`](SUMMARY.md) หัวข้อ 4)

`schema.ts` ไม่ได้สร้างตาราง ตัวที่สร้างจริงยังเป็นไฟล์ `.sql` — **แก้ schema ต้องแก้ทั้งสองที่ให้ตรงกัน**

## 4.4 ระบบ Migration

เขียนเองไม่ได้ใช้ไลบรารีเพิ่ม อ่านไฟล์ `.sql` จาก `server/database/migrations/`
ทุกครั้งที่เริ่มระบบจะเช็กตาราง `schema_migrations` ว่าไฟล์ไหนรันไปแล้ว ไฟล์ที่ยังไม่รันจะถูกรัน
**ทั้งไฟล์อยู่ใน transaction เดียว** ถ้ามีคำสั่งใดพังจะ rollback ทั้งไฟล์ ไม่เหลือ schema ค้างครึ่ง ๆ กลาง ๆ
ผลคือรันซ้ำกี่รอบก็ปลอดภัย และคนในทีมแค่ `git pull` แล้วรันก็ได้ schema ตรงกัน

| ไฟล์ | เนื้อหา |
| --- | --- |
| `0001_schema.sql` | สร้างตารางทั้งหมด |
| `0002_seed.sql` | ใส่คอนเสิร์ตตัวอย่าง 3 งาน สร้างที่นั่งจาก `row_count × seats_per_row` ของแต่ละโซน และใส่รายการจองตัวอย่าง เพื่อให้ผังที่นั่งมีที่นั่ง "จองแล้ว" ให้เห็น |

ที่นั่งถูกสร้างด้วย `generate_series` ใน SQL ไม่ได้พิมพ์ทีละแถว — เพิ่มโซนใหม่แค่ใส่ `row_count` กับ `seats_per_row` ที่นั่งจะถูกสร้างให้เอง

ไฟล์ `.sql` ไม่มีใคร `import` bundler จึงไม่เห็นมันตอน build — `next.config.ts` ใส่ `outputFileTracingIncludes`
ไว้ให้ไฟล์ติดไปกับ build output ด้วย และ `migrate.ts` อ้างโฟลเดอร์จาก `process.cwd()` แทน `import.meta.url`
ซึ่งไม่ได้ชี้ไฟล์จริงบนดิสก์อีกต่อไปหลังโดน bundle

## 4.5 รูปแบบ Response

สำเร็จทุกเส้นอยู่ในรูป `{ "data": ... }` และ error อยู่ในรูปเดียวกันหมด

```json
{ "error": { "code": "SEAT_TAKEN", "message": "ที่นั่งที่เลือกเพิ่งถูกจองไปแล้ว กรุณาเลือกที่นั่งใหม่" } }
```

มี `code` ติดมาด้วยเสมอ เพราะ frontend ควรตัดสินใจจากรหัส ไม่ใช่จากข้อความ (ข้อความเปลี่ยนเมื่อไหร่ก็ได้)
ทั้งสองรูปแบบอยู่ใน `server/httpx/response.ts` ที่เดียว

`server/httpx/handler.ts` มี `route()` ครอบ handler ทุกเส้นไว้เป็นตาข่ายรองสุดท้าย — ถ้า handler โยน error
จะได้ `500 INTERNAL_ERROR` เป็น JSON แทนที่จะกลายเป็นหน้า error ของ Next ซึ่ง client ที่รอ JSON อยู่ parse ไม่ได้

ค่าเริ่มต้นของ `node-postgres` ส่ง `NUMERIC` กับ `BIGINT` กลับมาเป็น **string** เพื่อกันค่าเพี้ยน
แต่ราคากับจำนวนที่นั่งในระบบนี้อยู่ในช่วงที่ `number` ของ JS รับได้สบาย จึงตั้ง type parser
ไว้ที่ `server/database/pool.ts` ให้แปลงตั้งแต่ชั้น driver — JSON ที่ browser ได้รับจึงเป็น `3500` ไม่ใช่ `"3500.00"`
ส่วนวันเวลา Drizzle คืนมาเป็น `Date` แล้วแปลงเป็น ISO string ที่ชั้น repository/service ก่อนส่งออกเสมอ

## 4.6 การตรวจ Request

ใช้ Zod ตรวจ payload ที่ขอบของระบบครั้งเดียว (`server/booking/model.ts`) แล้ว `z.infer` type ออกมาจาก schema เดียวกัน
กติกาการตรวจกับ type จึงเป็นของชิ้นเดียวกัน แก้ที่เดียวไม่มีทางหลุดจากกัน
พ้นจากจุดนั้นไปแล้ว service มั่นใจได้ว่าข้อมูลถูกต้องแล้ว ไม่ต้องเช็กซ้ำ

UUID ตรวจด้วย `z.guid()` ไม่ใช่ `z.uuid()` — ตัวหลังบังคับ version/variant ตาม RFC 9562
ซึ่ง `id` ที่อ่านง่ายใน seed (`11111111-1111-...`) จะไม่ผ่าน ทั้งที่ PostgreSQL รับได้ปกติ

การตรวจฝั่ง client ทำอีกชั้นเพื่อประสบการณ์ใช้งาน เทียบกันได้ใน [`SUMMARY.md`](SUMMARY.md) หัวข้อ 6

## 4.7 การคุยกับ API จากฝั่ง browser

ทุกหน้าเรียก API ตรงจาก browser ผ่าน `lib/api.ts` ซึ่งเป็น wrapper ของ `fetch` ที่

- รวม base URL และ header ไว้ที่เดียว (ตอนนี้ base URL ว่าง เพราะ API อยู่ origin เดียวกัน)
- แปลง error body ให้เป็น `ApiError` ที่มี **`code`** ติดมาด้วย
- แยกกรณีต่อ server ไม่ได้ออกมาเป็น `NETWORK_ERROR`

การมี `code` ทำให้ UI ตัดสินใจจากรหัสได้ ไม่ต้องเทียบข้อความ เช่นเจอ `SEAT_TAKEN`
จะพาผู้ใช้กลับไปหน้าผังที่นั่งพร้อมโหลดสถานะล่าสุดให้อัตโนมัติ แทนที่จะโชว์ข้อความเฉย ๆ แล้วปล่อยให้ผู้ใช้งง

## 4.8 `useAsync` — hook กลางสำหรับโหลดข้อมูล

ทุกหน้าที่ต้องโหลดข้อมูลมีสามสถานะเหมือนกันหมด: กำลังโหลด / พัง / ได้ข้อมูล
จึงรวมไว้ใน hook เดียว แล้วแต่ละหน้าก็เขียนแบบนี้

```tsx
const loadEvents = useCallback(() => api.listEvents(), []);
const { data, error, loading, reload } = useAsync(loadEvents);
```

- ตัว `loader` ถูกห่อด้วย `useCallback` เพื่อบอกชัดเจนว่าจะโหลดใหม่เมื่อไหร่ (เช่นเปลี่ยนโซน → โหลดผังที่นั่งใหม่)
- มี `reload()` ให้เรียกเองได้ ใช้กับปุ่ม "ลองใหม่" และกับเคสที่นั่งถูกจองตัดหน้า
- มี flag กัน `setState` หลัง component ถูก unmount และกันผลลัพธ์ของคำขอเก่ามาทับคำขอใหม่

## 4.9 การคุม State ของขั้นตอนการจอง

`BookingFlow.tsx` เก็บ state ของทั้ง flow ไว้ที่เดียว — `step`, `zone`, `selectedSeats`
แล้วค่อยแตกข้อมูลลงไปยัง component ย่อยที่ไม่ต้องรู้เรื่องอะไรนอกจากหน้าที่ตัวเอง

ข้อดีคืออ่านลำดับการทำงานทั้งหมดได้จากไฟล์เดียว และปุ่มย้อนกลับแต่ละสเต็ปก็แค่เปลี่ยนค่า `step`
ไม่ต้องใช้ state management library เพราะ state ทั้งหมดอยู่ในหน้าเดียวและตายไปพร้อมหน้า

เมื่อจองสำเร็จจะ `router.push()` ไปที่ `/bookings/:code` ซึ่งโหลดข้อมูลจาก API ใหม่
หน้านี้จึงเปิดซ้ำหรือส่งลิงก์ให้คนอื่นดูได้ ไม่ได้อาศัย state ที่ค้างอยู่ในหน่วยความจำ

## 4.10 Responsive

ออกแบบแบบ mobile-first ทุกจุด

| จุด | บนมือถือ | บนจอใหญ่ |
| --- | --- | --- |
| การ์ดคอนเสิร์ต | 1 คอลัมน์ | 2 คอลัมน์ที่ `sm`, 3 คอลัมน์ที่ `lg` |
| ผังที่นั่ง | อยู่ในกล่องที่เลื่อนแนวนอนได้ (ซ่อน scrollbar) | แสดงเต็มและจัดกึ่งกลาง |
| แถบบอกสเต็ป | เหลือแค่ตัวเลข | แสดงชื่อสเต็ปด้วย |
| แถบสรุปราคา | ติดอยู่ล่างจอตลอด กดได้โดยไม่ต้องเลื่อน | ติดอยู่ล่างจอเหมือนกัน |

ช่องกรอกข้อมูลใช้ `text-base` (16px) เพราะ iOS Safari จะ zoom หน้าจอเองถ้าตัวอักษรเล็กกว่านี้

## 4.11 ธีมและสี

กำหนดสีเป็น token ไว้ที่ `app/globals.css` ที่เดียว (`page`, `card`, `line`, `heading`, `body`, `muted`, `brand`)
แล้วทุก component เรียกใช้ผ่านชื่อ เช่น `text-muted`, `border-line`

---

# 5. Test

Integration test ยิงกับฐานข้อมูลจริงผ่าน `BookingService` ตรง ๆ ไม่ผ่าน HTTP

| เทสต์ | ครอบอะไร |
| --- | --- |
| จองสำเร็จและอ่านกลับด้วยรหัสการจองได้ | happy path + ยอดรวมตรงกับผลรวมราคาที่นั่ง |
| ยิงพร้อมกัน 10 คำขอบนที่นั่งชุดเดียวกัน | ชั้นที่ 1 — `FOR UPDATE` ทำให้สำเร็จได้แค่รายการเดียว |
| อ่าน unique violation ที่ Drizzle ห่อไว้อีกชั้นออก | ชั้นที่ 2 — `UNIQUE (seat_id)` ยังถูกแปลงเป็น `409` ไม่ใช่ `500` |
| ปฏิเสธที่นั่งที่ไม่ได้อยู่ในโซนที่ระบุ | ตรวจความสัมพันธ์ที่นั่ง/โซน |

```bash
TEST_DATABASE_URL='postgres://ticket:ticket@localhost:5434/ticket_booking?sslmode=disable' npm test
```

ถ้าไม่ตั้ง `TEST_DATABASE_URL` test จะถูก skip (เช่นตอนรันใน CI ที่ยังไม่มีฐานข้อมูล)

