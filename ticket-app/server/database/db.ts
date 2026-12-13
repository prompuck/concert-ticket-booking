import { drizzle, type NodePgDatabase } from "drizzle-orm/node-postgres";

import { databaseUrl } from "../config";
import { migrate } from "./migrate";
import { connect } from "./pool";
import * as schema from "./schema";

export type Db = NodePgDatabase<typeof schema>;

export type Tx = Parameters<Parameters<Db["transaction"]>[0]>[0];

// dev ของ Next โหลดโมดูลฝั่ง server ใหม่ทุกครั้งที่แก้ไฟล์ — ฝากไว้บน globalThis ไม่งั้นได้ pool ใหม่เรื่อย ๆ จน connection เต็ม
const globalForDb = globalThis as typeof globalThis & { __ticketDb?: Promise<Db> };

async function init(): Promise<Db> {
  const pool = await connect(databaseUrl());
  await migrate(pool);

  return drizzle(pool, { schema });
}

export function getDb(): Promise<Db> {
  // ล้าง cache ตอน reject ไม่งั้นลองเชื่อมต่อใหม่ไม่ได้เลยจนกว่าจะรีสตาร์ท
  globalForDb.__ticketDb ??= init().catch((error: unknown) => {
    delete globalForDb.__ticketDb;
    throw error;
  });

  return globalForDb.__ticketDb;
}
