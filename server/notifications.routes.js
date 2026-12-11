const MAX_LIST = 50;

function isValidId(value) {
  return typeof value === 'string' && /^[1-9]\d*$/.test(value);
}

export function registerNotificationRoutes({
  app,
  pool,
  requireDatabase,
  requireAuth
}) {
  const base = [requireDatabase, requireAuth];

  // Personal notification feed for the signed-in user.
  app.get('/api/notifications', ...base, async (req, res) => {
    try {
      const limit = Math.min(
        Math.max(Number.parseInt(req.query.limit, 10) || 20, 1),
        MAX_LIST
      );

      const [list, unread] = await Promise.all([
        pool.query(
          `SELECT notification_id, category, title, body, tab, is_read, created_at
           FROM notifications
           WHERE user_id = $1
           ORDER BY created_at DESC, notification_id DESC
           LIMIT $2`,
          [req.user.user_id, limit]
        ),
        pool.query(
          `SELECT COUNT(*)::int AS unread_count
           FROM notifications
           WHERE user_id = $1 AND is_read = FALSE`,
          [req.user.user_id]
        )
      ]);

      return res.json({
        notifications: list.rows,
        unread_count: unread.rows[0]?.unread_count || 0
      });
    } catch (error) {
      console.error('Notification listing failed:', error.message);
      return res.status(500).json({ error: 'Unable to load notifications.' });
    }
  });

  app.post('/api/notifications/read-all', ...base, async (req, res) => {
    try {
      await pool.query(
        `UPDATE notifications SET is_read = TRUE
         WHERE user_id = $1 AND is_read = FALSE`,
        [req.user.user_id]
      );
      return res.json({ message: 'All notifications marked as read.' });
    } catch (error) {
      console.error('Notification read-all failed:', error.message);
      return res.status(500).json({ error: 'Unable to update notifications.' });
    }
  });

  app.post('/api/notifications/:id/read', ...base, async (req, res) => {
    if (!isValidId(req.params.id)) {
      return res.status(400).json({ error: 'Invalid notification ID.' });
    }

    try {
      const result = await pool.query(
        `UPDATE notifications SET is_read = TRUE
         WHERE notification_id = $1 AND user_id = $2
         RETURNING notification_id, is_read`,
        [req.params.id, req.user.user_id]
      );

      if (!result.rowCount) {
        return res.status(404).json({ error: 'Notification not found.' });
      }

      return res.json({ notification: result.rows[0] });
    } catch (error) {
      console.error('Notification read failed:', error.message);
      return res.status(500).json({ error: 'Unable to update notification.' });
    }
  });

  app.delete('/api/notifications/:id', ...base, async (req, res) => {
    if (!isValidId(req.params.id)) {
      return res.status(400).json({ error: 'Invalid notification ID.' });
    }

    try {
      const result = await pool.query(
        `DELETE FROM notifications
         WHERE notification_id = $1 AND user_id = $2
         RETURNING notification_id`,
        [req.params.id, req.user.user_id]
      );

      if (!result.rowCount) {
        return res.status(404).json({ error: 'Notification not found.' });
      }

      return res.json({ deleted: true, notification_id: Number(req.params.id) });
    } catch (error) {
      console.error('Notification delete failed:', error.message);
      return res.status(500).json({ error: 'Unable to delete notification.' });
    }
  });
}
