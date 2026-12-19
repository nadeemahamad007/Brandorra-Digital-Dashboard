

import 'dotenv/config';
import { registerResumeRoutes } from './resumes.routes.js';
import express from 'express';

import { registerDepartmentRoutes } from './departments.routes.js';
import { registerCandidateRoutes } from './candidates.routes.js';
import { registerInfluencerRoutes } from './influencers.routes.js';
import { registerAttendanceRoutes } from './attendance.routes.js';
import { registerLeaveRoutes } from './leave.routes.js';
import { registerCsvRoutes } from './csv.routes.js';
import { registerProjectRoutes } from './projects.routes.js';
import { registerProjectTaskRoutes } from './project-tasks.routes.js';
import { registerCampaignRoutes } from './campaigns.routes.js';
import { registerContentCalendarRoutes } from './content-calendar.routes.js';
import { registerPayrollRoutes } from './payroll.routes.js';
import { registerNotificationRoutes } from './notifications.routes.js';
import { registerIfscRoutes } from './ifsc.routes.js';
import { registerOwnerConsoleRoutes } from './owner.routes.js';
import cors from 'cors';

import helmet from 'helmet';

import pg from 'pg';

import bcrypt from 'bcryptjs';

import jwt from 'jsonwebtoken';

import { randomBytes, randomUUID } from 'node:crypto';

import rateLimit, { ipKeyGenerator } from 'express-rate-limit';



const { Pool } = pg;

const app = express();

const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  keyGenerator: (req) => {
    const email = typeof req.body?.email === "string"
      ? req.body.email.trim().toLowerCase()
      : "invalid-email";
    return `${ipKeyGenerator(req.ip)}:${email}`;
  },
  skipSuccessfulRequests: true,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    error: "Too many login attempts for this account from this IP. Please try again in 15 minutes.",
  },
});

const loginIpLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 50,
  skipSuccessfulRequests: true,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    error: "Too many login attempts from this IP. Please try again in 15 minutes.",
  },
});

const changePasswordLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 5,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    error: 'Too many password change attempts. Please try again in 15 minutes.',
  },
});

const employeePasswordResetLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 5,
  keyGenerator: (req) => `${ipKeyGenerator(req.ip)}:${req.params.id}`,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    error: 'Too many reset attempts for this employee from this IP. Please try again in 15 minutes.',
  },
});

const employeePasswordResetIpLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    error: 'Too many employee password reset requests from this IP. Please try again in 15 minutes.',
  },
});

const port = Number(process.env.PORT || 4000);

const allowedOrigin =

  process.env.FRONTEND_ORIGIN || 'http://localhost:5173';



const requiredDbValues = [

  'DB_HOST',

  'DB_PORT',

  'DB_NAME',

  'DB_USER',

  'DB_PASSWORD',

];



const missingDbValues = requiredDbValues.filter(

  (key) => !process.env[key]

);



const jwtSecret = process.env.JWT_SECRET;



if (!jwtSecret || jwtSecret.length < 32) {

  throw new Error('JWT_SECRET must be configured with at least 32 characters.');

}



app.disable('x-powered-by');

app.use(helmet());

app.use(cors({
  origin: [
    'http://localhost:5173',
    'http://127.0.0.1:5173',
    'http://localhost:5174',
    'http://127.0.0.1:5174',
    allowedOrigin
  ]
}));

app.use(express.json({ limit: '1mb' }));
// Attach a unique ID to each request for audit correlation.
app.use((req, res, next) => {

  req.requestId = randomUUID();

  res.setHeader('X-Request-ID', req.requestId);

  next();

});



let pool = null;



if (missingDbValues.length === 0) {

  pool = new Pool({

    host: process.env.DB_HOST,

    port: Number(process.env.DB_PORT || 5432),

    database: process.env.DB_NAME,

    user: process.env.DB_USER,

    password: process.env.DB_PASSWORD,

    ssl: process.env.DB_SSL === 'true'

      ? { rejectUnauthorized: true }

      : false,

    max: 10,

    idleTimeoutMillis: 30_000,

    connectionTimeoutMillis: 5_000,

  });



  pool.on('error', (error) => {

    console.error('Unexpected idle PostgreSQL client error:', error.message);

  });

}



function requireDatabase(req, res, next) {

  if (!pool) {

    return res.status(503).json({

      error: 'Database is not configured',

      requestId: req.requestId,

    });

  }

  next();

}



async function writeAudit({

  actorUserId = null,

  action,

  entityType = 'authentication',

  entityId = null,
  details = {},

  ipAddress = null,

  requestId,

}) {

  if (!pool) return;



  try {

    await pool.query(

      `INSERT INTO audit_logs

        (actor_user_id, action, entity_type, entity_id, details, ip_address, request_id)

       VALUES ($1, $2, $3, $4, $5::jsonb, $6::inet, $7)`,

      [

        actorUserId,

        action,

        entityType,

        entityId,

        JSON.stringify(details),

        ipAddress,

        requestId,

      ]

    );

  } catch (error) {
// Never log passwords, tokens, or database credentials.
    console.error('Audit write failed:', error.message);

  }

}



function getClientIp(req) {
// Do not trust forwarded IP headers unless a trusted proxy is configured.
  return req.socket.remoteAddress || null;

}
// Existing health endpoints.
app.get('/api/health', (_req, res) => {

  res.json({ service: 'brandorra-dashboard-api', status: 'ok' });

});



app.get('/api/health/db', requireDatabase, async (req, res) => {

  try {

    const result = await pool.query(

      'SELECT current_database() AS database, NOW() AS checked_at'

    );

    res.json({ status: 'connected', ...result.rows[0] });

  } catch (error) {

    console.error('Database health check failed:', error.message);

    res.status(503).json({

      status: 'disconnected',

      requestId: req.requestId,

    });

  }

});
// Login: email + password; never return password hashes.
app.post(

  '/api/auth/login',

  loginIpLimiter,

  loginLimiter,

  requireDatabase,

  async (req, res) => {

  const email =

    typeof req.body?.email === 'string'

      ? req.body.email.trim().toLowerCase()

      : '';



  const password =

    typeof req.body?.password === 'string'

      ? req.body.password

      : '';



  if (!email || !password || password.length > 1024) {

    return res.status(400).json({

      error: 'Email and password are required',

      requestId: req.requestId,

    });

  }



  try {

    const result = await pool.query(

      `SELECT user_id, full_name, email, password_hash, is_active,
        token_version, must_change_password
        FROM app_users
        WHERE lower(email) = $1
        LIMIT 1`,

      [email]

    );



    const user = result.rows[0];

    const passwordMatches = user

      ? await bcrypt.compare(password, user.password_hash)

      : false;



    if (!user || !passwordMatches || !user.is_active) {

      await writeAudit({

        actorUserId: user?.user_id ?? null,

        action: 'login_failed',

        details: { reason: 'invalid_credentials_or_inactive_account' },

        ipAddress: getClientIp(req),

        requestId: req.requestId,

      });



      return res.status(401).json({

        error: 'Invalid email or password',

        requestId: req.requestId,

      });

    }



    const roleResult = await pool.query(

      `SELECT DISTINCT r.role_name

       FROM user_roles ur

       JOIN roles r ON r.role_id = ur.role_id

       WHERE ur.user_id = $1`,

      [user.user_id]

    );



    if (roleResult.rows.length === 0) {

      return res.status(403).json({

        error: 'No role is assigned to this account',

        requestId: req.requestId,

      });

    }



    await pool.query(

      'UPDATE app_users SET last_login_at = NOW(), updated_at = NOW() WHERE user_id = $1',

      [user.user_id]

    );



    const token = jwt.sign(

      {
  sub: String(user.user_id),
  tokenVersion: user.token_version
},

      jwtSecret,

      { algorithm: 'HS256', expiresIn: '1h' }

    );



    await writeAudit({

      actorUserId: user.user_id,

      action: 'login_success',

      details: { roles: roleResult.rows.map((row) => row.role_name) },

      ipAddress: getClientIp(req),

      requestId: req.requestId,

    });



    res.json({

      token,

      expiresIn: 3600,

      user: {

  id: user.user_id,

  fullName: user.full_name,

  email: user.email,

  roles: roleResult.rows.map((row) => row.role_name),

  mustChangePassword: user.must_change_password,

  },

    });

  } catch (error) {

    console.error('Login failed:', error.message);

    res.status(500).json({

      error: 'Unable to complete login',

      requestId: req.requestId,

    });

  }

});
// Verify token and re-check account status in the database.
async function requireAuth(req, res, next) {

  const authorization = req.headers.authorization || '';

  const match = authorization.match(/^Bearer\s+(.+)$/i);



  if (!match) {

    return res.status(401).json({ error: 'Authentication required' });

  }



  try {

    const payload = jwt.verify(match[1], jwtSecret, {

      algorithms: ['HS256'],

    });



    if (typeof payload.sub !== 'string' || !/^\d+$/.test(payload.sub)) {
  return res.status(401).json({ error: 'Invalid token' });
}

if (!Number.isSafeInteger(payload.tokenVersion) || payload.tokenVersion < 0) {
  return res.status(401).json({ error: 'Invalid token' });
}



    const result = await pool.query(

      `SELECT user_id, full_name, email, token_version,
        must_change_password
        FROM app_users
        WHERE user_id = $1 AND is_active = TRUE`,

      [payload.sub]

    );



    if (result.rows.length === 0) {
  return res.status(401).json({ error: 'Account unavailable' });
}

if (payload.tokenVersion !== result.rows[0].token_version) {
  return res.status(401).json({
    error: 'Session expired. Please log in again.'
  });
}

req.user = result.rows[0];



    req.user = result.rows[0];

// Restrict accounts using temporary passwords.
const passwordChangeAllowedPaths = [
  '/api/auth/change-password',
  '/api/auth/me',
];

if (
  req.user.must_change_password &&
  !passwordChangeAllowedPaths.includes(req.path)
) {
  return res.status(403).json({
    error: 'You must change your temporary password before accessing this resource.',
    code: 'PASSWORD_CHANGE_REQUIRED',
    requestId: req.requestId,
  });
}

next();

  } catch (error) {

    if (error.name === 'JsonWebTokenError' ||

        error.name === 'TokenExpiredError' ||

        error.name === 'NotBeforeError') {

      return res.status(401).json({ error: 'Invalid or expired token' });

    }



    console.error('Authentication check failed:', error.message);

    res.status(500).json({ error: 'Authentication check failed' });

  }

}
// Load current permissions from PostgreSQL; do not trust client-supplied roles.
async function getUserPermissions(userId) {

  const result = await pool.query(

    `SELECT DISTINCT p.permission_key

     FROM user_roles ur

     JOIN role_permissions rp ON rp.role_id = ur.role_id

     JOIN permissions p ON p.permission_id = rp.permission_id

     WHERE ur.user_id = $1

     ORDER BY p.permission_key`,

    [userId]

  );



  return result.rows.map((row) => row.permission_key);

}



async function getUserRoles(userId) {
  const result = await pool.query(
    `SELECT DISTINCT r.role_name
     FROM user_roles ur
     JOIN roles r ON r.role_id = ur.role_id
     WHERE ur.user_id = $1
     ORDER BY r.role_name`,
    [userId]
  );

  return result.rows.map((row) => row.role_name);
}

async function getManagerDepartmentId(userId) {
  const result = await pool.query(
    `SELECT department_id
     FROM employees
     WHERE user_id = $1
     LIMIT 1`,
    [userId]
  );

  if (result.rowCount !== 1 || result.rows[0].department_id === null) {
    return null;
  }

  return result.rows[0].department_id;
}

function requirePermission(permissionKey) {

  return async (req, res, next) => {

    try {

      const permissions = await getUserPermissions(req.user.user_id);



      if (!permissions.includes(permissionKey)) {

        return res.status(403).json({ error: 'Permission denied' });

      }



      req.permissions = permissions;

      next();

    } catch (error) {

      console.error('Permission check failed:', error.message);

      res.status(500).json({ error: 'Permission check failed' });

    }

  };

}





// Owner management.
// Only a currently active owner can manage owner assignments.
// Role changes and audit records are committed in one transaction.




