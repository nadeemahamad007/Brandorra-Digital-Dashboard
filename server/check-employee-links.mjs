import "dotenv/config";
import pg from "pg";

const pool = new pg.Pool({
  host: process.env.DB_HOST,
  port: Number(process.env.DB_PORT || 5432),
  database: process.env.DB_NAME,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  ssl: process.env.DB_SSL === "true"
});

try {
  const result = await pool.query(
    `SELECT employee_id, full_name, work_email, user_id, employment_status
     FROM employees
     WHERE LOWER(full_name) = ANY($1::text[])
     ORDER BY employee_id`,
    [["moonlight", "nadeem ahamad", "neeha khan", "test employee"]]
  );
  console.table(result.rows);
} catch (error) {
  console.log("DATABASE ERROR:", error.message);
} finally {
  await pool.end();
}
