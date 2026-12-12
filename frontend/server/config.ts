// Next โหลด .env ให้เองตั้งแต่ก่อน boot จึงอ่านจาก process.env ได้ตรง ๆ ไม่ต้องใช้ dotenv
export function databaseUrl(): string {
  return (
    process.env.DATABASE_URL ||
    "postgres://ticket:ticket@localhost:5434/ticket_booking?sslmode=disable"
  );
}
