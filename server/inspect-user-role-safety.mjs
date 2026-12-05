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
  const roles = await pool.query(`
    SELECT role_id, role_name
    FROM roles
    ORDER BY role_id
  `);

  const constraints = await pool.query(`
    SELECT conrelid::regclass::text AS table_name,
           conname AS constraint_name,
           pg_get_constraintdef(oid) AS definition
    FROM pg_constraint
    WHERE conrelid = 'user_roles'::regclass
    ORDER BY conname
  `);

  console.log("ROLES:");
  console.table(roles.rows);
  console.log("USER ROLE CONSTRAINTS:");
  console.table(constraints.rows);
} catch (e) {
  console.log("DATABASE ERROR:", e.message);
} finally {
  await pool.end();
}
