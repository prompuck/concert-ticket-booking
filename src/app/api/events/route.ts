import { getDb } from "@/server/database/db";
import { listEvents } from "@/server/event/repository";
import { route } from "@/server/httpx/handler";
import { ok } from "@/server/httpx/response";

// ผังที่นั่งเปลี่ยนตลอดเวลา — กัน Next prerender เส้นนี้ไว้ตอน build
export const dynamic = "force-dynamic";

export const GET = route(async () => ok(await listEvents(await getDb())));