async function requireOwner(req, res, next) {

  try {

    const result = await pool.query(

      `SELECT 1

       FROM user_roles ur

       JOIN roles r ON r.role_id = ur.role_id

       WHERE ur.user_id = $1

         AND r.role_name = 'owner'

       LIMIT 1`,

      [req.user.user_id]

    );



    if (result.rowCount === 0) {

      return res.status(403).json({

        error: 'Owner role required',

        requestId: req.requestId,

      });

    }



    next();

  } catch (error) {

    console.error('Owner authorization failed:', error.message);

    res.status(500).json({ error: 'Authorization check failed' });

  }

}



async function requirePrimaryOwner(req, res, next) {
  try {
    const result = await pool.query(
      `SELECT 1
       FROM app_users
       WHERE user_id = $1
         AND user_id = 2
         AND LOWER(TRIM(email)) = 'digitalbrandorra@gmail.com'
         AND is_active = TRUE
       LIMIT 1`,
      [req.user.user_id]
    );

    if (result.rowCount !== 1) {
      return res.status(403).json({
        error: 'Only the active Primary Owner can manage Owner accounts.',
        requestId: req.requestId,
      });
    }

    return next();
  } catch (error) {
    console.error('Primary Owner authorization failed:', error.message);
    return res.status(500).json({
      error: 'Primary Owner authorization check failed.',
      requestId: req.requestId,
    });
  }
}
async function writeAuditTransaction(client, {

  actorUserId,

  action,

  entityType,

  entityId,

  details,

  ipAddress,

  requestId,

}) {

  await client.query(

    `INSERT INTO audit_logs

      (actor_user_id, action, entity_type, entity_id,

       details, ip_address, request_id)

     VALUES ($1, $2, $3, $4, $5::jsonb, $6::inet, $7)`,

    [

      actorUserId,

      action,

      entityType,

      String(entityId),

      JSON.stringify(details),

      ipAddress,

      requestId,

    ]

  );

}

async function requireOwnerOrHR(req, res, next) {
  try {
    const result = await pool.query(
      `SELECT 1
       FROM user_roles ur
       JOIN roles r ON r.role_id = ur.role_id
       WHERE ur.user_id = $1
         AND r.role_name IN ('owner', 'hr')
       LIMIT 1`,
      [req.user.user_id]
    );

    if (result.rowCount === 0) {
      return res.status(403).json({
        error: 'Owner or HR role required',
        requestId: req.requestId,
      });
    }

    next();
  } catch (error) {
    console.error('Employee deletion authorization failed:', error.message);

    return res.status(500).json({
      error: 'Authorization check failed',
      requestId: req.requestId,
    });
  }
}


// List active owners.
app.get(

  '/api/owners',

  requireDatabase,

  requireAuth,

  requireOwner,

  async (req, res) => {

    try {

      const result = await pool.query(

        `SELECT u.user_id, u.full_name, u.email, u.created_at

         FROM app_users u

         JOIN user_roles ur ON ur.user_id = u.user_id

         JOIN roles r ON r.role_id = ur.role_id

         WHERE r.role_name = 'owner'

           AND u.is_active = TRUE

         ORDER BY u.user_id`

      );



      res.json({ owners: result.rows });

    } catch (error) {

      console.error('Owner list failed:', error.message);

      res.status(500).json({ error: 'Unable to list owners' });

    }

  }

);
// Promote an existing account to owner.
app.post(

  '/api/users/:id/promote-owner',

  requireDatabase,

  requireAuth,

  requirePrimaryOwner,

  async (req, res) => {

    const targetId = req.params.id;



    if (!/^[1-9]\d*$/.test(targetId)) {

  return res.status(400).json({ error: 'Invalid user ID' });

}



    const client = await pool.connect();



    try {

      await client.query('BEGIN');

            const primaryOwner = await client.query(
        `SELECT user_id
         FROM app_users
         WHERE user_id = $1
           AND LOWER(TRIM(email)) = 'digitalbrandorra@gmail.com'
           AND is_active = TRUE
         FOR UPDATE`,
        [req.user.user_id]
      );

      if (primaryOwner.rowCount !== 1) {
        await client.query('ROLLBACK');
        return res.status(403).json({
          error: 'Only the primary Owner can promote users to Owner.',
        });
      }

// Lock the target account while checking and assigning its role.
      const target = await client.query(

        `SELECT user_id, full_name, email, is_active

         FROM app_users

         WHERE user_id = $1

         FOR UPDATE`,

        [targetId]

      );



      if (target.rowCount === 0) {

        await client.query('ROLLBACK');

        return res.status(404).json({ error: 'User not found' });

      }



      if (!target.rows[0].is_active) {

        await client.query('ROLLBACK');

        return res.status(409).json({

          error: 'Cannot promote an inactive account',

        });

      }



      const ownerRole = await client.query(

        `SELECT role_id

         FROM roles

         WHERE role_name = 'owner'`

      );



      if (ownerRole.rowCount !== 1) {

        throw new Error('Expected exactly one owner role');

      }



      const roleId = ownerRole.rows[0].role_id;



      const existing = await client.query(

        `SELECT 1 FROM user_roles

         WHERE user_id = $1 AND role_id = $2`,

        [targetId, roleId]

      );



      if (existing.rowCount > 0) {

        await client.query('COMMIT');

        return res.json({

          message: 'User already has the owner role',

          user: target.rows[0],

        });

      }



      await client.query(

        `INSERT INTO user_roles (user_id, role_id, assigned_by)

         VALUES ($1, $2, $3)`,

        [targetId, roleId, req.user.user_id]

      );



      await writeAuditTransaction(client, {

        actorUserId: req.user.user_id,

        action: 'owner_role_granted',

        entityType: 'user',

        entityId: targetId,

        details: {

          targetEmail: target.rows[0].email,

          role: 'owner',

        },

        ipAddress: getClientIp(req),

        requestId: req.requestId,

      });



      await client.query('COMMIT');



      res.status(200).json({

        message: 'Owner role assigned successfully',

        user: target.rows[0],

      });

    } catch (error) {

      await client.query('ROLLBACK').catch(() => {});

      console.error('Owner promotion failed:', error.message);

      res.status(500).json({

        error: 'Unable to promote user',

        requestId: req.requestId,

      });

    } finally {

      client.release();

    }

  }

);
// Create a new owner account.
app.post(

  '/api/owners',

  requireDatabase,

  requireAuth,

  requirePrimaryOwner,

  async (req, res) => {

    const fullName =

      typeof req.body?.fullName === 'string'

        ? req.body.fullName.trim()

        : '';



    const email =

      typeof req.body?.email === 'string'

        ? req.body.email.trim().toLowerCase()

        : '';



    const password =

      typeof req.body?.password === 'string'

        ? req.body.password

        : '';



    if (

      fullName.length < 2 ||

      fullName.length > 150 ||

      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ||

      email.length > 254 ||

      password.length < 12 ||

      password.length > 1024

    ) {

      return res.status(400).json({

        error:

          'Provide a valid name, email, and password of 12-1024 characters',

      });

    }



    const client = await pool.connect();



    try {

      await client.query('BEGIN');
// Prevent concurrent requests from creating duplicate accounts.
      await client.query(

        'SELECT pg_advisory_xact_lock(hashtext($1))',

        [email]

      );



      const duplicate = await client.query(

        `SELECT 1 FROM app_users WHERE lower(email) = $1`,

        [email]

      );



      if (duplicate.rowCount > 0) {

        await client.query('ROLLBACK');

        return res.status(409).json({

          error: 'An account with this email already exists',

        });

      }



      const roleResult = await client.query(

        `SELECT role_id FROM roles WHERE role_name = 'owner'`

      );



      if (roleResult.rowCount !== 1) {

        throw new Error('Expected exactly one owner role');

      }



      const passwordHash = await bcrypt.hash(password, 12);



      const inserted = await client.query(

        `INSERT INTO app_users

           (full_name, email, password_hash, is_active)

         VALUES ($1, $2, $3, TRUE)

         RETURNING user_id, full_name, email, is_active, created_at`,

        [fullName, email, passwordHash]

      );



      const newUser = inserted.rows[0];



      await client.query(

        `INSERT INTO user_roles (user_id, role_id, assigned_by)

         VALUES ($1, $2, $3)`,

        [newUser.user_id, roleResult.rows[0].role_id, req.user.user_id]

      );



      await writeAuditTransaction(client, {

        actorUserId: req.user.user_id,

        action: 'owner_account_created',

        entityType: 'user',

        entityId: newUser.user_id,

        details: { targetEmail: email, role: 'owner' },

        ipAddress: getClientIp(req),

        requestId: req.requestId,

      });



      await client.query('COMMIT');



      res.status(201).json({

        message: 'Owner account created successfully',

        user: newUser,

      });

    } catch (error) {

      await client.query('ROLLBACK').catch(() => {});



      if (error.code === '23505') {

        return res.status(409).json({

          error: 'An account with this email already exists',

        });

      }



      console.error('Owner creation failed:', error.message);

      res.status(500).json({

        error: 'Unable to create owner account',

        requestId: req.requestId,

      });

    } finally {

      client.release();

    }

  }

);


// Deactivate an additional owner account securely.
app.delete(
  '/api/owners/:id',
  requireDatabase,
  requireAuth,
  requirePrimaryOwner,
  async (req, res) => {
    const { id } = req.params;

    if (!isPositiveIntegerString(id)) {
      return res.status(400).json({ error: 'Invalid owner ID.' });
    }

    if (String(req.user.user_id) === String(id)) {
      return res.status(403).json({
        error: 'You cannot deactivate your own account.',
      });
    }

    let client;

    try {
      client = await pool.connect();
      await client.query('BEGIN');

      const result = await client.query(
        `SELECT u.user_id, u.full_name, u.email, u.is_active
         FROM app_users u
         JOIN user_roles ur ON ur.user_id = u.user_id
         JOIN roles r ON r.role_id = ur.role_id
         WHERE u.user_id = $1
           AND r.role_name = 'owner'
         FOR UPDATE OF u`,
        [id]
      );

      if (result.rowCount !== 1) {
        await client.query('ROLLBACK');
        return res.status(404).json({ error: 'Owner account not found.' });
      }

      const target = result.rows[0];

      if (target.email.toLowerCase() === 'digitalbrandorra@gmail.com') {
        await client.query('ROLLBACK');
        return res.status(403).json({
          error: 'The protected primary Owner account cannot be deactivated.',
        });
      }

      if (!target.is_active) {
        await client.query('ROLLBACK');
        return res.status(409).json({
          error: 'Owner account is already inactive.',
        });
      }

      await client.query(
        `UPDATE app_users
         SET is_active = FALSE,
             token_version = token_version + 1,
             updated_at = NOW()
         WHERE user_id = $1`,
        [id]
      );

      await writeAuditTransaction(client, {
        actorUserId: req.user.user_id,
        action: 'owner_account_deactivated',
        entityType: 'user',
        entityId: target.user_id,
        details: {
          targetName: target.full_name,
          targetEmail: target.email,
        },
        ipAddress: getClientIp(req),
        requestId: req.requestId,
      });

      await client.query('COMMIT');

      return res.json({
        message: 'Owner account deactivated successfully.',
      });
    } catch (error) {
      await client?.query('ROLLBACK').catch(() => {});

      console.error('Owner deactivation failed:', error.message);

      return res.status(500).json({
        error: 'Unable to deactivate Owner account.',
        requestId: req.requestId,
      });
    } finally {
      client?.release();
    }
  }
);


