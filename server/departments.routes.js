export function registerDepartmentRoutes({
  app,
  pool,
  requireDatabase,
  requireAuth,
  requirePermission,
  writeAudit
}) {
  app.get('/api/departments',
    requireDatabase, requireAuth, requirePermission('departments.view'),
    async (req, res, next) => {
      try {
        const result = await pool.query(`
          SELECT department_id, department_name, description, is_active, created_at
          FROM departments
          ORDER BY department_name ASC, department_id ASC
        `);
        return res.json({ departments: result.rows, count: result.rows.length });
      } catch (error) { return next(error); }
    }
  );

  app.get('/api/departments/:id',
    requireDatabase, requireAuth, requirePermission('departments.view'),
    async (req, res, next) => {
      try {
        if (!/^[1-9]\d*$/.test(req.params.id))
          return res.status(400).json({ error: 'Invalid department ID' });

        const result = await pool.query(
          `SELECT department_id, department_name, description, is_active, created_at
           FROM departments WHERE department_id = $1`,
          [req.params.id]
        );
        if (!result.rows.length)
          return res.status(404).json({ error: 'Department not found' });

        return res.json({ department: result.rows[0] });
      } catch (error) { return next(error); }
    }
  );

  app.post('/api/departments',
    requireDatabase, requireAuth, requirePermission('departments.create'),
    async (req, res, next) => {
      try {
        const body = req.body ?? {};
        const allowed = ['department_name', 'description', 'is_active'];
        if (Object.keys(body).some(key => !allowed.includes(key)))
          return res.status(400).json({ error: 'Request contains unsupported fields' });

        const name = typeof body.department_name === 'string'
          ? body.department_name.trim() : '';
        if (!name)
          return res.status(400).json({ error: 'department_name is required' });

        if (body.description != null && typeof body.description !== 'string')
          return res.status(400).json({ error: 'description must be a string or null' });
        if (body.is_active !== undefined && typeof body.is_active !== 'boolean')
          return res.status(400).json({ error: 'is_active must be a boolean' });

        const result = await pool.query(
          `INSERT INTO departments (department_name, description, is_active)
           VALUES ($1, $2, $3)
           RETURNING department_id, department_name, description, is_active, created_at`,
          [name, typeof body.description === 'string' ? body.description.trim() || null : null,
            body.is_active ?? true]
        );
        const department = result.rows[0];

        await writeAudit({
          actorUserId: req.user.user_id,
          action: 'department_created',
          entityType: 'department',
          entityId: String(department.department_id),
          details: { department_name: department.department_name },
          requestId: req.requestId,
          ipAddress: req.ip
        });
        return res.status(201).json({ department });
      } catch (error) {
        if (error.code === '23505')
          return res.status(409).json({ error: 'A department with this name already exists' });
        return next(error);
      }
    }
  );

  app.patch('/api/departments/:id',
    requireDatabase, requireAuth, requirePermission('departments.edit'),
    async (req, res, next) => {
      try {
        if (!/^[1-9]\d*$/.test(req.params.id))
          return res.status(400).json({ error: 'Invalid department ID' });

        const body = req.body ?? {};
        const allowed = ['department_name', 'description', 'is_active'];
        const fields = Object.keys(body);
        if (!fields.length || fields.some(key => !allowed.includes(key)))
          return res.status(400).json({ error: 'Provide at least one valid department field to update' });

        const updates = [];
        const values = [];
        for (const field of fields) {
          const value = body[field];
          if (field === 'department_name') {
            if (typeof value !== 'string' || !value.trim())
              return res.status(400).json({ error: 'department_name cannot be empty' });
            values.push(value.trim());
          } else if (field === 'description') {
            if (value !== null && typeof value !== 'string')
              return res.status(400).json({ error: 'description must be a string or null' });
            values.push(typeof value === 'string' ? value.trim() || null : null);
          } else {
            if (typeof value !== 'boolean')
              return res.status(400).json({ error: 'is_active must be a boolean' });
            values.push(value);
          }
          updates.push(`${field} = $${values.length}`);
        }
        values.push(req.params.id);

        const result = await pool.query(
          `UPDATE departments SET ${updates.join(', ')}
           WHERE department_id = $${values.length}
           RETURNING department_id, department_name, description, is_active, created_at`,
          values
        );
        if (!result.rows.length)
          return res.status(404).json({ error: 'Department not found' });

        const department = result.rows[0];
        await writeAudit({
          actorUserId: req.user.user_id,
          action: 'department_updated',
          entityType: 'department',
          entityId: String(department.department_id),
          details: { updated_fields: fields },
          requestId: req.requestId,
          ipAddress: req.ip
        });
        return res.json({ department });
      } catch (error) {
        if (error.code === '23505')
          return res.status(409).json({ error: 'A department with this name already exists' });
        return next(error);
      }
    }
  );

  app.delete('/api/departments/:id',
    requireDatabase, requireAuth, requirePermission('departments.delete'),
    async (req, res, next) => {
      try {
        if (!/^[1-9]\d*$/.test(req.params.id))
          return res.status(400).json({ error: 'Invalid department ID' });

        const result = await pool.query(
          `DELETE FROM departments WHERE department_id = $1
           RETURNING department_id, department_name`,
          [req.params.id]
        );
        if (!result.rows.length)
          return res.status(404).json({ error: 'Department not found' });

        const department = result.rows[0];
        await writeAudit({
          actorUserId: req.user.user_id,
          action: 'department_deleted',
          entityType: 'department',
          entityId: String(department.department_id),
          details: { department_name: department.department_name },
          requestId: req.requestId,
          ipAddress: req.ip
        });
        return res.json({ message: 'Department deleted successfully', department });
      } catch (error) {
        if (error.code === '23503' || error.code === '23001')
          return res.status(409).json({
            error: 'Cannot delete this department because it is referenced by users, employees, or projects'
          });
        return next(error);
      }
    }
  );
}
