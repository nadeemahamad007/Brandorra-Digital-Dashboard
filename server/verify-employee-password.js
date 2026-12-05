import "dotenv/config";
import pg from "pg";
import bcrypt from "bcryptjs";

const { Pool } = pg;

const pool = new Pool({
  host: process.env.DB_HOST,
  port: Number(process.env.DB_PORT || 5432),
  database: process.env.DB_NAME,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  ssl: process.env.DB_SSL === "true"
    ? { rejectUnauthorized: true }
    : false,
});

let password = "";

try {
  const result = await pool.query(
    "SELECT password_hash FROM app_users WHERE user_id = $1",
    [3]
  );

  if (result.rows.length !== 1) {
    throw new Error("Employee account not found.");
  }

  const secureInput = await import("node:readline/promises");
  const rl = secureInput.createInterface({
    input: process.stdin,
    output: process.stdout
  });

  password = await rl.question("Enter employee temporary password: ");
  rl.close();

  const matches = await bcrypt.compare(
    password,
    result.rows[0].password_hash
  );

  console.log(matches ? "RESULT: MATCH" : "RESULT: NO MATCH");
} catch (error) {
  console.error("Verification failed:", error.message);
} finally {
  password = "";
  await pool.end();
}

