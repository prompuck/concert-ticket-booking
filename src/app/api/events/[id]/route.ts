import { getDb } from "@/server/database/db";
import { getEvent } from "@/server/event/repository";
import { isId, route } from "@/server/httpx/handler";
import { fail, ok } from "@/server/httpx/response";

export const dynamic = "force-dynamic";

export const GET = route(async (_req: Request, ctx: { params: Promise<{ id: string }> }) => {
  const { id } = await ctx.params;
  if (!isId(id)) {
    return fail(400, "INVALID_ID", "รหัสคอนเสิร์ตไม่ถูกต้อง");
  }

  const event = await getEvent(await getDb(), id);
  if (!event) {
    return fail(404, "EVENT_NOT_FOUND", "ไม่พบคอนเสิร์ตที่ต้องการ");
  }

  return ok(event);
});
