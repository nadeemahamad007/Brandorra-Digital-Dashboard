import dotenv from "dotenv"; import { fileURLToPath } from "node:url"; import path from "node:path"; dotenv.config({ path: path.join(path.dirname(fileURLToPath(import.meta.url)), ".env") });
import pg from "pg";

const pool = new pg.Pool({
  host: process.env.DB_HOST,
  port: Number(process.env.DB_PORT),
  database: process.env.DB_NAME,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  ssl: process.env.DB_SSL === "true"
    ? { rejectUnauthorized: false }
    : false,
});

try {
  const result = await pool.query(`
    SELECT table_name, column_name, data_type, is_nullable
    FROM information_schema.columns
    WHERE table_schema = 'public'
      AND (table_name ILIKE '%influenc%' OR table_name ILIKE '%campaign%')
    ORDER BY table_name, ordinal_position
  `);

  console.log("\nINFLUENCER AND CAMPAIGN DATABASE TABLES:");
  console.table(result.rows);

  if (result.rows.length === 0) {
    console.log("No matching tables found.");
  }
} catch (error) {
  console.error("Inspection failed:", error.message);
} finally {
  await pool.end();
}


