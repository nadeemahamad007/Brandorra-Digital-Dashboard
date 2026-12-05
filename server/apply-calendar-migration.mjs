import "dotenv/config";
import fs from "node:fs/promises";
import pg from "pg";

const pool = new pg.Pool({
  host: process.env.DB_HOST,
  port: Number(process.env.DB_PORT || 5432),
  database: process.env.DB_NAME,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  ssl: process.env.DB_SSL === "true"
    ? { rejectUnauthorized: false }
    : undefined
});

const client = await pool.connect();

try {
  const sql = (await fs.readFile("./migrations/011_content_calendar.sql", "utf8"))
    .replace(/^\uFEFF/, "")
    .replace(/^\s*BEGIN\s*;/i, "")
    .replace(/;\s*COMMIT\s*;\s*$/i, "");

  const statements = sql.split(";").map(s => s.trim()).filter(Boolean);

  await client.query("BEGIN");

  for (let i = 0; i < statements.length; i++) {
    try {
      await client.query(statements[i]);
      console.log(`Executed statement ${i + 1}/${statements.length}`);
    } catch (error) {
      throw new Error(`Statement ${i + 1} failed: ${error.message}`);
    }
  }

  await client.query("COMMIT");
  console.log("SUCCESS: Content Calendar migration applied.");
} catch (error) {
  await client.query("ROLLBACK");
  console.error("MIGRATION FAILED:", error.message);
  process.exitCode = 1;
} finally {
  client.release();
  await pool.end();
}
