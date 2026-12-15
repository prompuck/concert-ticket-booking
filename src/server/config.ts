export function databaseUrl(): string {
  return (
    process.env.DATABASE_URL ||
    "postgres://ticket:ticket@localhost:5434/ticket_booking?sslmode=disable"
  );
}