// Change password for the authenticated user.
app.post(
  '/api/auth/change-password',
  requireDatabase,
  requireAuth,
  changePasswordLimiter,
  async (req, res) => {
    const currentPassword =
      typeof req.body?.currentPassword === 'string'
        ? req.body.currentPassword
        : '';

    const newPassword =
      typeof req.body?.newPassword === 'string'
        ? req.body.newPassword
        : '';

    if (
      !currentPassword ||
      currentPassword.length > 1024 ||
      newPassword.length < 12 ||
      newPassword.length > 1024
    ) {
      return res.status(400).json({
        error: 'Current password is required. New password must be between 12 and 1024 characters.',
        requestId: req.requestId,
      });
    }

    const client = await pool.connect();
    let transactionStarted = false;

    try {
      await client.query('BEGIN');
      transactionStarted = true;

      const accountResult = await client.query(
        `SELECT user_id, password_hash
         FROM app_users
         WHERE user_id = $1
           AND is_active = TRUE
         FOR UPDATE`,
        [req.user.user_id]
      );

      if (accountResult.rowCount !== 1) {
        await client.query('ROLLBACK');
        transactionStarted = false;

        return res.status(401).json({
          error: 'Account unavailable',
          requestId: req.requestId,
        });
      }

      const account = accountResult.rows[0];

      const currentPasswordMatches = await bcrypt.compare(
        currentPassword,
        account.password_hash
      );

      if (!currentPasswordMatches) {
        await client.query('ROLLBACK');
        transactionStarted = false;

        return res.status(400).json({
          error: 'Current password is incorrect',
          requestId: req.requestId,
        });
      }

      const samePassword = await bcrypt.compare(
        newPassword,
        account.password_hash
      );

      if (samePassword) {
        await client.query('ROLLBACK');
        transactionStarted = false;

        return res.status(400).json({
          error: 'New password must be different from the current password',
          requestId: req.requestId,
        });
      }

      const newPasswordHash = await bcrypt.hash(newPassword, 12);

      await client.query(
        `UPDATE app_users
         SET password_hash = $1,
             token_version = token_version + 1,
             password_changed_at = NOW(),
             must_change_password = FALSE,
             updated_at = NOW()
         WHERE user_id = $2`,
        [newPasswordHash, req.user.user_id]
      );

      await writeAuditTransaction(client, {
        actorUserId: req.user.user_id,
        action: 'password_changed',
        entityType: 'user',
        entityId: req.user.user_id,
        details: {
          method: 'self_service',
        },
        ipAddress: getClientIp(req),
        requestId: req.requestId,
      });

      await client.query('COMMIT');
      transactionStarted = false;

      return res.json({
        message: 'Password changed successfully. Please log in again.',
        requiresLogin: true,
      });
    } catch (error) {
      if (transactionStarted) {
        await client.query('ROLLBACK').catch(() => {});
      }

      console.error('Password change failed:', error.message);

      return res.status(500).json({
        error: 'Unable to change password',
        requestId: req.requestId,
      });
    } finally {
      client.release();
    }
  }
);


// Authenticated profile and permissions.
app.get('/api/auth/me', requireDatabase, requireAuth, async (req, res) => {

  try {

    const roleResult = await pool.query(

      `SELECT DISTINCT r.role_name

       FROM user_roles ur

       JOIN roles r ON r.role_id = ur.role_id

       WHERE ur.user_id = $1`,

      [req.user.user_id]

    );



    const permissions = await getUserPermissions(req.user.user_id);



    res.json({

      user: {

        id: req.user.user_id,

        fullName: req.user.full_name,

        email: req.user.email,

        roles: roleResult.rows.map((row) => row.role_name),
        
        mustChangePassword: req.user.must_change_password,
        
        permissions,

      },

    });

  } catch (error) {

    console.error('Profile lookup failed:', error.message);

    res.status(500).json({ error: 'Unable to load profile' });

  }

});





app.get(

  '/api/employees/me',

  requireDatabase,

  requireAuth,

  async (req, res, next) => {

    try {

      const result = await pool.query(

        `SELECT

           e.employee_id,

           e.employee_code,

           e.full_name,

           e.work_email,

           e.phone,

           e.job_title,

           e.employment_type,

           e.joining_date,

           e.employment_status,

           e.department_id,

           d.department_name

         FROM employees e

         LEFT JOIN departments d

           ON d.department_id = e.department_id

         WHERE e.user_id = $1

         LIMIT 1`,

        [req.user.user_id]

      );



      if (result.rows.length === 0) {

        return res.status(404).json({

          error: 'Employee profile not found'

        });

      }



      return res.json({

        employee: result.rows[0]

      });

    } catch (error) {

      return next(error);

    }

  }

);
// This endpoint proves the permission middleware works.// It exposes no business or candidate records.
app.get(

  '/api/auth/permission-check',

  requireDatabase,

  requireAuth,

  requirePermission('dashboard.view'),

  (_req, res) => res.json({ allowed: true, permission: 'dashboard.view' })

);





// Employees API






const employeeStatuses = new Set([

  'active',

  'on_leave',

  'resigned',

  'terminated',

]);



const employeeTypes = new Set([

  'full_time',

  'part_time',

  'contract',

  'intern',

]);



const employeeColumns = [

  'user_id',

  'department_id',

  'employee_code',

  'full_name',

  'work_email',

  'phone',

  'job_title',

  'employment_type',

  'joining_date',

  'employment_status',

  'gender',

  'pan_number',

  'esic_number',

  'uan_number',

  'work_location',

  'leaving_date',

  'bank_account_holder_name',

  'bank_name',

  'bank_account_number',

  'bank_ifsc_code',

  'bank_branch',

];



function isPositiveIntegerString(value) {

  return (

    (typeof value === 'string' || typeof value === 'number') &&

    /^[1-9]\d*$/.test(String(value))

  );

}



function optionalText(value, maxLength, fieldName) {

  if (value === undefined || value === null || value === '') {

    return { value: null };

  }



  if (typeof value !== 'string' || value.trim().length > maxLength) {

    return { error: `${fieldName} must be a string of at most ${maxLength} characters` };

  }



  return { value: value.trim() };

}



function validDate(value) {

  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {

    return false;

  }



  const date = new Date(`${value}T00:00:00.000Z`);

  return !Number.isNaN(date.getTime()) &&

    date.toISOString().slice(0, 10) === value;

}
// List employees with pagination and optional filters.
app.get(

  '/api/employees',

  requireDatabase,

  requireAuth,

  requirePermission('employees.view'),

  async (req, res) => {

    const page = req.query.page === undefined ? 1 : Number(req.query.page);

    const limit = req.query.limit === undefined ? 20 : Number(req.query.limit);



    if (

      !Number.isSafeInteger(page) || page < 1 ||

      !Number.isSafeInteger(limit) || limit < 1 || limit > 100

    ) {

      return res.status(400).json({

        error: 'page must be positive; limit must be between 1 and 100',

      });

    }



    const conditions = [];

    const values = [];



    if (req.query.status !== undefined) {

      if (

        typeof req.query.status !== 'string' ||

        !employeeStatuses.has(req.query.status)

      ) {

        return res.status(400).json({ error: 'Invalid employment status' });

      }



      values.push(req.query.status);

      conditions.push(`employment_status = $${values.length}`);

    }



    if (req.query.department_id !== undefined) {

      if (!isPositiveIntegerString(req.query.department_id)) {

        return res.status(400).json({ error: 'Invalid department_id' });

      }



      values.push(String(req.query.department_id));

      conditions.push(`department_id = $${values.length}`);

    }



    try {
      const roles = await getUserRoles(req.user.user_id);

      if (
        roles.includes('manager') &&
        !roles.includes('owner') &&
        !roles.includes('hr')
      ) {
        const departmentId = await getManagerDepartmentId(req.user.user_id);

        if (departmentId === null) {
          return res.status(403).json({
            error: 'Manager department assignment required',
            requestId: req.requestId,
          });
        }

        values.push(departmentId);
        conditions.push(`department_id = $${values.length}`);
      }
    } catch (error) {
      console.error('Employee department authorization failed:', error.message);
      return res.status(500).json({
        error: 'Unable to verify department access',
        requestId: req.requestId,
      });
    }

    const whereClause = conditions.length

      ? `WHERE ${conditions.join(' AND ')}`

      : '';



    const offset = (page - 1) * limit;



    if (!Number.isSafeInteger(offset)) {

      return res.status(400).json({ error: 'Requested page is too large' });

    }



    try {

      const countResult = await pool.query(

        `SELECT COUNT(*)::int AS total

         FROM employees

         ${whereClause}`,

        values

      );



      const listValues = [...values, limit, offset];



      const result = await pool.query(

        `SELECT

           employee_id, user_id, department_id, employee_code,

           full_name, work_email, phone, job_title, employment_type,

           joining_date::text AS joining_date,

           gender, pan_number, esic_number, uan_number, work_location,

           leaving_date::text AS leaving_date,

           bank_account_holder_name, bank_name, bank_account_number,

           bank_ifsc_code, bank_branch,

           employment_status, created_at, updated_at

         FROM employees

         ${whereClause}

         ORDER BY employee_id

         LIMIT $${listValues.length - 1}

         OFFSET $${listValues.length}`,

        listValues

      );



      res.json({

        employees: result.rows,

        pagination: {

          page,

          limit,

          total: countResult.rows[0].total,

          totalPages: Math.ceil(countResult.rows[0].total / limit),

        },

      });

    } catch (error) {

      console.error('Employee list failed:', error.message);

      res.status(500).json({

        error: 'Unable to retrieve employees',

        requestId: req.requestId,

      });

    }

  }

);
// Retrieve one employee by ID.
app.get(

  '/api/employees/:id',

  requireDatabase,

  requireAuth,

  requirePermission('employees.view'),

  async (req, res) => {

    const { id } = req.params;



    if (!isPositiveIntegerString(id)) {

      return res.status(400).json({ error: 'Invalid employee ID' });

    }



    try {

      const roles = await getUserRoles(req.user.user_id);
      let managerDepartmentId = null;

      if (
        roles.includes('manager') &&
        !roles.includes('owner') &&
        !roles.includes('hr')
      ) {
        managerDepartmentId = await getManagerDepartmentId(req.user.user_id);

        if (managerDepartmentId === null) {
          return res.status(403).json({
            error: 'Manager department assignment required',
            requestId: req.requestId,
          });
        }
      }

      const result = await pool.query(

        `SELECT

           employee_id, user_id, department_id, employee_code,

           full_name, work_email, phone, job_title, employment_type,

           joining_date::text AS joining_date,

           gender, pan_number, esic_number, uan_number, work_location,

           leaving_date::text AS leaving_date,

           bank_account_holder_name, bank_name, bank_account_number,

           bank_ifsc_code, bank_branch,

           employment_status, created_at, updated_at

         FROM employees

         WHERE employee_id = $1
           AND ($2::int IS NULL OR department_id = $2)`,

        [id, managerDepartmentId]

      );



      if (result.rowCount === 0) {

        return res.status(404).json({ error: 'Employee not found' });

      }



      res.json({ employee: result.rows[0] });

    } catch (error) {

      console.error('Employee lookup failed:', error.message);

      res.status(500).json({

        error: 'Unable to retrieve employee',

        requestId: req.requestId,

      });

    }

  }

);
// Create an employee.

