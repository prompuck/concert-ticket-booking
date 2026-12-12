import { drizzle, type NodePgDatabase } from "drizzle-orm/node-postgres";

import { databaseUrl } from "../config";
import { migrate } from "./migrate";
import { connect } from "./pool";
import * as schema from "./schema";

export type Db = NodePgDatabase<typeof schema>;

// ชนิดของตัวที่ Drizzle ส่งเข้า callback ของ transaction — หน้าตาเหมือน Db แต่ผูกกับ transaction เดียว
export type Tx = Parameters<Parameters<Db["transaction"]>[0]>[0];

// dev ของ Next โหลดโมดูลฝั่ง server ใหม่ทุกครั้งที่แก้ไฟล์ ถ้าเก็บ pool ไว้ในตัวแปรระดับโมดูลเฉย ๆ
// จะได้ pool ใหม่เรื่อย ๆ จน connection ของ Postgres เต็ม — ฝากไว้บน globalThis จึงใช้ตัวเดิมข้าม reload ได้
const globalForDb = globalThis as typeof globalThis & { __ticketDb?: Promise<Db> };

async function init(): Promise<Db> {
  // migration รันบน pool ดิบ เพราะเป็นการยิงไฟล์ .sql ทั้งไฟล์ ไม่ใช่ query ที่ Drizzle ประกอบให้
  const pool = await connect(databaseUrl());
  await migrate(pool);

  return drizzle(pool, { schema });
}

// getDb เชื่อมต่อและรัน migration ครั้งเดียวต่อโปรเซส ทุก request หลังจากนั้นใช้ pool เดิม
export function getDb(): Promise<Db> {
  // ถ้าปล่อย promise ที่ reject ค้างไว้ จะลองใหม่ไม่ได้อีกเลยจนกว่าจะรีสตาร์ท — ล้างทิ้งก่อนโยนต่อ
  globalForDb.__ticketDb ??= init().catch((error: unknown) => {
    delete globalForDb.__ticketDb;
    throw error;
  });

  return globalForDb.__ticketDb;
}
