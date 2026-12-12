import {
  index,
  integer,
  numeric,
  pgTable,
  primaryKey,
  text,
  timestamp,
  unique,
  uuid,
} from "drizzle-orm/pg-core";

// ไฟล์นี้บอก Drizzle ว่าตารางหน้าตาอย่างไร เพื่อให้ query builder ตรวจชนิดข้อมูลให้ตอนคอมไพล์
// ตัวจริงที่สร้างตารางยังเป็นไฟล์ .sql ใน migrations/ — แก้ schema ต้องแก้ทั้งสองที่ให้ตรงกัน

const price = (name: string) => numeric(name, { precision: 10, scale: 2, mode: "number" });

export const events = pgTable("events", {
  id: uuid("id").primaryKey().defaultRandom(),
  title: text("title").notNull(),
  artist: text("artist").notNull(),
  venue: text("venue").notNull(),
  description: text("description").notNull().default(""),
  posterUrl: text("poster_url").notNull().default(""),
  showAt: timestamp("show_at", { withTimezone: true }).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

// ประเภทบัตร (VIP / Regular / ...) หนึ่งโซนมีราคาเดียวและมีผังที่นั่งของตัวเอง
export const zones = pgTable(
  "zones",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    eventId: uuid("event_id")
      .notNull()
      .references(() => events.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    price: price("price").notNull(),
    color: text("color").notNull().default("#6366f1"),
    rowCount: integer("row_count").notNull(),
    seatsPerRow: integer("seats_per_row").notNull(),
    sortOrder: integer("sort_order").notNull().default(0),
  },
  (table) => [index("idx_zones_event_id").on(table.eventId)],
);

export const seats = pgTable(
  "seats",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    zoneId: uuid("zone_id")
      .notNull()
      .references(() => zones.id, { onDelete: "cascade" }),
    rowLabel: text("row_label").notNull(),
    seatNumber: integer("seat_number").notNull(),
  },
  (table) => [
    unique().on(table.zoneId, table.rowLabel, table.seatNumber),
    index("idx_seats_zone_id").on(table.zoneId),
  ],
);

export const bookings = pgTable("bookings", {
  id: uuid("id").primaryKey().defaultRandom(),
  bookingCode: text("booking_code").notNull().unique(),
  eventId: uuid("event_id")
    .notNull()
    .references(() => events.id),
  customerName: text("customer_name").notNull(),
  customerEmail: text("customer_email").notNull(),
  customerPhone: text("customer_phone").notNull(),
  totalAmount: price("total_amount").notNull(),
  status: text("status").notNull().default("CONFIRMED"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

// UNIQUE (seat_id) คือด่านสุดท้ายที่กันที่นั่งซ้ำ ต่อให้สอง request วิ่งมาพร้อมกัน
export const bookingSeats = pgTable(
  "booking_seats",
  {
    bookingId: uuid("booking_id")
      .notNull()
      .references(() => bookings.id, { onDelete: "cascade" }),
    seatId: uuid("seat_id")
      .notNull()
      .references(() => seats.id),
    price: price("price").notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.bookingId, table.seatId] }),
    unique().on(table.seatId),
  ],
);