app.post(
  '/api/employees',
  requireDatabase,
  requireAuth,
  requirePermission('employees.create'),
  async (req, res) => {
    const body = req.body ?? {};

    const fullNameResult = optionalText(
      body.full_name,
      150,
      'full_name'
    );

    if (fullNameResult.error || !fullNameResult.value) {
      return res.status(400).json({
        error: fullNameResult.error || 'full_name is required',
      });
    }

    const valuesByColumn = {};

    for (const field of [
      'employee_code',
      'work_email',
      'phone',
      'job_title',
      'gender',
      'pan_number',
      'esic_number',
      'uan_number',
      'work_location',
      'bank_account_holder_name',
      'bank_name',
      'bank_account_number',
      'bank_ifsc_code',
      'bank_branch',
    ]) {
      const maxLength = field === 'work_email' ? 254 : 150;
      const result = optionalText(body[field], maxLength, field);

      if (result.error) {
        return res.status(400).json({ error: result.error });
      }

      valuesByColumn[field] = result.value;
    }

    if (!valuesByColumn.work_email) {
      return res.status(400).json({
        error: 'A work_email is required to create an employee login.',
      });
    }

    valuesByColumn.work_email =
      valuesByColumn.work_email.toLowerCase();

    if (
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(
        valuesByColumn.work_email
      )
    ) {
      return res.status(400).json({
        error: 'Invalid work_email',
      });
    }

    const departmentId = body.department_id;

    if (
      departmentId !== undefined &&
      departmentId !== null &&
      departmentId !== '' &&
      !isPositiveIntegerString(departmentId)
    ) {
      return res.status(400).json({
        error: 'Invalid department_id',
      });
    }

    valuesByColumn.department_id =
      departmentId ? String(departmentId) : null;

    if (
      body.employment_type &&
      !employeeTypes.has(body.employment_type)
    ) {
      return res.status(400).json({
        error: 'Invalid employment_type',
      });
    }

    if (
      body.employment_status !== undefined &&
      !employeeStatuses.has(body.employment_status)
    ) {
      return res.status(400).json({
        error: 'Invalid employment_status',
      });
    }

    if (
      body.joining_date &&
      !validDate(body.joining_date)
    ) {
      return res.status(400).json({
        error: 'joining_date must be a valid date in YYYY-MM-DD format',
      });
    }

    valuesByColumn.full_name = fullNameResult.value;
    valuesByColumn.employment_type =
      body.employment_type || 'full_time';
    valuesByColumn.employment_status =
      body.employment_status || 'active';
    valuesByColumn.joining_date =
      body.joining_date || null;

    for (const dateField of ['leaving_date']) {
      if (body[dateField] && !validDate(body[dateField])) {
        return res.status(400).json({
          error: `${dateField} must be a valid date in YYYY-MM-DD format`,
        });
      }
      valuesByColumn[dateField] = body[dateField] || null;
    }

    if (valuesByColumn.pan_number) {
      valuesByColumn.pan_number = valuesByColumn.pan_number.toUpperCase();
      if (!/^[A-Z]{5}[0-9]{4}[A-Z]$/.test(valuesByColumn.pan_number)) {
        return res.status(400).json({ error: 'pan_number is not a valid PAN' });
      }
    }

    for (const digitsField of ['uan_number', 'esic_number']) {
      if (valuesByColumn[digitsField]) {
        valuesByColumn[digitsField] = valuesByColumn[digitsField].replace(/\s+/g, '');
        if (!/^\d{6,20}$/.test(valuesByColumn[digitsField])) {
          return res.status(400).json({
            error: `${digitsField} must contain 6 to 20 digits`,
          });
        }
      }
    }

    if (valuesByColumn.bank_account_number) {
      valuesByColumn.bank_account_number =
        valuesByColumn.bank_account_number.replace(/\s+/g, '');

      if (!/^\d{6,34}$/.test(valuesByColumn.bank_account_number)) {
        return res.status(400).json({
          error: 'bank_account_number must contain 6 to 34 digits',
        });
      }
    }

    if (valuesByColumn.bank_ifsc_code) {
      valuesByColumn.bank_ifsc_code =
        valuesByColumn.bank_ifsc_code.replace(/\s+/g, '').toUpperCase();

      if (!/^[A-Z]{4}0[A-Z0-9]{6}$/.test(valuesByColumn.bank_ifsc_code)) {
        return res.status(400).json({
          error: 'bank_ifsc_code must be a valid IFSC code',
        });
      }
    }

    let client;
    let transactionStarted = false;

    try {
      client = await pool.connect();

      await client.query('BEGIN');
      transactionStarted = true;

      const email = valuesByColumn.work_email;

      // Prevent concurrent duplicate account creation.
      await client.query(
        'SELECT pg_advisory_xact_lock(hashtext($1))',
        [email]
      );

      const duplicate = await client.query(
        `SELECT user_id
         FROM app_users
         WHERE lower(email) = $1`,
        [email]
      );

      if (duplicate.rowCount > 0) {
        await client.query('ROLLBACK');
        transactionStarted = false;

        return res.status(409).json({
          error: 'An account with this work email already exists.',
        });
      }

      // Assign only the employee role.
      const roleResult = await client.query(
        `SELECT role_id
         FROM roles
         WHERE role_name = 'employee'`
      );

      if (roleResult.rowCount !== 1) {
        throw new Error('Expected exactly one employee role');
      }

      // Generate a secure temporary password.
      const temporaryPassword =
        randomBytes(24).toString('base64url');

      const passwordHash = await bcrypt.hash(
        temporaryPassword,
        12
      );

      // Create login account.
      const userResult = await client.query(
        `INSERT INTO app_users
           (
             full_name,
             email,
             department_id,
             password_hash,
             is_active,
             must_change_password
           )
         VALUES ($1, $2, $3, $4, TRUE, TRUE)
         RETURNING user_id, full_name, email, is_active, created_at`,
        [
          valuesByColumn.full_name,
          email,
          valuesByColumn.department_id,
          passwordHash,
        ]
      );

      const newUser = userResult.rows[0];

      // Assign employee role only.
      await client.query(
        `INSERT INTO user_roles
           (user_id, role_id, assigned_by)
         VALUES ($1, $2, $3)`,
        [
          newUser.user_id,
          roleResult.rows[0].role_id,
          req.user.user_id,
        ]
      );

      // Link the employee profile to the new login account.
      const insertColumns = employeeColumns;

      const insertValues = insertColumns.map((column) =>
        column === 'user_id'
          ? newUser.user_id
          : valuesByColumn[column] ?? null
      );

      const placeholders = insertValues.map(
        (_, index) => `$${index + 1}`
      );

      const employeeResult = await client.query(
        `INSERT INTO employees (${insertColumns.join(', ')})
         VALUES (${placeholders.join(', ')})
         RETURNING
           employee_id, user_id, department_id, employee_code,
           full_name, work_email, phone, job_title,
           employment_type, joining_date::text AS joining_date,
           gender, pan_number, esic_number, uan_number, work_location,
           leaving_date::text AS leaving_date,
           employment_status, created_at, updated_at`,
        insertValues
      );

      const employee = employeeResult.rows[0];

      // Audit without exposing the temporary password.
      await writeAuditTransaction(client, {
        actorUserId: req.user.user_id,
        action: 'employee_created',
        entityType: 'employee',
        entityId: String(employee.employee_id),
        details: {
          employeeId: String(employee.employee_id),
          targetUserId: String(newUser.user_id),
          targetEmail: email,
          role: 'employee',
          accountCreated: true,
          temporaryPasswordIssued: true,
        },
        ipAddress: getClientIp(req),
        requestId: req.requestId,
      });

      await client.query('COMMIT');
      transactionStarted = false;

      return res.status(201).json({
        message: 'Employee and login account created successfully.',
        employee,
        user: newUser,
        temporaryPassword,
        mustChangePassword: true,
      });

    } catch (error) {
      if (client && transactionStarted) {
        await client.query('ROLLBACK').catch(() => {});
      }

      if (error.code === '23505') {
        return res.status(409).json({
          error: 'Duplicate employee code or account email.',
        });
      }

      if (error.code === '23503') {
        return res.status(400).json({
          error: 'The specified department does not exist.',
        });
      }

      console.error(
        'Employee account creation failed:',
        error.message
      );

      return res.status(500).json({
        error: 'Unable to create employee and login account.',
        requestId: req.requestId,
      });

    } finally {
      if (client) {
        client.release();
      }
    }
  }
);

// Update only fields explicitly provided by the caller.
app.patch(

  '/api/employees/:id',

  requireDatabase,

  requireAuth,

  requirePermission('employees.edit'),

  async (req, res) => {

    const { id } = req.params;

    const body = req.body ?? {};



    if (!isPositiveIntegerString(id)) {

      return res.status(400).json({ error: 'Invalid employee ID' });

    }



    const suppliedFields = employeeColumns.filter(

      (column) => Object.prototype.hasOwnProperty.call(body, column)

    );



    if (suppliedFields.length === 0) {

      return res.status(400).json({

        error: 'Provide at least one supported employee field to update',

      });

    }



    const valuesByColumn = {};



    for (const field of suppliedFields) {

      const value = body[field];



      if (field === 'full_name') {

        const result = optionalText(value, 150, field);

        if (result.error || !result.value) {

          return res.status(400).json({

            error: result.error || 'full_name cannot be empty',

          });

        }

        valuesByColumn[field] = result.value;

      } else if (

        ['employee_code', 'work_email', 'phone', 'job_title', 'gender', 'work_location', 'bank_account_holder_name', 'bank_name', 'bank_branch'].includes(field)

      ) {

        const result = optionalText(

          value,

          field === 'work_email' ? 254 : 150,

          field

        );

        if (result.error) {

          return res.status(400).json({ error: result.error });

        }

        valuesByColumn[field] = result.value;

      } else if (['user_id', 'department_id'].includes(field)) {

        if (value === null || value === '') {

          valuesByColumn[field] = null;

        } else if (!isPositiveIntegerString(value)) {

          return res.status(400).json({ error: `Invalid ${field}` });

        } else {

          valuesByColumn[field] = String(value);

        }

      } else if (field === 'employment_type') {

        if (value === null || value === '') {

          valuesByColumn[field] = null;

        } else if (!employeeTypes.has(value)) {

          return res.status(400).json({ error: 'Invalid employment_type' });

        } else {

          valuesByColumn[field] = value;

        }

      } else if (field === 'employment_status') {

        if (!employeeStatuses.has(value)) {

          return res.status(400).json({ error: 'Invalid employment_status' });

        }

        valuesByColumn[field] = value;

      } else if (['bank_account_number', 'bank_ifsc_code'].includes(field)) {
        if (value === null || value === '') {
          valuesByColumn[field] = null;
        } else {
          const cleaned = String(value).replace(/\s+/g, '').toUpperCase();

          if (field === 'bank_account_number') {
            if (!/^\d{6,34}$/.test(cleaned)) {
              return res.status(400).json({
                error: 'bank_account_number must contain 6 to 34 digits',
              });
            }
          } else if (!/^[A-Z]{4}0[A-Z0-9]{6}$/.test(cleaned)) {
            return res.status(400).json({
              error: 'bank_ifsc_code must be a valid IFSC code',
            });
          }

          valuesByColumn[field] = cleaned;
        }
      } else if (['pan_number', 'uan_number', 'esic_number'].includes(field)) {
        if (value === null || value === '') {

          valuesByColumn[field] = null;

        } else {

          const cleaned = String(value).replace(/\s+/g, '').toUpperCase();

          if (field === 'pan_number' && !/^[A-Z]{5}[0-9]{4}[A-Z]$/.test(cleaned)) {

            return res.status(400).json({ error: 'pan_number is not a valid PAN' });

          }

          if (field !== 'pan_number' && !/^\d{6,20}$/.test(cleaned)) {

            return res.status(400).json({
              error: `${field} must contain 6 to 20 digits`,
            });

          }

          valuesByColumn[field] = cleaned;

        }

      } else if (['joining_date', 'leaving_date'].includes(field)) {

        if (value === null || value === '') {

          valuesByColumn[field] = null;

        } else if (!validDate(value)) {

          return res.status(400).json({

            error: `${field} must be a valid date in YYYY-MM-DD format`,

          });

        } else {

          valuesByColumn[field] = value;

        }

      }

    }



    if (

      valuesByColumn.work_email &&

      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(valuesByColumn.work_email)

    ) {

      return res.status(400).json({ error: 'Invalid work_email' });

    }



    const assignments = suppliedFields.map(

      (column, index) => `${column} = $${index + 1}`

    );

    const values = suppliedFields.map((column) => valuesByColumn[column]);

    values.push(id);



    try {

      const result = await pool.query(

        `UPDATE employees

         SET ${assignments.join(', ')}

         WHERE employee_id = $${values.length}

         RETURNING

           employee_id, user_id, department_id, employee_code,

           full_name, work_email, phone, job_title, employment_type,

           joining_date::text AS joining_date,

           gender, pan_number, esic_number, uan_number, work_location,

           leaving_date::text AS leaving_date,

           bank_account_holder_name, bank_name, bank_account_number,

           bank_ifsc_code, bank_branch,

           employment_status, created_at, updated_at`,

        values

      );



      if (result.rowCount === 0) {

        return res.status(404).json({ error: 'Employee not found' });

      }



      const employee = result.rows[0];



      await writeAudit({

        actorUserId: req.user.user_id,

        action: 'employee_updated',

        entityType: 'employee',

        entityId: employee.employee_id,

        details: {

          employeeId: String(employee.employee_id),

          updatedFields: suppliedFields,

        },

        ipAddress: getClientIp(req),

        requestId: req.requestId,

      });



      res.json({ employee });

    } catch (error) {

      if (error.code === '23505') {

        return res.status(409).json({

          error: 'An employee with this employee_code or user_id already exists',

        });

      }



      if (error.code === '23503') {

        return res.status(400).json({

          error: 'The specified user_id or department_id does not exist',

        });

      }



      console.error('Employee update failed:', error.message);

      res.status(500).json({

        error: 'Unable to update employee',

        requestId: req.requestId,

      });

    }

  }

);


