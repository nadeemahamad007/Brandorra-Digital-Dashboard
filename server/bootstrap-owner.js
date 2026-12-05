
import 'dotenv/config';
import pg from 'pg';
import bcrypt from 'bcryptjs';
import { createInterface } from 'node:readline/promises';
import { stdin, stdout } from 'node:process';

const { Pool } = pg;

const required = [
  'DB_HOST', 'DB_PORT', 'DB_NAME', 'DB_USER',
  'DB_PASSWORD', 'JWT_SECRET',
];

for (const key of required) {
  if (!process.env[key]) {
    throw new Error(`Missing required environment variable: ${key}`);
  }
}

const rl = createInterface({ input: stdin, output: stdout });

function ask(question) {
  return rl.question(question);
}

async function main() {
  const email = (await ask('Owner email: ')).trim().toLowerCase();
  const fullName = (await ask('Owner full name: ')).trim();
  const password = await ask('Create a strong owner password: ');

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new Error('Enter a valid email address.');
  }

  if (!fullName || fullName.length > 150) {
    throw new Error('Full name is required and must be at most 150 characters.');
  }

  if (password.length < 12 || password.length > 72) {
    throw new Error('Use a password between 12 and 72 characters.');
  }

  const pool = new Pool({
    host: process.env.DB_HOST,
    port: Number(process.env.DB_PORT || 5432),
    database: process.env.DB_NAME,
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    ssl: process.env.DB_SSL === 'true'
      ? { rejectUnauthorized: true }
      : false,
  });

  try {
    await pool.query('BEGIN');

    // Only permit bootstrap when there are no application users.
    const countResult = await pool.query(
      'SELECT COUNT(*)::int AS count FROM public.app_users'
    );

    if (countResult.rows[0].count !== 0) {
      throw new Error(
        'Bootstrap refused: app_users is not empty. No changes were made.'
      );
    }

    const roleResult = await pool.query(
      "SELECT role_id FROM public.roles WHERE role_name = 'owner'"
    );

    if (roleResult.rows.length !== 1) {
      throw new Error('Expected exactly one owner role.');
    }

    const passwordHash = await bcrypt.hash(password, 12);

    const userResult = await pool.query(
      `INSERT INTO public.app_users
         (full_name, email, password_hash, is_active)
       VALUES ($1, $2, $3, TRUE)
       RETURNING user_id`,
      [fullName, email, passwordHash]
    );

    const userId = userResult.rows[0].user_id;
    const roleId = roleResult.rows[0].role_id;

    await pool.query(
      `INSERT INTO public.user_roles (user_id, role_id)
       VALUES ($1, $2)`,
      [userId, roleId]
    );

    await pool.query(
      `INSERT INTO public.audit_logs
         (actor_user_id, action, entity_type, entity_id, details)
       VALUES ($1, $2, $3, $4, $5::jsonb)`,
      [
        userId,
        'owner_bootstrap',
        'app_users',
        String(userId),
        JSON.stringify({ role: 'owner', method: 'one_time_local_bootstrap' }),
      ]
    );

    await pool.query('COMMIT');

    console.log(`Owner account created successfully. User ID: ${userId}`);
    console.log('Keep the password private. Do not share it in chat.');
  } catch (error) {
    await pool.query('ROLLBACK');
    throw error;
  } finally {
    await pool.end();
    rl.close();
  }
}

main().catch((error) => {
  console.error('Owner bootstrap failed:', error.message);
  rl.close();
  process.exitCode = 1;
});
