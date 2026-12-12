import { asc, desc, eq, sql } from "drizzle-orm";

import type { Db } from "../database/db";
import { bookingSeats, events, seats, zones } from "../database/schema";
import type { Event, EventDetail, Seat, Zone } from "./model";

// นับเฉพาะที่นั่งที่ยังไม่มีแถวใน booking_seats — FILTER อ่านง่ายกว่า SUM(CASE WHEN ...) และ PostgreSQL optimize ได้ดีกว่า
const availableSeats = sql<number>`count(${seats.id}) filter (where ${bookingSeats.seatId} is null)`;

const EVENT_FIELDS = {
  id: events.id,
  title: events.title,
  artist: events.artist,
  venue: events.venue,
  description: events.description,
  posterUrl: events.posterUrl,
  showAt: events.showAt,
  // COALESCE เพราะงานที่ยังไม่มีโซนเลยจะได้ NULL จาก MIN/MAX
  minPrice: sql<number>`coalesce(min(${zones.price}), 0)`,
  maxPrice: sql<number>`coalesce(max(${zones.price}), 0)`,
  seatsLeft: availableSeats,
};

type EventRow = {
  id: string;
  title: string;
  artist: string;
  venue: string;
  description: string;
  posterUrl: string;
  showAt: Date;
  minPrice: number;
  maxPrice: number;
  seatsLeft: number;
};

export class EventRepository {
  constructor(private readonly db: Db) {}

  async list(): Promise<Event[]> {
    const rows = await this.eventQuery().orderBy(events.showAt);
    return rows.map(toEvent);
  }

  async getById(id: string): Promise<EventDetail | null> {
    const rows = await this.eventQuery().where(eq(events.id, id));

    const row = rows[0];
    return row ? { ...toEvent(row), zones: await this.listZones(id) } : null;
  }

  // ไล่ join ลงไปถึง booking_seats เพื่อให้นับที่นั่งว่างได้ในคำสั่งเดียว
  // LEFT ทุกชั้น เพราะงานที่ยังไม่มีโซนหรือโซนที่ยังไม่มีที่นั่งก็ต้องยังแสดงอยู่
  private eventQuery() {
    return this.db
      .select(EVENT_FIELDS)
      .from(events)
      .leftJoin(zones, eq(zones.eventId, events.id))
      .leftJoin(seats, eq(seats.zoneId, zones.id))
      .leftJoin(bookingSeats, eq(bookingSeats.seatId, seats.id))
      .groupBy(events.id)
      .$dynamic();
  }

  private async listZones(eventId: string): Promise<Zone[]> {
    return this.db
      .select({
        id: zones.id,
        name: zones.name,
        price: zones.price,
        color: zones.color,
        rowCount: zones.rowCount,
        seatsPerRow: zones.seatsPerRow,
        totalSeats: sql<number>`count(${seats.id})`,
        availableSeats,
      })
      .from(zones)
      .leftJoin(seats, eq(seats.zoneId, zones.id))
      .leftJoin(bookingSeats, eq(bookingSeats.seatId, seats.id))
      .where(eq(zones.eventId, eventId))
      .groupBy(zones.id)
      .orderBy(asc(zones.sortOrder), desc(zones.price));
  }

  async listSeats(zoneId: string): Promise<Seat[]> {
    return this.db
      .select({
        id: seats.id,
        rowLabel: seats.rowLabel,
        seatNumber: seats.seatNumber,
        booked: sql<boolean>`${bookingSeats.seatId} is not null`,
      })
      .from(seats)
      .leftJoin(bookingSeats, eq(bookingSeats.seatId, seats.id))
      .where(eq(seats.zoneId, zoneId))
      .orderBy(seats.rowLabel, seats.seatNumber);
  }

  async zoneExists(zoneId: string): Promise<boolean> {
    const rows = await this.db
      .select({ id: zones.id })
      .from(zones)
      .where(eq(zones.id, zoneId))
      .limit(1);

    return rows.length > 0;
  }
}

function toEvent(row: EventRow): Event {
  return { ...row, showAt: row.showAt.toISOString() };
}
