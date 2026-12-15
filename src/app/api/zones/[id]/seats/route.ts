import { getDb } from "@/server/database/db";
import { listSeats, zoneExists } from "@/server/event/repository";
import { isId, route } from "@/server/httpx/handler";
import { fail, ok } from "@/server/httpx/response";

export const dynamic = "force-dynamic";

export const GET = route(async (_req: Request, ctx: { params: Promise<{ id: string }> }) => {
  const { id: zoneId } = await ctx.params;
  if (!isId(zoneId)) {
    return fail(400, "INVALID_ID", "รหัสโซนไม่ถูกต้อง");
  }

  const db = await getDb();
  if (!(await zoneExists(db, zoneId))) {
    return fail(404, "ZONE_NOT_FOUND", "ไม่พบโซนที่ต้องการ");
  }

  return ok(await listSeats(db, zoneId));
});
