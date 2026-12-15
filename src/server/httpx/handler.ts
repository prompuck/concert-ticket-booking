import type { NextResponse } from "next/server";
import { z } from "zod";

import { fail } from "./response";

// ตาข่ายรองสุดท้าย — handler ที่ throw จะมาจบที่นี่เป็น JSON แทนที่จะกลายเป็นหน้า error ของ Next
export function route<A extends unknown[]>(
  handler: (...args: A) => Promise<NextResponse>,
): (...args: A) => Promise<NextResponse> {
  return async (...args: A) => {
    try {
      return await handler(...args);
    } catch (error) {
      console.error("unhandled error:", error);
      return fail(500, "INTERNAL_ERROR", "เกิดข้อผิดพลาดภายในระบบ");
    }
  };
}

// req.json() โยน SyntaxError เมื่อ body ไม่ใช่ JSON — แยกออกมาตอบ 400 ไม่ให้ไหลไปเป็น 500
export async function jsonBody(
  req: Request,
): Promise<{ ok: true; value: unknown } | { ok: false }> {
  try {
    return { ok: true, value: await req.json() };
  } catch {
    return { ok: false };
  }
}

// guid() ไม่บังคับ version/variant ตาม RFC แบบ uuid() — id ที่อ่านง่ายใน seed จึงผ่านได้เหมือนที่ PostgreSQL รับ
const guid = z.guid();

export function isId(value: string): boolean {
  return guid.safeParse(value).success;
}
