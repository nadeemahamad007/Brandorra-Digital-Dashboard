import "dotenv/config";
import pg from "pg";
import bcrypt from "bcryptjs";
import { randomBytes, randomUUID } from "node:crypto";

const pool = new pg.Pool({
  host: process.env.DB_HOST,
  port: Number(process.env.DB_PORT || 5432),
  database: process.env.DB_NAME,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  ssl: process.env.DB_SSL === "true"
});

const email = "nfnfn@gmail.com";
const employeeId = 9;
const actorUserId = 1;
const temporaryPassword = randomBytes(24).toString("base64url");
const client = await pool.connect();

try {
  await client.query("BEGIN");

  // Confirm the acting account is Nadeem's active Owner account.
  const actor = await client.query(`
    SELECT u.user_id
    FROM app_users u
    JOIN user_roles ur ON ur.user_id = u.user_id
    JOIN roles r ON r.role_id = ur.role_id
    WHERE u.user_id = $1
      AND u.is_active = TRUE
      AND lower(u.email) = lower($2)
      AND r.role_name = 'owner'
    FOR UPDATE OF u
  `, [actorUserId, "nadeem.blp.2050@gmail.com"]);

  if (actor.rowCount !== 1) {
    throw new Error("Owner authorization check failed. No changes made.");
  }

  // Lock and validate the existing Moonlight employee record.
  const employee = await client.query(`
    SELECT employee_id, full_name, work_email, user_id, department_id
    FROM employees
    WHERE employee_id = $1
    FOR UPDATE
  `, [employeeId]);

  if (employee.rowCount !== 1) {
    throw new Error("Moonlight employee record not found.");
  }

  const e = employee.rows[0];

  if (
    e.full_name !== "Moonlight" ||
    (e.work_email || "").toLowerCase() !== email ||
    e.user_id !== null
  ) {
    throw new Error("Employee details or account link changed. No changes made.");
  }

  // Do not create a duplicate login.
  const existing = await client.query(`
    SELECT user_id
    FROM app_users
    WHERE lower(email) = lower($1)
    LIMIT 1
  `, [email]);

  if (existing.rowCount > 0) {
    throw new Error("A login already exists for this email. No changes made.");
  }

  const role = await client.query(`
    SELECT role_id
    FROM roles
    WHERE role_name = 'employee'
  `);

  if (role.rowCount !== 1) {
    throw new Error("Employee role is missing or ambiguous.");
  }

  const passwordHash = await bcrypt.hash(temporaryPassword, 12);

  const createdUser = await client.query(`
    INSERT INTO app_users
      (department_id, full_name, email, password_hash,
       is_active, must_change_password)
    VALUES ($1, $2, $3, $4, TRUE, TRUE)
    RETURNING user_id
  `, [e.department_id, e.full_name, email, passwordHash]);

  const newUserId = createdUser.rows[0].user_id;

  await client.query(`
    INSERT INTO user_roles (user_id, role_id, assigned_by)
    VALUES ($1, $2, $3)
  `, [newUserId, role.rows[0].role_id, actorUserId]);

  const linked = await client.query(`
    UPDATE employees
    SET user_id = $1, updated_at = NOW()
    WHERE employee_id = $2 AND user_id IS NULL
    RETURNING employee_id
  `, [newUserId, employeeId]);

  if (linked.rowCount !== 1) {
    throw new Error("Employee account link failed.");
  }

  await client.query(`
    INSERT INTO audit_logs
      (actor_user_id, action, entity_type, entity_id,
       details, ip_address, request_id)
    VALUES ($1, $2, $3, $4, $5::jsonb, NULL, $6)
  `, [
    actorUserId,
    "employee_login_provisioned",
    "employee",
    String(employeeId),
    JSON.stringify({
      targetUserId: newUserId,
      email,
      assignedRole: "employee"
    }),
    randomUUID()
  ]);

  await client.query("COMMIT");

  console.log("\nSUCCESS: Moonlight login provisioned.");
  console.log("Employee ID:", employeeId);
  console.log("New User ID:", newUserId);
  console.log("Login Email:", email);
  console.log("Assigned Role: employee");
  console.log("Must Change Password: YES");
  console.log("\nTEMPORARY PASSWORD (save securely):");
  console.log(temporaryPassword);
  console.log("\nNo existing attendance or leave records were modified.");

} catch (error) {
  await client.query("ROLLBACK");
  console.error("\nPROVISIONING FAILED — transaction rolled back.");
  console.error(error.message);
  process.exitCode = 1;
} finally {
  client.release();
  await pool.end();
}