// Employee offboarding: preserve employee history and revoke login access.
app.post(
  '/api/employees/:id/offboard',
  requireDatabase,
  requireAuth,
  requireOwnerOrHR,
  requirePermission('employees.offboard'),
  async (req, res) => {
    const { id } = req.params;
    const { employment_status, reason } = req.body || {};

    if (!isPositiveIntegerString(id)) {
      return res.status(400).json({ error: 'Invalid employee ID' });
    }

    if (!['resigned', 'terminated'].includes(employment_status)) {
      return res.status(400).json({
        error: 'Employment status must be resigned or terminated.',
      });
    }

    if (
      reason !== undefined &&
      (typeof reason !== 'string' || reason.trim().length > 500)
    ) {
      return res.status(400).json({
        error: 'Reason must be a string of up to 500 characters.',
      });
    }

    let client;
    let transactionStarted = false;

    try {
      client = await pool.connect();
      await client.query('BEGIN');
      transactionStarted = true;
            const primaryOwner = await client.query(
        `SELECT user_id
         FROM app_users
         WHERE user_id = $1
           AND LOWER(TRIM(email)) = 'digitalbrandorra@gmail.com'
           AND is_active = TRUE
         FOR UPDATE`,
        [req.user.user_id]
      );

      if (primaryOwner.rowCount !== 1) {
        await client.query('ROLLBACK');
        return res.status(403).json({
          error: 'Only the primary Owner can manage Owner accounts.',
        });
      }
      const employeeResult = await client.query(
        `SELECT employee_id, user_id, full_name, employee_code,
                employment_status
         FROM employees
         WHERE employee_id = $1
         FOR UPDATE`,
        [id]
      );

      if (employeeResult.rowCount !== 1) {
        await client.query('ROLLBACK');
        transactionStarted = false;
        return res.status(404).json({ error: 'Employee not found' });
      }

      const employee = employeeResult.rows[0];

      if (!['active', 'on_leave'].includes(employee.employment_status)) {
        await client.query('ROLLBACK');
        transactionStarted = false;

        return res.status(409).json({
          error: 'Employee is already offboarded or not eligible for offboarding.',
        });
      }

      let accountDeactivated = false;

      if (employee.user_id !== null) {
        const accountResult = await client.query(
          `UPDATE app_users
           SET is_active = FALSE,
               token_version = token_version + 1,
               updated_at = NOW()
           WHERE user_id = $1
           RETURNING user_id`,
          [employee.user_id]
        );

        if (accountResult.rowCount !== 1) {
          throw new Error('Linked employee account was not found.');
        }

        accountDeactivated = true;
      }

      const updateResult = await client.query(
        `UPDATE employees
         SET employment_status = $1,
             updated_at = NOW()
         WHERE employee_id = $2
         RETURNING employee_id, full_name, employee_code,
                   employment_status`,
        [employment_status, id]
      );

      const updatedEmployee = updateResult.rows[0];

      await writeAuditTransaction(client, {
        actorUserId: req.user.user_id,
        action: 'employee_offboarded',
        entityType: 'employee',
        entityId: updatedEmployee.employee_id,
        details: {
          employeeId: String(updatedEmployee.employee_id),
          employeeName: updatedEmployee.full_name,
          employeeCode: updatedEmployee.employee_code,
          previousStatus: employee.employment_status,
          newStatus: employment_status,
          accountDeactivated,
          reason: reason?.trim() || null,
        },
        ipAddress: getClientIp(req),
        requestId: req.requestId,
      });

      await client.query('COMMIT');
      transactionStarted = false;

      return res.json({
        message: 'Employee offboarded successfully.',
        employee: updatedEmployee,
        accountDeactivated,
      });
    } catch (error) {
      if (client && transactionStarted) {
        await client.query('ROLLBACK').catch(() => {});
      }

      console.error('Employee offboarding failed:', error.message);

      return res.status(500).json({
        error: 'Unable to offboard employee.',
        requestId: req.requestId,
      });
    } finally {
      if (client) {
        client.release();
      }
    }
  }
);


// Permanently delete an employee only when no dependent records or login account exist.
app.delete(
  '/api/employees/:id',
  requireDatabase,
  requireAuth,
  requireOwner,
  requirePermission('employees.delete'),
  async (req, res) => {
    const { id } = req.params;

    if (!isPositiveIntegerString(id)) {
      return res.status(400).json({ error: 'Invalid employee ID' });
    }

    let client;
    let transactionStarted = false;

    try {
      client = await pool.connect();

      await client.query('BEGIN');
            const primaryOwner = await client.query(
        `SELECT user_id
         FROM app_users
         WHERE user_id = $1
           AND LOWER(TRIM(email)) = 'digitalbrandorra@gmail.com'
           AND is_active = TRUE
         FOR UPDATE`,
        [req.user.user_id]
      );

      if (primaryOwner.rowCount !== 1) {
        await client.query('ROLLBACK');
        return res.status(403).json({
          error: 'Only the primary Owner can create Owner accounts.',
        });
      }
      transactionStarted = true;

      const employeeResult = await client.query(
        `SELECT employee_id, user_id, full_name, employee_code
         FROM employees
         WHERE employee_id = $1
         FOR UPDATE`,
        [id]
      );

      if (employeeResult.rows.length === 0) {
        await client.query('ROLLBACK');
        transactionStarted = false;
        return res.status(404).json({ error: 'Employee not found' });
      }

      const employee = employeeResult.rows[0];

      if (employee.user_id !== null) {
        await client.query('ROLLBACK');
        transactionStarted = false;

        return res.status(409).json({
          error: 'Employee has a linked login account. Complete account offboarding before deletion.',
        });
      }

      const dependencies = await client.query(
        `SELECT
          EXISTS (
            SELECT 1 FROM attendance WHERE employee_id = $1
          ) AS has_attendance,
          EXISTS (
            SELECT 1 FROM leave_requests WHERE employee_id = $1
          ) AS has_leave_requests,
          EXISTS (
            SELECT 1 FROM payroll_records WHERE employee_id = $1
          ) AS has_payroll_records`,
        [id]
      );

      const linkedRecords = dependencies.rows[0];

      if (
        linkedRecords.has_attendance ||
        linkedRecords.has_leave_requests ||
        linkedRecords.has_payroll_records
      ) {
        await client.query('ROLLBACK');
        transactionStarted = false;

        return res.status(409).json({
          error: 'Employee cannot be deleted because attendance, leave, or payroll records exist.',
          dependencies: linkedRecords,
        });
      }

      const deleteResult = await client.query(
        `DELETE FROM employees
         WHERE employee_id = $1
         RETURNING employee_id, full_name, employee_code`,
        [id]
      );

      if (deleteResult.rows.length === 0) {
        await client.query('ROLLBACK');
        transactionStarted = false;
        return res.status(404).json({ error: 'Employee not found' });
      }

      const deletedEmployee = deleteResult.rows[0];

      await writeAuditTransaction(client, {
        actorUserId: req.user.user_id,
        action: 'employee_deleted',
        entityType: 'employee',
        entityId: deletedEmployee.employee_id,
        details: {
          employeeId: String(deletedEmployee.employee_id),
          employeeName: deletedEmployee.full_name,
          employeeCode: deletedEmployee.employee_code,
        },
        ipAddress: getClientIp(req),
        requestId: req.requestId,
      });

      await client.query('COMMIT');
      transactionStarted = false;

      return res.json({
        message: 'Employee deleted successfully',
        employee: deletedEmployee,
      });
    } catch (error) {
      if (client && transactionStarted) {
        await client.query('ROLLBACK').catch(() => {});
      }

      if (error.code === '23503') {
        return res.status(409).json({
          error: 'Employee cannot be deleted because related records exist.',
        });
      }

      console.error('Employee deletion failed:', error.message);

      return res.status(500).json({
        error: 'Unable to delete employee',
        requestId: req.requestId,
      });
    } finally {
      if (client) {
        client.release();
      }
    }
  }
);


// Owner-only employee password reset.
// Generates a secure temporary password and requires the employee
// to change it before accessing other protected resources.
app.post(
  '/api/employees/:id/reset-password',
  requireDatabase,
  requireAuth,
  requireOwner,
  employeePasswordResetIpLimiter,
  employeePasswordResetLimiter,
  async (req, res) => {
    const { id } = req.params;

    if (!isPositiveIntegerString(id)) {
      return res.status(400).json({
        error: 'Invalid employee ID',
        requestId: req.requestId,
      });
    }

    let client;
    let transactionStarted = false;

    try {
      client = await pool.connect();

      await client.query('BEGIN');
      transactionStarted = true;

      // Lock the employee record during the reset operation.
      const employeeResult = await client.query(
        `SELECT employee_id, user_id, full_name, work_email,
                employment_status
         FROM employees
         WHERE employee_id = $1
         FOR UPDATE`,
        [id]
      );

      if (employeeResult.rowCount !== 1) {
        await client.query('ROLLBACK');
        transactionStarted = false;

        return res.status(404).json({
          error: 'Employee not found',
          requestId: req.requestId,
        });
      }

      const employee = employeeResult.rows[0];

      if (!['active', 'on_leave'].includes(employee.employment_status)) {
        await client.query('ROLLBACK');
        transactionStarted = false;

        return res.status(403).json({
          error: 'Password reset is not allowed for this employment status.',
          requestId: req.requestId,
        });
      }

      if (!employee.user_id) {
        await client.query('ROLLBACK');
        transactionStarted = false;

        return res.status(409).json({
          error: 'This employee does not have a linked user account.',
          requestId: req.requestId,
        });
      }

      // Lock the linked account.
      const accountResult = await client.query(
        `SELECT user_id, is_active
         FROM app_users
         WHERE user_id = $1
         FOR UPDATE`,
        [employee.user_id]
      );

      if (
        accountResult.rowCount !== 1 ||
        !accountResult.rows[0].is_active
      ) {
        await client.query('ROLLBACK');
        transactionStarted = false;

        return res.status(409).json({
          error: 'The linked employee account is unavailable.',
          requestId: req.requestId,
        });
      }

      // Confirm that this is an employee account, not an owner account.
      const rolesResult = await client.query(
        `SELECT DISTINCT r.role_name
         FROM user_roles ur
         JOIN roles r ON r.role_id = ur.role_id
         WHERE ur.user_id = $1`,
        [employee.user_id]
      );

      const roles = rolesResult.rows.map((row) => row.role_name);

      if (!roles.includes('employee') || roles.includes('owner')) {
        await client.query('ROLLBACK');
        transactionStarted = false;

        return res.status(403).json({
          error: 'The linked account is not eligible for employee password reset.',
          requestId: req.requestId,
        });
      }

      // Generate a cryptographically secure temporary password.
      const temporaryPassword = randomBytes(24).toString('base64url');
      const passwordHash = await bcrypt.hash(temporaryPassword, 12);

      await client.query(
        `UPDATE app_users
         SET password_hash = $1,
             token_version = token_version + 1,
             password_changed_at = NOW(),
             must_change_password = TRUE,
             updated_at = NOW()
         WHERE user_id = $2`,
        [passwordHash, employee.user_id]
      );

      // Never include the temporary password or password hash in audit logs.
      await writeAuditTransaction(client, {
        actorUserId: req.user.user_id,
        action: 'employee_password_reset',
        entityType: 'employee',
        entityId: employee.employee_id,
        details: {
          targetUserId: String(employee.user_id),
          method: 'owner_reset',
        },
        ipAddress: getClientIp(req),
        requestId: req.requestId,
      });

      await client.query('COMMIT');
      transactionStarted = false;

      return res.json({
        message: 'Temporary password generated successfully. The employee must change it before accessing protected resources.',
        employee: {
          employeeId: employee.employee_id,
          fullName: employee.full_name,
          email: employee.work_email,
        },
        temporaryPassword,
        mustChangePassword: true,
      });
    } catch (error) {
      if (client && transactionStarted) {
        await client.query('ROLLBACK').catch(() => {});
      }

      console.error('Employee password reset failed:', error.message);

      return res.status(500).json({
        error: 'Unable to reset employee password',
        requestId: req.requestId,
      });
    } finally {
      if (client) {
        client.release();
      }
    }
  }
);



const clientStatuses = new Set(['prospect', 'active', 'inactive', 'archived']);
const clientTextFields = ['client_name', 'company_name', 'contact_person', 'email', 'phone', 'industry', 'notes'];

