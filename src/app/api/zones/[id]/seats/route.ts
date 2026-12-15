import { z } from "zod";

import { getDb } from "@/server/database/db";
import { EventRepository } from "@/server/event/repository";
import { route } from "@/server/httpx/handler";
import { fail, ok } from "@/server/httpx/response";

export const dynamic = "force-dynamic";

const guid = z.guid();

export const GET = route(async (_req: Request, ctx: { params: Promise<{ id: string }> }) => {
  const { id: zoneId } = await ctx.params;
  if (!guid.safeParse(zoneId).success) {
    return fail(400, "INVALID_ID", "รหัสโซนไม่ถูกต้อง");
  }

  const repo = new EventRepository(await getDb());
  if (!(await repo.zoneExists(zoneId))) {
    return fail(404, "ZONE_NOT_FOUND", "ไม่พบโซนที่ต้องการ");
  }

  return ok(await repo.listSeats(zoneId));
});
