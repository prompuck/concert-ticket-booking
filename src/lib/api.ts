import type { Booking } from "@/server/booking/model";
import type { CreateRequest } from "@/server/booking/request";
import type { Event, EventDetail, Seat } from "@/server/event/model";

// type มาจากฝั่ง server ที่เดียว — export type ถูกลบทิ้งตอน compile ส่วน model.ts ไม่ import zod จึงไม่ลากโค้ด server เข้า browser
export type { Booking, BookedSeat } from "@/server/booking/model";
export { MAX_SEATS_PER_BOOKING } from "@/server/booking/model";
export type { Event, EventDetail, Seat, Zone } from "@/server/event/model";

export class ApiError extends Error {
  constructor(
    public readonly code: string,
    message: string,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  let response: Response;
  try {
    response = await fetch(path, {
      ...init,
      headers: { "Content-Type": "application/json", ...init?.headers },
      cache: "no-store",
    });
  } catch {
    throw new ApiError("NETWORK_ERROR", "เชื่อมต่อเซิร์ฟเวอร์ไม่ได้ กรุณาลองใหม่อีกครั้ง");
  }

  const body = await response.json().catch(() => null);

  if (!response.ok) {
    throw new ApiError(
      body?.error?.code ?? "UNKNOWN_ERROR",
      body?.error?.message ?? "เกิดข้อผิดพลาดที่ไม่คาดคิด",
    );
  }

  return body.data as T;
}

export const api = {
  listEvents: () => request<Event[]>("/api/events"),
  getEvent: (id: string) => request<EventDetail>(`/api/events/${id}`),
  listSeats: (zoneId: string) => request<Seat[]>(`/api/zones/${zoneId}/seats`),
  getBooking: (code: string) => request<Booking>(`/api/bookings/${code}`),
  createBooking: (payload: CreateRequest) =>
    request<Booking>("/api/bookings", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
};
