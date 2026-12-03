/**
 * Kết nối Postgres (Drizzle ORM + pg Pool).
 *
 * Pool chỉ được tạo khi DATABASE_URL có giá trị; khi chạy `next build`
 * mà chưa có DATABASE_URL thì export một proxy báo lỗi rõ ràng thay vì
 * crash lúc import — build không cần chạm database.
 */
import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import * as schema from "./schema";

const connectionString = process.env.DATABASE_URL;

function createDb() {
  if (!connectionString) {
    // Proxy: mọi thao tác DB đều ném lỗi có hướng dẫn, thay vì lỗi khó hiểu.
    return new Proxy({} as ReturnType<typeof drizzle>, {
      get() {
        throw new Error(
          "DATABASE_URL chưa được cấu hình — copy .env.example thành .env và điền chuỗi kết nối Postgres.",
        );
      },
    });
  }
  const pool = new Pool({ connectionString, max: 10 });
  return drizzle(pool, { schema });
}

export const db = createDb();
export type Database = typeof db;