app.delete(

  '/api/clients/:id',

  requireDatabase,

  requireAuth,

  requirePermission('clients.delete'),

  async (req, res, next) => {

    try {

      if (!/^[1-9]\d*$/.test(req.params.id)) {

        return res.status(400).json({

          error: 'Invalid client ID'

        });

      }



      const result = await pool.query(

        `DELETE FROM clients

         WHERE client_id = $1

         RETURNING client_id, client_name`,

        [req.params.id]

      );



      if (result.rows.length === 0) {

        return res.status(404).json({

          error: 'Client not found'

        });

      }



      const client = result.rows[0];



      await writeAudit({

        actorUserId: req.user.user_id,

        action: 'client_deleted',

        entityType: 'client',

        entityId: String(client.client_id),

        details: { client_name: client.client_name },

        requestId: req.requestId,

        ipAddress: req.ip

      });



      return res.json({

        message: 'Client deleted successfully',

        client

      });

    } catch (error) {

      return next(error);

    }

  }

);


/**
 * GET /api/clients
 * Retrieve the list of clients.
 */
app.get(
  '/api/clients',
  requireDatabase,
  requireAuth,
  requirePermission('clients.view'),
  async (req, res, next) => {
    try {
      const result = await pool.query(`
        SELECT
          client_id,
          client_name,
          company_name,
          contact_person,
          email,
          phone,
          industry,
          status,
          notes,
          created_at,
          updated_at
        FROM clients
        ORDER BY created_at DESC, client_id DESC
      `);

      return res.json({
        clients: result.rows,
        count: result.rows.length
      });
    } catch (error) {
      return next(error);
    }
  }
);


// GET /api/clients/:id
app.get(

  '/api/clients/:id',

  requireDatabase,

  requireAuth,

  requirePermission('clients.view'),

  async (req, res, next) => {

    try {

      if (!/^[1-9]\d*$/.test(req.params.id)) {

        return res.status(400).json({

          error: 'Invalid client ID'

        });

      }



      const result = await pool.query(

        `SELECT

           client_id,

           client_name,

           company_name,

           contact_person,

           email,

           phone,

           industry,

           status,

           notes,

           created_at,

           updated_at

         FROM clients

         WHERE client_id = $1`,

        [req.params.id]

      );



      if (result.rows.length === 0) {

        return res.status(404).json({

          error: 'Client not found'

        });

      }



      return res.json({ client: result.rows[0] });

    } catch (error) {

      return next(error);

    }

  }

);
// POST /api/clients
app.post(

  '/api/clients',

  requireDatabase,

  requireAuth,

  requirePermission('clients.create'),

  async (req, res, next) => {

    try {

      const body = req.body ?? {};

      const clientName =

        typeof body.client_name === 'string'

          ? body.client_name.trim()

          : '';



      if (!clientName) {

        return res.status(400).json({

          error: 'client_name is required'

        });

      }



      if (

        body.status !== undefined &&

        !clientStatuses.has(body.status)

      ) {

        return res.status(400).json({

          error: 'Invalid client status'

        });

      }



      const valuesByField = {};



      for (const field of clientTextFields) {

        if (field === 'client_name') {

          valuesByField[field] = clientName;

          continue;

        }



        const value = body[field];



        if (value === undefined || value === null) {

          valuesByField[field] = null;

        } else if (typeof value !== 'string') {

          return res.status(400).json({

            error: `${field} must be a string`

          });

        } else {

          valuesByField[field] = value.trim() || null;

        }

      }



      const status = body.status ?? 'prospect';



      const result = await pool.query(

        `INSERT INTO clients (

           client_name,

           company_name,

           contact_person,

           email,

           phone,

           industry,

           status,

           notes

         )

         VALUES ($1, $2, $3, $4, $5, $6, $7, $8)

         RETURNING *`,

        [

          valuesByField.client_name,

          valuesByField.company_name,

          valuesByField.contact_person,

          valuesByField.email,

          valuesByField.phone,

          valuesByField.industry,

          status,

          valuesByField.notes

        ]

      );



      const client = result.rows[0];



      await writeAudit({

        actorUserId: req.user.user_id,

        action: 'client_created',

        entityType: 'client',

        entityId: String(client.client_id),

        details: { client_name: client.client_name },

        requestId: req.requestId,

        ipAddress: req.ip

      });



      return res.status(201).json({ client });

    } catch (error) {

      return next(error);

    }

  }

);
// PATCH /api/clients/:id
app.patch(

  '/api/clients/:id',

  requireDatabase,

  requireAuth,

  requirePermission('clients.edit'),

  async (req, res, next) => {

    try {

      if (!/^[1-9]\d*$/.test(req.params.id)) {

        return res.status(400).json({

          error: 'Invalid client ID'

        });

      }



      const body = req.body ?? {};

      const allowedFields = [...clientTextFields, 'status'];

      const suppliedFields = Object.keys(body);



      if (

        suppliedFields.length === 0 ||

        suppliedFields.some(field => !allowedFields.includes(field))

      ) {

        return res.status(400).json({

          error: 'Provide at least one valid client field to update'

        });

      }



      const updates = [];

      const values = [];



      for (const field of suppliedFields) {

        const value = body[field];



        if (field === 'status') {

          if (!clientStatuses.has(value)) {

            return res.status(400).json({

              error: 'Invalid client status'

            });

          }



          values.push(value);

        } else {

          if (value !== null && typeof value !== 'string') {

            return res.status(400).json({

              error: `${field} must be a string or null`

            });

          }



          const normalized =

            typeof value === 'string' ? value.trim() : null;



          if (field === 'client_name' && !normalized) {

            return res.status(400).json({

              error: 'client_name cannot be empty'

            });

          }



          values.push(

            field === 'client_name' ? normalized : (normalized || null)

          );

        }



        updates.push(`${field} = $${values.length}`);

      }



      values.push(req.params.id);



      const result = await pool.query(

        `UPDATE clients

         SET ${updates.join(', ')}

         WHERE client_id = $${values.length}

         RETURNING *`,

        values

      );



      if (result.rows.length === 0) {

        return res.status(404).json({

          error: 'Client not found'

        });

      }



      const client = result.rows[0];



      await writeAudit({

        actorUserId: req.user.user_id,

        action: 'client_updated',

        entityType: 'client',

        entityId: String(client.client_id),

        details: { updated_fields: suppliedFields },

        requestId: req.requestId,

        ipAddress: req.ip

      });



      return res.json({ client });

    } catch (error) {

      return next(error);

    }

  }

);

// Keep the 404 handler after every API route.



registerDepartmentRoutes({
  app,
  pool,
  requireDatabase,
  requireAuth,
  requirePermission,
  writeAudit
});

registerCandidateRoutes({
  app,
  pool,
  requireDatabase,
  requireAuth,
  requirePermission,
  writeAudit,
  writeAuditTransaction
});

registerResumeRoutes({
  app,
  pool,
  requireDatabase,
  requireAuth,
  requirePermission,
  writeAudit,
  writeAuditTransaction
});

registerInfluencerRoutes({
  app,
  pool,
  requireDatabase,
  requireAuth,
  requirePermission,
  writeAudit
});

registerAttendanceRoutes({
  app,
  pool,
  requireDatabase,
  requireAuth,
  requirePermission,
  requireOwner,
  getUserRoles,
  getManagerDepartmentId,
  writeAuditTransaction
});

registerLeaveRoutes({
  app,
  pool,
  requireDatabase,
  requireAuth,
  requirePermission,
  getUserRoles,
  getManagerDepartmentId,
  writeAuditTransaction
});

registerCsvRoutes({
  app,
  pool,
  requireDatabase,
  requireAuth,
  requirePermission,
  writeAudit
});
registerProjectRoutes({
  app,
  pool,
  requireDatabase,
  requireAuth,
  requirePermission,
  writeAudit
});

registerProjectTaskRoutes({
  app,
  pool,
  requireDatabase,
  requireAuth,
  requirePermission,
  writeAudit
});

registerCampaignRoutes({
  app,
  pool,
  requireDatabase,
  requireAuth,
  requirePermission,
  writeAudit
});
registerContentCalendarRoutes({
  app,
  pool,
  requireDatabase,
  requireAuth,
  requirePermission,
  writeAudit
});
registerPayrollRoutes({
  app,
  pool,
  requireDatabase,
  requireAuth,
  requirePermission,
  writeAuditTransaction
});
registerNotificationRoutes({
  app,
  pool,
  requireDatabase,
  requireAuth
});
registerIfscRoutes({
  app,
  requireDatabase,
  requireAuth
});
registerOwnerConsoleRoutes({
  app,
  pool,
  requireDatabase,
  requireAuth
});
/* Retainers API */

const retainerStatuses = new Set([
  'pending',
  'active',
  'paused',
  'completed',
  'cancelled'
]);

const billingFrequencies = new Set([
  'weekly',
  'monthly',
  'quarterly',
  'annually',
  'one_time'
]);

const retainerTextFields = ['retainer_name', 'notes'];
const retainerOptionalTextLimits = {
  plan_name: 180,
  service_scope: 4000,
  payment_terms: 120,
  account_manager: 150
};

function isValidRetainerId(value) {
  return typeof value === 'string' && /^[1-9]\d*$/.test(value);
}

function isValidRetainerDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false;
  }

  const date = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(date.getTime()) &&
    date.toISOString().slice(0, 10) === value;
}

function validateRetainerBody(body, partial = false) {
  const allowedFields = [
    'client_id',
    'retainer_name',
    'fee_amount',
    'currency',
    'billing_frequency',
    'start_date',
    'end_date',
    'status',
    'notes',
    'plan_name',
    'service_scope',
    'renewal_date',
    'auto_renew',
    'payment_terms',
    'account_manager'
  ];

  const supplied = Object.keys(body);

  if (supplied.some((field) => !allowedFields.includes(field))) {
    return { error: 'Request contains unsupported fields' };
  }

  if (partial && supplied.length === 0) {
    return { error: 'Provide at least one field to update' };
  }

  const result = {};

  for (const field of supplied) {
    const value = body[field];

    if (field === 'client_id') {
      if (!isValidRetainerId(String(value))) {
        return { error: 'client_id must be a positive integer' };
      }
      result.client_id = String(value);
    } else if (field === 'retainer_name') {
      if (
        typeof value !== 'string' ||
        !value.trim() ||
        value.trim().length > 255
      ) {
        return { error: 'retainer_name must contain 1-255 characters' };
      }
      result.retainer_name = value.trim();
    } else if (field === 'fee_amount') {
      if (value === null || value === '') {
        result.fee_amount = null;
      } else if (
        !['string', 'number'].includes(typeof value) ||
        !Number.isFinite(Number(value)) ||
        Number(value) < 0
      ) {
        return { error: 'fee_amount must be a non-negative number or null' };
      } else {
        result.fee_amount = String(value);
      }
    } else if (field === 'currency') {
      if (typeof value !== 'string' || !/^[A-Za-z]{3}$/.test(value)) {
        return { error: 'currency must be a three-letter currency code' };
      }
      result.currency = value.toUpperCase();
    } else if (field === 'billing_frequency') {
      if (!billingFrequencies.has(value)) {
        return { error: 'Invalid billing_frequency' };
      }
      result.billing_frequency = value;
    } else if (field === 'status') {
      if (!retainerStatuses.has(value)) {
        return { error: 'Invalid retainer status' };
      }
      result.status = value;
    } else if (['start_date', 'end_date', 'renewal_date'].includes(field)) {
      if (value === null || value === '') {
        result[field] = null;
      } else if (!isValidRetainerDate(value)) {
        return { error: `${field} must be a valid YYYY-MM-DD date` };
      } else {
        result[field] = value;
      }
    } else if (field === 'auto_renew') {
      if (typeof value !== 'boolean') {
        return { error: 'auto_renew must be true or false' };
      }
      result.auto_renew = value;
    } else if (Object.prototype.hasOwnProperty.call(retainerOptionalTextLimits, field)) {
      if (value === null) {
        result[field] = null;
      } else if (
        typeof value !== 'string' ||
        value.length > retainerOptionalTextLimits[field]
      ) {
        return { error: `Invalid ${field}` };
      } else {
        result[field] = value.trim() || null;
      }
    } else if (retainerTextFields.includes(field)) {
      if (value === null) {
        result[field] = null;
      } else if (
        typeof value !== 'string' ||
        value.length > (field === 'retainer_name' ? 255 : 10000)
      ) {
        return { error: `Invalid ${field}` };
      } else {
        result[field] = value.trim() || null;
      }
    }
  }

  if (!partial && !result.retainer_name) {
    return { error: 'retainer_name is required' };
  }

  if (
    result.start_date &&
    result.end_date &&
    result.end_date < result.start_date
  ) {
    return { error: 'end_date cannot be earlier than start_date' };
  }

  return { value: result };
}

