// Small helpers that write in-app notifications. Notification failures must
// never break the business action that triggered them, so every helper logs and
// returns instead of throwing.

const cleanText = (value, maxLength) => {
  if (value === null || value === undefined) return null;
  return String(value).trim().slice(0, maxLength) || null;
};

export async function notifyUsers(db, userIds, payload) {
  const ids = [...new Set(
    (userIds || [])
      .map((value) => Number(value))
      .filter((value) => Number.isInteger(value) && value > 0)
  )];

  if (!ids.length) return 0;

  const title = cleanText(payload?.title, 180);
  if (!title) return 0;

  try {
    const result = await db.query(
      `INSERT INTO notifications (user_id, category, title, body, tab)
       SELECT target.user_id, $2, $3, $4, $5
       FROM unnest($1::bigint[]) AS target(user_id)
       WHERE EXISTS (
         SELECT 1 FROM app_users u
         WHERE u.user_id = target.user_id
           AND u.is_active = TRUE
       )`,
      [
        ids,
        cleanText(payload.category, 40) || 'general',
        title,
        cleanText(payload.body, 2000),
        cleanText(payload.tab, 80)
      ]
    );
    return result.rowCount;
  } catch (error) {
    console.error('Notification insert failed:', error.message);
    return 0;
  }
}

export async function notifyRoles(db, roleNames, payload, options = {}) {
  if (!roleNames?.length) return 0;

  try {
    const result = await db.query(
      `SELECT DISTINCT u.user_id
       FROM app_users u
       JOIN user_roles ur ON ur.user_id = u.user_id
       JOIN roles r ON r.role_id = ur.role_id
       WHERE u.is_active = TRUE
         AND r.role_name = ANY($1::text[])`,
      [roleNames]
    );

    const excludeUserId = Number(options.excludeUserId || 0);
    const ids = result.rows
      .map((row) => row.user_id)
      .filter((id) => Number(id) !== excludeUserId);

    return notifyUsers(db, ids, payload);
  } catch (error) {
    console.error('Role notification lookup failed:', error.message);
    return 0;
  }
}

export async function getEmployeeUserId(db, employeeId) {
  try {
    const result = await db.query(
      `SELECT user_id FROM employees WHERE employee_id = $1`,
      [employeeId]
    );
    return result.rows[0]?.user_id || null;
  } catch {
    return null;
  }
}

export async function notifyEmployee(db, employeeId, payload) {
  const userId = await getEmployeeUserId(db, employeeId);
  if (!userId) return 0;
  return notifyUsers(db, [userId], payload);
}

export function formatNotificationMoney(value, currency = 'INR') {
  try {
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency,
      maximumFractionDigits: 2
    }).format(Number(value) || 0);
  } catch {
    return `${currency} ${Number(value || 0).toFixed(2)}`;
  }
}
