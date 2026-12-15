import pg from "pg";

const { Pool, types } = pg;

export type PgPool = pg.Pool;

// ค่าเริ่มต้นของ pg ส่ง NUMERIC กับ BIGINT มาเป็น string — ราคากับจำนวนที่นั่งอยู่ในช่วงที่ number รับไหว
types.setTypeParser(types.builtins.NUMERIC, Number);
types.setTypeParser(types.builtins.INT8, Number);

export async function connect(url: string): Promise<PgPool> {
  const pool = new Pool({
    connectionString: url,
    max: 10,
    idleTimeoutMillis: 5 * 60 * 1000,
    connectionTimeoutMillis: 10_000,
  });

  // ไม่ดัก error ของ idle connection ไว้ Node จะปิดโปรเซสทิ้ง ทั้งที่ pool เปิดตัวใหม่ให้เองได้
  pool.on("error", (error) => console.error("idle client error:", error.message));

  try {
    await pool.query("SELECT 1");
  } catch (error) {
    await pool.end();
    throw new Error("ping database", { cause: error });
  }

  return pool;
}