const retainerCycleAdd = (dateStr, frequency) => {
  const base = dateStr && isValidRetainerDate(String(dateStr).slice(0, 10))
    ? new Date(`${String(dateStr).slice(0, 10)}T00:00:00.000Z`)
    : new Date(`${new Date().toISOString().slice(0, 10)}T00:00:00.000Z`);
  const next = new Date(base.getTime());
  if (frequency === 'one_time') return null;
  if (frequency === 'weekly') next.setUTCDate(next.getUTCDate() + 7);
  else if (frequency === 'quarterly') next.setUTCMonth(next.getUTCMonth() + 3);
  else if (frequency === 'annually') next.setUTCFullYear(next.getUTCFullYear() + 1);
  else next.setUTCMonth(next.getUTCMonth() + 1);
  return next.toISOString().slice(0, 10);
};

const insertRetainerHistory = async (retainerId, entry) => {
  await pool.query(
    `INSERT INTO retainer_history
       (retainer_id, event_type, old_fee_amount, new_fee_amount,
        old_start_date, new_start_date, old_end_date, new_end_date,
        old_renewal_date, new_renewal_date, old_status, new_status,
        note, performed_by)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14)`,
    [
      retainerId,
      entry.event_type || 'updated',
      entry.old_fee_amount ?? null,
      entry.new_fee_amount ?? null,
      entry.old_start_date ?? null,
      entry.new_start_date ?? null,
      entry.old_end_date ?? null,
      entry.new_end_date ?? null,
      entry.old_renewal_date ?? null,
      entry.new_renewal_date ?? null,
      entry.old_status ?? null,
      entry.new_status ?? null,
      entry.note ?? null,
      entry.performed_by ?? null
    ]
  );
};

// List retainers with pagination and optional filters.
app.get(
  '/api/retainers',
  requireDatabase,
  requireAuth,
  requirePermission('retainers.view'),
  async (req, res, next) => {
    try {
      const page = req.query.page === undefined ? 1 : Number(req.query.page);
      const limit = req.query.limit === undefined ? 20 : Number(req.query.limit);

      if (
        !Number.isSafeInteger(page) || page < 1 ||
        !Number.isSafeInteger(limit) || limit < 1 || limit > 100
      ) {
        return res.status(400).json({
          error: 'page must be positive; limit must be between 1 and 100'
        });
      }

      const includeArchived = ['1', 'true', 'yes'].includes(
        String(
          req.query.include_archived ?? req.query.includeArchived ?? ''
        ).toLowerCase()
      );

      const conditions = [];
      const values = [];

      if (!includeArchived) {
        conditions.push('r.archived_at IS NULL');
      }

      if (req.query.status !== undefined) {
        if (
          typeof req.query.status !== 'string' ||
          !retainerStatuses.has(req.query.status)
        ) {
          return res.status(400).json({ error: 'Invalid retainer status' });
        }
        values.push(req.query.status);
        conditions.push(`r.status = $${values.length}`);
      }

      if (req.query.client_id !== undefined) {
        if (!isValidRetainerId(req.query.client_id)) {
          return res.status(400).json({ error: 'Invalid client_id' });
        }
        values.push(req.query.client_id);
        conditions.push(`r.client_id = $${values.length}`);
      }

      if (req.query.search !== undefined) {
        if (typeof req.query.search !== 'string' || req.query.search.length > 100) {
          return res.status(400).json({ error: 'search must be at most 100 characters' });
        }
        const searchTerm = `%${req.query.search.trim()}%`;
        values.push(searchTerm);
        const searchIndex = values.length;
        conditions.push(
          `(r.retainer_name ILIKE $${searchIndex} OR c.client_name ILIKE $${searchIndex} OR COALESCE(r.plan_name, '') ILIKE $${searchIndex} OR COALESCE(r.account_manager, '') ILIKE $${searchIndex})`
        );
      }

      const whereClause = conditions.length
        ? `WHERE ${conditions.join(' AND ')}`
        : '';

      const offset = (page - 1) * limit;
      if (!Number.isSafeInteger(offset)) {
        return res.status(400).json({ error: 'Requested page is too large' });
      }

      const countResult = await pool.query(
        `SELECT COUNT(*)::int AS total
         FROM retainers r
         JOIN clients c ON c.client_id = r.client_id
         ${whereClause}`,
        values
      );

      const listValues = [...values, limit, offset];
      const result = await pool.query(
        `SELECT r.retainer_id, r.client_id, c.client_name,
                r.retainer_name, r.fee_amount, r.currency,
                r.billing_frequency,
                r.start_date::text AS start_date,
                r.end_date::text AS end_date,
                r.status, r.notes,
                r.plan_name, r.service_scope,
                r.renewal_date::text AS renewal_date,
                r.auto_renew, r.payment_terms, r.account_manager,
                r.archived_at, r.created_at, r.updated_at
         FROM retainers r
         JOIN clients c ON c.client_id = r.client_id
         ${whereClause}
         ORDER BY r.archived_at NULLS FIRST, r.created_at DESC, r.retainer_id DESC
         LIMIT $${listValues.length - 1}
         OFFSET $${listValues.length}`,
        listValues
      );

      const total = countResult.rows[0].total;

      return res.json({
        retainers: result.rows,
        pagination: {
          page,
          limit,
          total,
          totalPages: Math.ceil(total / limit)
        }
      });
    } catch (error) {
      return next(error);
    }
  }
);

// Retrieve a single retainer.
app.get(
  '/api/retainers/:id',
  requireDatabase,
  requireAuth,
  requirePermission('retainers.view'),
  async (req, res, next) => {
    try {
      if (!isValidRetainerId(req.params.id)) {
        return res.status(400).json({ error: 'Invalid retainer ID' });
      }

      const result = await pool.query(
        `SELECT r.retainer_id, r.client_id, c.client_name,
                r.retainer_name, r.fee_amount, r.currency,
                r.billing_frequency,
                r.start_date::text AS start_date,
                r.end_date::text AS end_date,
                r.status, r.notes,
                r.plan_name, r.service_scope,
                r.renewal_date::text AS renewal_date,
                r.auto_renew, r.payment_terms, r.account_manager,
                r.archived_at, r.created_at, r.updated_at
         FROM retainers r
         JOIN clients c ON c.client_id = r.client_id
         WHERE r.retainer_id = $1`,
        [req.params.id]
      );

      if (result.rowCount === 0) {
        return res.status(404).json({ error: 'Retainer not found' });
      }

      return res.json({ retainer: result.rows[0] });
    } catch (error) {
      return next(error);
    }
  }
);

// Create a retainer.
app.post(
  '/api/retainers',
  requireDatabase,
  requireAuth,
  requirePermission('retainers.create'),
  async (req, res, next) => {
    try {
      const validation = validateRetainerBody(req.body ?? {});
      if (validation.error) {
        return res.status(400).json({ error: validation.error });
      }

      const data = validation.value;
      const result = await pool.query(
        `INSERT INTO retainers
           (client_id, retainer_name, fee_amount, currency,
            billing_frequency, start_date, end_date, status, notes,
            plan_name, service_scope, renewal_date, auto_renew,
            payment_terms, account_manager)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15)
         RETURNING
           retainer_id,
           client_id,
           retainer_name,
           fee_amount,
           currency,
           billing_frequency,
           start_date::text AS start_date,
           end_date::text AS end_date,
           status,
           notes,
           plan_name,
           service_scope,
           renewal_date::text AS renewal_date,
           auto_renew,
           payment_terms,
           account_manager,
           archived_at,
           created_at,
           updated_at`,
        [
          data.client_id,
          data.retainer_name,
          data.fee_amount,
          data.currency,
          data.billing_frequency,
          data.start_date,
          data.end_date,
          data.status,
          data.notes,
          data.plan_name ?? null,
          data.service_scope ?? null,
          data.renewal_date ?? data.end_date ?? null,
          data.auto_renew ?? false,
          data.payment_terms ?? null,
          data.account_manager ?? null
        ]
      );

      const retainer = result.rows[0];

      await insertRetainerHistory(retainer.retainer_id, {
        event_type: 'created',
        new_fee_amount: retainer.fee_amount,
        new_start_date: retainer.start_date,
        new_end_date: retainer.end_date,
        new_renewal_date: retainer.renewal_date,
        new_status: retainer.status,
        note: 'Retainer created',
        performed_by: req.user.user_id
      });

      await writeAudit({
        actorUserId: req.user.user_id,
        action: 'retainer_created',
        entityType: 'retainer',
        entityId: String(retainer.retainer_id),
        details: {
          client_id: String(retainer.client_id),
          retainer_name: retainer.retainer_name
        },
        ipAddress: getClientIp(req),
        requestId: req.requestId
      });

      return res.status(201).json({ retainer });
    } catch (error) {
      if (error.code === '23503') {
        return res.status(400).json({ error: 'The specified client does not exist' });
      }
      return next(error);
    }
  }
);

// Update supplied retainer fields.
app.patch(
  '/api/retainers/:id',
  requireDatabase,
  requireAuth,
  requirePermission('retainers.edit'),
  async (req, res, next) => {
    try {
      if (!isValidRetainerId(req.params.id)) {
        return res.status(400).json({ error: 'Invalid retainer ID' });
      }

      const validation = validateRetainerBody(req.body ?? {}, true);
      if (validation.error) {
        return res.status(400).json({ error: validation.error });
      }

      const data = validation.value;

      const previousResult = await pool.query(
        `SELECT retainer_id, client_id, retainer_name, fee_amount,
                currency, billing_frequency,
                start_date::text AS start_date,
                end_date::text AS end_date,
                renewal_date::text AS renewal_date,
                status, notes
         FROM retainers
         WHERE retainer_id = $1`,
        [req.params.id]
      );

      if (previousResult.rowCount === 0) {
        return res.status(404).json({ error: 'Retainer not found' });
      }

      const previous = previousResult.rows[0];
      const fields = Object.keys(data);
      const values = fields.map((field) => data[field]);
      const assignments = fields.map(
        (field, index) => `${field} = $${index + 1}`
      );

      assignments.push('updated_at = NOW()');
      values.push(req.params.id);

      const result = await pool.query(
        `UPDATE retainers
         SET ${assignments.join(', ')}
         WHERE retainer_id = $${values.length}
         RETURNING
           retainer_id,
           client_id,
           retainer_name,
           fee_amount,
           currency,
           billing_frequency,
           start_date::text AS start_date,
           end_date::text AS end_date,
           status,
           notes,
           plan_name,
           service_scope,
           renewal_date::text AS renewal_date,
           auto_renew,
           payment_terms,
           account_manager,
           archived_at,
           created_at,
           updated_at`,
        values
      );

      if (result.rowCount === 0) {
        return res.status(404).json({ error: 'Retainer not found' });
      }

      const retainer = result.rows[0];

      const feeChanged =
        Number(previous.fee_amount ?? 0) !== Number(retainer.fee_amount ?? 0);
      const statusChanged = previous.status !== retainer.status;
      const startChanged = (previous.start_date || null) !== (retainer.start_date || null);
      const endChanged = (previous.end_date || null) !== (retainer.end_date || null);
      const renewalChanged =
        (previous.renewal_date || null) !== (retainer.renewal_date || null);

      if (feeChanged || statusChanged || startChanged || endChanged || renewalChanged) {
        await insertRetainerHistory(retainer.retainer_id, {
          event_type: 'updated',
          old_fee_amount: feeChanged ? previous.fee_amount : null,
          new_fee_amount: feeChanged ? retainer.fee_amount : null,
          old_start_date: startChanged ? previous.start_date : null,
          new_start_date: startChanged ? retainer.start_date : null,
          old_end_date: endChanged ? previous.end_date : null,
          new_end_date: endChanged ? retainer.end_date : null,
          old_renewal_date: renewalChanged ? previous.renewal_date : null,
          new_renewal_date: renewalChanged ? retainer.renewal_date : null,
          old_status: statusChanged ? previous.status : null,
          new_status: statusChanged ? retainer.status : null,
          note: null,
          performed_by: req.user.user_id
        });
      }

      await writeAudit({
        actorUserId: req.user.user_id,
        action: 'retainer_updated',
        entityType: 'retainer',
        entityId: String(retainer.retainer_id),
        details: { updated_fields: fields },
        ipAddress: getClientIp(req),
        requestId: req.requestId
      });

      return res.json({ retainer });
    } catch (error) {
      if (error.code === '23503') {
        return res.status(400).json({ error: 'The specified client does not exist' });
      }
      return next(error);
    }
  }
);

