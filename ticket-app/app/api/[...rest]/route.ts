import { route } from "@/server/httpx/handler";
import { fail } from "@/server/httpx/response";

export const dynamic = "force-dynamic";

// catch-all ท้ายสุด — /api/* ที่ไม่ตรงเส้นไหนเลยต้องได้ JSON ไม่ใช่หน้า 404 ของ Next
const notFound = route(async () => fail(404, "NOT_FOUND", "ไม่พบ endpoint ที่เรียก"));

export const GET = notFound;
export const POST = notFound;
export const PUT = notFound;
export const PATCH = notFound;
export const DELETE = notFound;
export const HEAD = notFound;
export const OPTIONS = notFound;
