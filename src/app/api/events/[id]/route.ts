import { z } from "zod";

import { getDb } from "@/server/database/db";
import { EventRepository } from "@/server/event/repository";
import { route } from "@/server/httpx/handler";
import { fail, ok } from "@/server/httpx/response";

export const dynamic = "force-dynamic";

// guid() ไม่บังคับ version/variant ตาม RFC แบบ uuid() — id ที่อ่านง่ายใน seed จึงผ่านได้เหมือนที่ PostgreSQL รับ
const guid = z.guid();

export const GET = route(async (_req: Request, ctx: { params: Promise<{ id: string }> }) => {
  const { id } = await ctx.params;
  if (!guid.safeParse(id).success) {
    return fail(400, "INVALID_ID", "รหัสคอนเสิร์ตไม่ถูกต้อง");
  }

  const event = await new EventRepository(await getDb()).getById(id);
  if (!event) {
    return fail(404, "EVENT_NOT_FOUND", "ไม่พบคอนเสิร์ตที่ต้องการ");
  }

  return ok(event);
});
