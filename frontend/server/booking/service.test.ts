import { and, eq, isNull, ne } from "drizzle-orm";
import { drizzle } from "drizzle-orm/node-postgres";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import type { Db } from "../database/db";
import { migrate } from "../database/migrate";
import { connect, type PgPool } from "../database/pool";
import { bookingSeats, bookings, seats, zones } from "../database/schema";
import * as schema from "../database/schema";
import type { CreateRequest } from "./model";
import { BookingService, isUniqueViolation } from "./service";

const TEST_DATABASE_URL = process.env.TEST_DATABASE_URL;

// ไม่ตั้ง TEST_DATABASE_URL ก็ skip ไป (เช่นตอนรันใน CI ที่ยังไม่มีฐานข้อมูล)
describe.skipIf(!TEST_DATABASE_URL)("BookingService", () => {
  let pool: PgPool;
  let db: Db;
  let service: BookingService;

  beforeAll(async () => {
    // ไม่ใช้ getDb() เพราะ test ต่อคนละฐานข้อมูลกับที่แอปใช้ และไม่ควรไปแตะ cache บน globalThis
    pool = await connect(TEST_DATABASE_URL!);
    await migrate(pool);
    db = drizzle(pool, { schema });
    service = new BookingService(db);
  });

  afterAll(async () => {
    await pool?.end();
  });

  async function freeSeats(count: number) {
    const rows = await db
      .select({ eventId: zones.eventId, zoneId: zones.id, seatId: seats.id })
      .from(seats)
      .innerJoin(zones, eq(zones.id, seats.zoneId))
      .leftJoin(bookingSeats, eq(bookingSeats.seatId, seats.id))
      .where(isNull(bookingSeats.seatId))
      .orderBy(zones.id, seats.rowLabel, seats.seatNumber)
      .limit(count);

    expect(rows, `ต้องมีที่นั่งว่างอย่างน้อย ${count} ที่`).toHaveLength(count);

    return {
      eventId: rows[0]!.eventId,
      zoneId: rows[0]!.zoneId,
      seatIds: rows.map((row) => row.seatId),
    };
  }

  function request(eventId: string, zoneId: string, seatIds: string[]): CreateRequest {
    return {
      eventId,
      zoneId,
      seatIds,
      customerName: "Test Customer",
      customerEmail: "test@example.com",
      customerPhone: "0812345678",
    };
  }

  it("จองสำเร็จและอ่านกลับด้วยรหัสการจองได้", async () => {
    const { eventId, zoneId, seatIds } = await freeSeats(2);

    const booking = await service.create(request(eventId, zoneId, seatIds));

    expect(booking.seats).toHaveLength(seatIds.length);
    expect(booking.totalAmount).toBe(booking.seats.reduce((sum, seat) => sum + seat.price, 0));
    expect(await service.getByCode(booking.bookingCode)).toMatchObject({ id: booking.id });
  });

  it("ยิงพร้อมกัน 10 คำขอบนที่นั่งชุดเดียวกัน สำเร็จได้แค่รายการเดียว", async () => {
    const { eventId, zoneId, seatIds } = await freeSeats(2);
    const req = request(eventId, zoneId, seatIds);

    const results = await Promise.allSettled(Array.from({ length: 10 }, () => service.create(req)));

    expect(results.filter((result) => result.status === "fulfilled")).toHaveLength(1);
    for (const result of results.filter((result) => result.status === "rejected")) {
      expect(result.reason).toMatchObject({ code: "SEAT_TAKEN" });
    }
  });

  // ด่านที่สองของการกันจองซ้ำคือ UNIQUE (seat_id) ซึ่งจะทำงานก็ต่อเมื่อเราอ่านรหัส error ของ PostgreSQL ออก
  // Drizzle ห่อ error ของ driver ไว้อีกชั้น รหัสจึงไม่ได้อยู่บนตัว error โดยตรง — เทสต์นี้กันไม่ให้ชั้นนี้เงียบหายไป
  it("อ่าน unique violation ที่ Drizzle ห่อไว้อีกชั้นออก", async () => {
    const { eventId, zoneId, seatIds } = await freeSeats(2);
    const first = await service.create(request(eventId, zoneId, [seatIds[0]!]));
    const second = await service.create(request(eventId, zoneId, [seatIds[1]!]));

    const [row] = await db
      .select({ id: bookings.id })
      .from(bookings)
      .where(eq(bookings.bookingCode, second.bookingCode));

    // ยัดที่นั่งของรายการแรกเข้าไปในรายการที่สองตรง ๆ ข้าม service เพื่อให้ชน UNIQUE (seat_id) จริง
    const error = await db
      .insert(bookingSeats)
      .values({ bookingId: row!.id, seatId: first.seats[0]!.id, price: 1 })
      .then(() => null)
      .catch((cause: unknown) => cause);

    expect(error, "insert ต้องถูกปฏิเสธโดย UNIQUE (seat_id)").not.toBeNull();
    expect(isUniqueViolation(error)).toBe(true);
  });

  it("ปฏิเสธที่นั่งที่ไม่ได้อยู่ในโซนที่ระบุ", async () => {
    const { eventId, zoneId, seatIds } = await freeSeats(1);

    const other = await db
      .select({ id: seats.id })
      .from(seats)
      .leftJoin(bookingSeats, eq(bookingSeats.seatId, seats.id))
      .where(and(ne(seats.zoneId, zoneId), isNull(bookingSeats.seatId)))
      .limit(1);

    await expect(
      service.create(request(eventId, zoneId, [...seatIds, other[0]!.id])),
    ).rejects.toMatchObject({ code: "SEAT_NOT_IN_ZONE" });
  });
});
