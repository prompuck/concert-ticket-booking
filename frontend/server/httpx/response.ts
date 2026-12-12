import { NextResponse } from "next/server";

export function ok<T>(data: T, status = 200): NextResponse {
  return NextResponse.json({ data }, { status });
}

// error ทุกเส้นหน้าตาเดียวกัน และมี code ติดมาเสมอ เพราะ frontend ควรตัดสินใจจากรหัส ไม่ใช่ข้อความ
// details ที่เป็น undefined จะหายไปเองตอน serialize
export function fail(
  status: number,
  code: string,
  message: string,
  details?: unknown,
): NextResponse {
  return NextResponse.json({ error: { code, message, details } }, { status });
}
