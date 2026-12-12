import { BookingService } from "@/server/booking/service";
import { getDb } from "@/server/database/db";
import { route } from "@/server/httpx/handler";
import { fail, ok } from "@/server/httpx/response";

export const dynamic = "force-dynamic";

export const GET = route(async (_req: Request, ctx: { params: Promise<{ code: string }> }) => {
  const { code } = await ctx.params;

  const booking = await new BookingService(await getDb()).getByCode(code);
  if (!booking) {
    return fail(404, "BOOKING_NOT_FOUND", "ไม่พบรายการจองนี้");
  }

  return ok(booking);
});
