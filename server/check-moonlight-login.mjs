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
    `SELECT user_id, full_name, email, is_active
     FROM app_users
     WHERE LOWER(email) = LOWER($1)`,
    ["nfnfn@gmail.com"]
  );
  console.table(result.rows);
} catch (error) {
  console.log("DATABASE ERROR:", error.message);
} finally {
  await pool.end();
}
