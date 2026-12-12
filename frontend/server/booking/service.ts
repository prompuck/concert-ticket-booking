import { randomBytes } from "node:crypto";

import { and, eq, inArray, sql } from "drizzle-orm";

import type { Db, Tx } from "../database/db";
import { bookings, bookingSeats, events, seats, zones } from "../database/schema";
import type { BookedSeat, Booking, CreateRequest } from "./model";

export type BookingErrorCode = "SEAT_TAKEN" | "SEAT_NOT_IN_ZONE" | "ZONE_MISMATCH";

export class BookingError extends Error {
  constructor(readonly code: BookingErrorCode) {
    super(code);
    this.name = "BookingError";
  }
}

export class BookingService {
  constructor(private readonly db: Db) {}

  // create จองที่นั่งทั้งหมดในคำขอเดียวแบบ all-or-nothing และกันที่นั่งซ้ำ 2 ชั้น
  //  1. SELECT ... FOR UPDATE ล็อกแถวที่นั่งไว้ คำขออื่นที่ขอที่นั่งเดียวกันต้องรอจน transaction นี้จบ
  //  2. UNIQUE (seat_id) บน booking_seats เป็นด่านสุดท้ายในระดับ database
  async create(req: CreateRequest): Promise<Booking> {
    const code = await this.db.transaction(async (tx) => {
      const locked = await lockSeats(tx, req);
      const total = locked.reduce((sum, seat) => sum + seat.price, 0);
      const bookingCode = await uniqueBookingCode(tx);

      const [booking] = await tx
        .insert(bookings)
        .values({
          bookingCode,
          eventId: req.eventId,
          customerName: req.customerName,
          customerEmail: req.customerEmail,
          customerPhone: req.customerPhone,
          totalAmount: total,
        })
        .returning({ id: bookings.id });

      try {
        // ใส่ทีเดียวทั้งชุด — ที่นั่งตัวใดตัวหนึ่งชน UNIQUE ก็ล้มทั้ง statement ตามเจตนา all-or-nothing
        await tx.insert(bookingSeats).values(
          locked.map((seat) => ({ bookingId: booking!.id, seatId: seat.id, price: seat.price })),
        );
      } catch (error) {
        throw isUniqueViolation(error) ? new BookingError("SEAT_TAKEN") : error;
      }

      return bookingCode;
    });

    return (await this.getByCode(code))!; // เพิ่ง commit ไปจึงต้องเจอเสมอ
  }

  async getByCode(code: string): Promise<Booking | null> {
    const rows = await this.db
      .select({
        id: bookings.id,
        bookingCode: bookings.bookingCode,
        status: bookings.status,
        customerName: bookings.customerName,
        customerEmail: bookings.customerEmail,
        customerPhone: bookings.customerPhone,
        totalAmount: bookings.totalAmount,
        createdAt: bookings.createdAt,
        event: {
          id: events.id,
          title: events.title,
          artist: events.artist,
          venue: events.venue,
          showAt: events.showAt,
        },
      })
      .from(bookings)
      .innerJoin(events, eq(events.id, bookings.eventId))
      .where(eq(bookings.bookingCode, code.trim().toUpperCase()));

    const row = rows[0];
    if (!row) {
      return null;
    }

    const booked = await this.db
      .select({
        id: seats.id,
        zoneName: zones.name,
        rowLabel: seats.rowLabel,
        seatNumber: seats.seatNumber,
        price: bookingSeats.price,
      })
      .from(bookingSeats)
      .innerJoin(seats, eq(seats.id, bookingSeats.seatId))
      .innerJoin(zones, eq(zones.id, seats.zoneId))
      .where(eq(bookingSeats.bookingId, row.id))
      .orderBy(seats.rowLabel, seats.seatNumber);

    return {
      ...row,
      createdAt: row.createdAt.toISOString(),
      event: { ...row.event, showAt: row.event.showAt.toISOString() },
      seats: booked,
    };
  }
}

// lockSeats ล็อกแถวที่นั่งที่ขอจอง แล้วตรวจว่าอยู่ในโซน/งานที่ถูกต้องและยังว่างอยู่
// ORDER BY s.id ไม่ได้ใส่เพื่อความสวยงาม แต่ให้ทุก transaction ล็อกในลำดับเดียวกัน ไม่งั้นเกิด deadlock
// of: seats สำคัญ — ล็อกเฉพาะแถวที่นั่ง ไม่ลามไปล็อก zones ที่ join มาด้วย
async function lockSeats(tx: Tx, req: CreateRequest): Promise<BookedSeat[]> {
  const rows = await tx
    .select({
      id: seats.id,
      zoneName: zones.name,
      rowLabel: seats.rowLabel,
      seatNumber: seats.seatNumber,
      price: zones.price,
      eventId: zones.eventId,
      booked: sql<boolean>`${bookingSeats.seatId} is not null`,
    })
    .from(seats)
    .innerJoin(zones, eq(zones.id, seats.zoneId))
    .leftJoin(bookingSeats, eq(bookingSeats.seatId, seats.id))
    .where(and(inArray(seats.id, req.seatIds), eq(seats.zoneId, req.zoneId)))
    .orderBy(seats.id)
    .for("update", { of: seats });

  for (const row of rows) {
    if (row.eventId !== req.eventId) {
      throw new BookingError("ZONE_MISMATCH");
    }
    if (row.booked) {
      throw new BookingError("SEAT_TAKEN");
    }
  }

  // จำนวนไม่ครบ = มี seat id ที่ไม่มีอยู่จริง หรือไม่ได้อยู่ในโซนที่เลือก
  if (rows.length !== req.seatIds.length) {
    throw new BookingError("SEAT_NOT_IN_ZONE");
  }

  return rows.map(({ id, zoneName, rowLabel, seatNumber, price }) => ({
    id,
    zoneName,
    rowLabel,
    seatNumber,
    price,
  }));
}

const CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // ตัด I, O, 0, 1 ที่อ่านสับสนออก

async function uniqueBookingCode(tx: Tx): Promise<string> {
  for (let attempt = 0; attempt < 5; attempt++) {
    const code = randomCode(6);
    const rows = await tx
      .select({ id: bookings.id })
      .from(bookings)
      .where(eq(bookings.bookingCode, code))
      .limit(1);

    if (rows.length === 0) {
      return code;
    }
  }
  throw new Error("cannot generate unique booking code");
}

function randomCode(length: number): string {
  // 256 หารด้วย 32 ตัวอักษรลงตัว การ mod จึงไม่ทำให้ตัวอักษรบางตัวออกบ่อยกว่าตัวอื่น
  let code = "";
  for (const byte of randomBytes(length)) {
    code += CODE_ALPHABET[byte % CODE_ALPHABET.length];
  }
  return `CNT-${code}`;
}

const UNIQUE_VIOLATION = "23505";

// Drizzle ห่อ error ของ driver ไว้ใน DrizzleQueryError อีกชั้น รหัสจริงจาก PostgreSQL จึงไปอยู่ใน cause
// ไล่ตามสาย cause แทนการเช็กเฉพาะตัวนอกสุด และจำกัดความลึกไว้กัน cause ที่วนกลับมาหาตัวเอง
export function isUniqueViolation(error: unknown): boolean {
  let current: unknown = error;

  for (let depth = 0; depth < 5 && typeof current === "object" && current !== null; depth++) {
    if ("code" in current && current.code === UNIQUE_VIOLATION) {
      return true;
    }
    current = (current as { cause?: unknown }).cause;
  }

  return false;
}
