import type { ZodError } from "zod";

import { createRequestSchema } from "@/server/booking/model";
import { BookingError, type BookingErrorCode, BookingService } from "@/server/booking/service";
import { getDb } from "@/server/database/db";
import { jsonBody, route } from "@/server/httpx/handler";
import { fail, ok } from "@/server/httpx/response";

export const dynamic = "force-dynamic";

// 409 ไม่ใช่ 400 เพราะข้อมูลถูกต้องแต่สถานการณ์เปลี่ยนไปแล้ว — frontend ต้อง refresh ผังที่นั่งก่อน
const STATUS: Record<BookingErrorCode, [number, string]> = {
  SEAT_TAKEN: [409, "ที่นั่งที่เลือกเพิ่งถูกจองไปแล้ว กรุณาเลือกที่นั่งใหม่"],
  SEAT_NOT_IN_ZONE: [400, "ที่นั่งที่เลือกไม่อยู่ในโซนที่ระบุ"],
  ZONE_MISMATCH: [400, "โซนที่เลือกไม่ได้อยู่ในคอนเสิร์ตนี้"],
};

export const POST = route(async (req: Request) => {
  const body = await jsonBody(req);
  if (!body.ok) {
    return fail(400, "INVALID_REQUEST", "รูปแบบ JSON ไม่ถูกต้อง");
  }

  const parsed = createRequestSchema.safeParse(body.value);
  if (!parsed.success) {
    return fail(400, "INVALID_REQUEST", "ข้อมูลการจองไม่ถูกต้อง", issues(parsed.error));
  }

  const { seatIds } = parsed.data;
  if (new Set(seatIds).size !== seatIds.length) {
    return fail(400, "DUPLICATE_SEAT", "มีที่นั่งซ้ำกันในคำขอจอง");
  }

  const service = new BookingService(await getDb());

  try {
    return ok(await service.create(parsed.data), 201);
  } catch (error) {
    if (!(error instanceof BookingError)) {
      throw error;
    }
    const [status, message] = STATUS[error.code];
    return fail(status, error.code, message);
  }
});

function issues(error: ZodError): Array<{ field: string; message: string }> {
  return error.issues.map((issue) => ({
    field: issue.path.join(".") || "(body)",
    message: issue.message,
  }));
}
