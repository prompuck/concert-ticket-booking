import { sql } from "drizzle-orm";
import { NextResponse } from "next/server";

import { getDb } from "@/server/database/db";

export const dynamic = "force-dynamic";

export async function GET(): Promise<NextResponse> {
  try {
    const db = await getDb();
    await db.execute(sql`select 1`);
    return NextResponse.json({ status: "ok" });
  } catch {
    return NextResponse.json({ status: "down" }, { status: 503 });
  }
}