// Archive a retainer (records and renewal history are kept).
app.delete(
  '/api/retainers/:id',
  requireDatabase,
  requireAuth,
  requirePermission('retainers.delete'),
  async (req, res, next) => {
    try {
      if (!isValidRetainerId(req.params.id)) {
        return res.status(400).json({ error: 'Invalid retainer ID' });
      }

      const result = await pool.query(
        `UPDATE retainers
         SET archived_at = NOW(), updated_at = NOW()
         WHERE retainer_id = $1 AND archived_at IS NULL
         RETURNING retainer_id, client_id, retainer_name, status,
                   fee_amount, currency, archived_at`,
        [req.params.id]
      );

      if (result.rowCount === 0) {
        return res.status(404).json({
          error: 'Retainer not found or already archived'
        });
      }

      const retainer = result.rows[0];

      await insertRetainerHistory(retainer.retainer_id, {
        event_type: 'archived',
        old_fee_amount: retainer.fee_amount,
        old_status: retainer.status,
        note: 'Retainer archived (history retained)',
        performed_by: req.user.user_id
      });

      await writeAudit({
        actorUserId: req.user.user_id,
        action: 'retainer_archived',
        entityType: 'retainer',
        entityId: String(retainer.retainer_id),
        details: {
          client_id: String(retainer.client_id),
          retainer_name: retainer.retainer_name
        },
        ipAddress: getClientIp(req),
        requestId: req.requestId
      });

      return res.json({
        message: 'Retainer archived successfully',
        retainer
      });
    } catch (error) {
      return next(error);
    }
  }
);

// Restore an archived retainer.
app.post(
  '/api/retainers/:id/restore',
  requireDatabase,
  requireAuth,
  requirePermission('retainers.edit'),
  async (req, res, next) => {
    try {
      if (!isValidRetainerId(req.params.id)) {
        return res.status(400).json({ error: 'Invalid retainer ID' });
      }

      const result = await pool.query(
        `UPDATE retainers
         SET archived_at = NULL, updated_at = NOW()
         WHERE retainer_id = $1 AND archived_at IS NOT NULL
         RETURNING
           retainer_id,
           client_id,
           retainer_name,
           fee_amount,
           currency,
           billing_frequency,
           start_date::text AS start_date,
           end_date::text AS end_date,
           status,
           notes,
           plan_name,
           service_scope,
           renewal_date::text AS renewal_date,
           auto_renew,
           payment_terms,
           account_manager,
           archived_at,
           created_at,
           updated_at`,
        [req.params.id]
      );

      if (result.rowCount === 0) {
        return res.status(404).json({
          error: 'Retainer not found or not archived'
        });
      }

      const retainer = result.rows[0];

      await insertRetainerHistory(retainer.retainer_id, {
        event_type: 'restored',
        new_fee_amount: retainer.fee_amount,
        new_renewal_date: retainer.renewal_date,
        new_status: retainer.status,
        note: 'Retainer restored from archive',
        performed_by: req.user.user_id
      });

      await writeAudit({
        actorUserId: req.user.user_id,
        action: 'retainer_restored',
        entityType: 'retainer',
        entityId: String(retainer.retainer_id),
        details: { retainer_name: retainer.retainer_name },
        ipAddress: getClientIp(req),
        requestId: req.requestId
      });

      return res.json({ message: 'Retainer restored successfully', retainer });
    } catch (error) {
      return next(error);
    }
  }
);

// Renew a client retainer / subscription: updates fee, renewal date & keeps history.
app.post(
  '/api/retainers/:id/renew',
  requireDatabase,
  requireAuth,
  requirePermission('retainers.edit'),
  async (req, res, next) => {
    try {
      if (!isValidRetainerId(req.params.id)) {
        return res.status(400).json({ error: 'Invalid retainer ID' });
      }

      const body = req.body ?? {};
      const supplied = Object.keys(body);
      const allowedFields = [
        'new_fee_amount',
        'new_renewal_date',
        'new_end_date',
        'new_status',
        'note'
      ];

      if (supplied.some((field) => !allowedFields.includes(field))) {
        return res.status(400).json({ error: 'Request contains unsupported fields' });
      }

      const currentResult = await pool.query(
        `SELECT retainer_id, client_id, retainer_name, fee_amount, currency,
                billing_frequency,
                start_date::text AS start_date,
                end_date::text AS end_date,
                renewal_date::text AS renewal_date,
                status, notes
         FROM retainers
         WHERE retainer_id = $1`,
        [req.params.id]
      );

      if (currentResult.rowCount === 0) {
        return res.status(404).json({ error: 'Retainer not found' });
      }

      const current = currentResult.rows[0];

      let newFee = current.fee_amount;
      if (Object.prototype.hasOwnProperty.call(body, 'new_fee_amount')) {
        const value = body.new_fee_amount;
        if (value === null || value === '') {
          newFee = null;
        } else if (
          !['string', 'number'].includes(typeof value) ||
          !Number.isFinite(Number(value)) ||
          Number(value) < 0
        ) {
          return res.status(400).json({
            error: 'new_fee_amount must be a non-negative number or null'
          });
        } else {
          newFee = String(value);
        }
      }

      let newRenewalDate;
      if (
        Object.prototype.hasOwnProperty.call(body, 'new_renewal_date') &&
        body.new_renewal_date
      ) {
        if (!isValidRetainerDate(body.new_renewal_date)) {
          return res.status(400).json({
            error: 'new_renewal_date must be a valid YYYY-MM-DD date'
          });
        }
        newRenewalDate = body.new_renewal_date;
      } else {
        const today = new Date().toISOString().slice(0, 10);
        let candidate = current.renewal_date || current.end_date ||
          current.start_date || today;
        if (current.billing_frequency === 'one_time') {
          newRenewalDate = current.renewal_date || today;
        } else {
          candidate = retainerCycleAdd(candidate, current.billing_frequency) || today;
          let guard = 0;
          while (
            candidate < today &&
            current.billing_frequency !== 'one_time' &&
            guard < 36
          ) {
            candidate = retainerCycleAdd(candidate, current.billing_frequency) || today;
            guard += 1;
          }
          newRenewalDate = candidate;
        }
      }

      let newEndDate = current.end_date;
      if (Object.prototype.hasOwnProperty.call(body, 'new_end_date')) {
        if (body.new_end_date === null || body.new_end_date === '') {
          newEndDate = null;
        } else if (!isValidRetainerDate(body.new_end_date)) {
          return res.status(400).json({
            error: 'new_end_date must be a valid YYYY-MM-DD date'
          });
        } else {
          newEndDate = body.new_end_date;
        }
      } else if (
        current.end_date &&
        current.renewal_date &&
        current.end_date === current.renewal_date
      ) {
        newEndDate = newRenewalDate;
      }

      let newStatus = 'active';
      if (Object.prototype.hasOwnProperty.call(body, 'new_status')) {
        if (!retainerStatuses.has(body.new_status)) {
          return res.status(400).json({ error: 'Invalid retainer status' });
        }
        newStatus = body.new_status;
      }

      let note = null;
      if (body.note !== undefined && body.note !== null) {
        if (typeof body.note !== 'string' || body.note.length > 2000) {
          return res.status(400).json({ error: 'note must be a string of at most 2000 characters' });
        }
        note = body.note.trim() || null;
      }

      const result = await pool.query(
        `UPDATE retainers
         SET fee_amount = $1,
             renewal_date = $2,
             end_date = $3,
             status = $4,
             updated_at = NOW()
         WHERE retainer_id = $5
         RETURNING
           retainer_id,
           client_id,
           retainer_name,
           fee_amount,
           currency,
           billing_frequency,
           start_date::text AS start_date,
           end_date::text AS end_date,
           status,
           notes,
           plan_name,
           service_scope,
           renewal_date::text AS renewal_date,
           auto_renew,
           payment_terms,
           account_manager,
           archived_at,
           created_at,
           updated_at`,
        [newFee, newRenewalDate, newEndDate, newStatus, req.params.id]
      );

      const retainer = result.rows[0];

      await insertRetainerHistory(retainer.retainer_id, {
        event_type: 'renewed',
        old_fee_amount: current.fee_amount,
        new_fee_amount: retainer.fee_amount,
        old_end_date: current.end_date,
        new_end_date: retainer.end_date,
        old_renewal_date: current.renewal_date,
        new_renewal_date: retainer.renewal_date,
        old_status: current.status,
        new_status: retainer.status,
        note,
        performed_by: req.user.user_id
      });

      await writeAudit({
        actorUserId: req.user.user_id,
        action: 'retainer_renewed',
        entityType: 'retainer',
        entityId: String(retainer.retainer_id),
        details: {
          retainer_name: retainer.retainer_name,
          old_fee_amount: current.fee_amount,
          new_fee_amount: retainer.fee_amount,
          old_renewal_date: current.renewal_date,
          new_renewal_date: retainer.renewal_date
        },
        ipAddress: getClientIp(req),
        requestId: req.requestId
      });

      return res.json({ message: 'Retainer renewed successfully', retainer });
    } catch (error) {
      return next(error);
    }
  }
);

// Retainer renewal / change history.
app.get(
  '/api/retainers/:id/history',
  requireDatabase,
  requireAuth,
  requirePermission('retainers.view'),
  async (req, res, next) => {
    try {
      if (!isValidRetainerId(req.params.id)) {
        return res.status(400).json({ error: 'Invalid retainer ID' });
      }

      const exists = await pool.query(
        'SELECT 1 FROM retainers WHERE retainer_id = $1',
        [req.params.id]
      );

      if (exists.rowCount === 0) {
        return res.status(404).json({ error: 'Retainer not found' });
      }

      const result = await pool.query(
        `SELECT h.history_id, h.retainer_id, h.event_type,
                h.old_fee_amount, h.new_fee_amount,
                h.old_start_date::text AS old_start_date,
                h.new_start_date::text AS new_start_date,
                h.old_end_date::text AS old_end_date,
                h.new_end_date::text AS new_end_date,
                h.old_renewal_date::text AS old_renewal_date,
                h.new_renewal_date::text AS new_renewal_date,
                h.old_status, h.new_status, h.note,
                h.performed_by, u.full_name AS performed_by_name,
                h.created_at
         FROM retainer_history h
         LEFT JOIN app_users u ON u.user_id = h.performed_by
         WHERE h.retainer_id = $1
         ORDER BY h.created_at DESC, h.history_id DESC
         LIMIT 100`,
        [req.params.id]
      );

      return res.json({ history: result.rows });
    } catch (error) {
      return next(error);
    }
  }
);


app.use((req, res) => {
  res.status(404).json({ error: 'Route not found', requestId: req.requestId });
});

// Keep the error handler after the 404 handler.
app.use((error, req, res, _next) => {
  console.error('Unhandled API error:', error.message);

  const statusCode =
    Number.isInteger(error.statusCode) &&
    error.statusCode >= 400 &&
    error.statusCode <= 599
      ? error.statusCode
      : 500;

  const message =
    statusCode < 500
      ? error.message
      : 'Internal server error';

  return res.status(statusCode).json({
    error: message,
    requestId: req.requestId,
  });
});

const server = app.listen(port, () => {
  console.log(`Brandorra API listening on http://localhost:${port}`);
  if (missingDbValues.length > 0) {
    console.warn(`Database is not configured. Missing: ${missingDbValues.join(', ')}`);
  }
});

async function shutdown(signal) {
  console.log(`${signal} received; shutting down Brandorra API...`);
  server.close(async () => {
    try {
      if (pool) await pool.end();
    } finally {
      process.exit(0);
    }
  });
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));






