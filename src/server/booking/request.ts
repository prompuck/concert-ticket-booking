import { z } from "zod";

import { MAX_SEATS_PER_BOOKING } from "./model";

export const createRequestSchema = z.object({
  eventId: z.guid(),
  zoneId: z.guid(),
  seatIds: z.array(z.guid()).min(1).max(MAX_SEATS_PER_BOOKING),
  customerName: z.string().trim().min(2).max(100),
  customerEmail: z.string().trim().pipe(z.email()),
  customerPhone: z.string().trim().regex(/^\d{10}$/, "ต้องเป็นตัวเลข 10 หลัก"),
});

export type CreateRequest = z.infer<typeof createRequestSchema>;
