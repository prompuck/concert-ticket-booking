// register ทำงานครั้งเดียวตอนโปรเซสขึ้น — ต่อฐานข้อมูลและรัน migration ให้เสร็จก่อนรับ request แรก
// เทียบเท่ากับที่ main.ts ของ Express เคยทำตอน bootstrap
export async function register(): Promise<void> {
  // instrumentation ถูกเรียกทั้งบน edge runtime ด้วย ซึ่งใช้ pg ไม่ได้
  if (process.env.NEXT_RUNTIME !== "nodejs") {
    return;
  }

  const { getDb } = await import("@/server/database/db");

  try {
    await getDb();
    console.log("database ready");
  } catch (error) {
    // ไม่ล้มโปรเซสทิ้ง เพราะ dev server จะรีสตาร์ทวนไม่จบถ้าฐานข้อมูลยังไม่ขึ้น
    // getDb() ล้าง cache ตอน fail ไว้แล้ว request ถัดไปจึงลองต่อใหม่ได้เอง
    console.error("เชื่อมต่อฐานข้อมูลไม่สำเร็จ — ตรวจว่า `docker compose up -d` รันอยู่ และ DATABASE_URL ถูกต้อง");
    console.error(error);
  }
}
