// ไฟล์นี้ไม่ import zod เพราะ client import ค่าคงที่จากที่นี่ด้วย — schema ของ request อยู่ใน request.ts
export const MAX_SEATS_PER_BOOKING = 8;

export type Booking = {
  id: string;
  bookingCode: string;
  status: string;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  totalAmount: number;
  createdAt: string;
  event: BookedEvent;
  seats: BookedSeat[];
};

export type BookedEvent = {
  id: string;
  title: string;
  artist: string;
  venue: string;
  showAt: string;
};

export type BookedSeat = {
  id: string;
  zoneName: string;
  rowLabel: string;
  seatNumber: number;
  price: number;
};
