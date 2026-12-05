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
  const columns = await pool.query(`
    SELECT table_name, column_name, data_type, is_nullable, column_default
    FROM information_schema.columns
    WHERE table_name IN ('app_users', 'user_roles', 'employees')
    ORDER BY table_name, ordinal_position
  `);

  const roles = await pool.query(`
    SELECT role_id, role_name FROM roles ORDER BY role_id
  `);

  console.log("TABLE STRUCTURE:");
  console.table(columns.rows);
  console.log("AVAILABLE ROLES:");
  console.table(roles.rows);
} catch (error) {
  console.log("DATABASE ERROR:", error.message);
} finally {
  await pool.end();
}
