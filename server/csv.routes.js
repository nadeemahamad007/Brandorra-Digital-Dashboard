import multer from 'multer';
import { parse } from 'csv-parse/sync';

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 2 * 1024 * 1024, files: 1 },
  fileFilter: (req, file, cb) => {
    if (!file.originalname.toLowerCase().endsWith('.csv')) {
      return cb(new Error('Only CSV files are allowed.'));
    }
    cb(null, true);
  }
});

const allowedFields = [
  'full_name',
  'email',
  'phone',
  'current_job_title',
  'experience_years',
  'core_skills',
  'current_ctc',
  'expected_ctc',
  'currency',
  'source_platform',
  'applied_for',
  'hiring_status',
  'assigned_to',
  'notes'
];

const numericFields = [
  'experience_years',
  'current_ctc',
  'expected_ctc'
];

const allowedSources = new Set([
  'linkedin', 'indeed', 'workindia', 'hirect',
  'referral', 'website', 'other'
]);

const allowedStatuses = new Set([
  'new_application', 'screened', 'shortlisted',
  'interview_scheduled', 'trial_task_assigned',
  'offer_extended', 'hired', 'rejected'
]);

const exportColumns = [
  'candidate_id',
  ...allowedFields,
  'created_at',
  'updated_at'
];

function handleUpload(req, res, next) {
  upload.single('file')(req, res, (err) => {
    if (err) {
      const status = err.code === 'LIMIT_FILE_SIZE' ? 413 : 400;
      return res.status(status).json({ message: err.message });
    }
    next();
  });
}

function parseCsvFile(file) {
  if (!file?.buffer) {
    throw new Error('Please upload a CSV file using the file field.');
  }

  const records = parse(file.buffer.toString('utf8'), {
    bom: true,
    skip_empty_lines: true,
    trim: true,
    relax_column_count: false
  });

  if (records.length < 2) {
    throw new Error('CSV must contain a header and at least one data row.');
  }

  const headers = records[0].map(value => String(value).trim().toLowerCase());

  if (new Set(headers).size !== headers.length) {
    throw new Error('CSV contains duplicate column headers.');
  }

  const unknown = headers.filter(header => !allowedFields.includes(header));

  if (unknown.length) {
    throw new Error(`Unsupported CSV columns: ${unknown.join(', ')}`);
  }

  if (!headers.includes('full_name')) {
    throw new Error('The full_name column is required.');
  }

  if (records.length - 1 > 2000) {
    throw new Error('Maximum 2,000 candidate rows are allowed per import.');
  }

  const rows = records.slice(1).map((values, index) => {
    const row = { _rowNumber: index + 2 };

    headers.forEach((header, columnIndex) => {
      row[header] = String(values[columnIndex] ?? '').trim();
    });

    return row;
  });

  return { headers, rows };
}

function validateRow(row, mode) {
  const errors = [];
  const data = {};

  for (const field of allowedFields) {
    if (!(field in row)) continue;

    const value = row[field] === '' ? null : row[field];

    if (numericFields.includes(field)) {
      if (value === null) {
        data[field] = null;
      } else {
        const number = Number(value);
        if (!Number.isFinite(number) || number < 0) {
          errors.push(`${field} must be a non-negative number.`);
        } else {
          data[field] = number;
        }
      }
      continue;
    }

    if (field === 'assigned_to') {
      if (value === null) {
        data[field] = null;
      } else if (!/^[1-9]\d*$/.test(value)) {
        errors.push('assigned_to must be a positive user ID.');
      } else {
        data[field] = Number(value);
      }
      continue;
    }

    data[field] = value;
  }

  if (!data.full_name) {
    errors.push('full_name is required.');
  }

  if (data.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.email)) {
    errors.push('email format is invalid.');
  }

  if (mode === 'update_matching' && !data.email) {
    errors.push('email is required for update matching.');
  }

  if ('currency' in row) data.currency = (data.currency || 'INR').toUpperCase();
  if (data.currency !== undefined && data.currency !== null && !/^[A-Z]{3}$/.test(data.currency)) {
    errors.push('currency must contain exactly 3 letters.');
  }

  if ('source_platform' in row) data.source_platform = (data.source_platform || 'other').toLowerCase();
  if (data.source_platform !== undefined && data.source_platform !== null && !allowedSources.has(data.source_platform)) {
    errors.push('source_platform is not supported.');
  }

  if ('hiring_status' in row) data.hiring_status = (data.hiring_status || 'new_application').toLowerCase();
  if (data.hiring_status !== undefined && data.hiring_status !== null && !allowedStatuses.has(data.hiring_status)) {
    errors.push('hiring_status is not supported.');
  }

  return { data, errors };
}

async function validateAssignedUsers(client, rows) {
  const ids = [...new Set(
    rows
      .map(row => row.data.assigned_to)
      .filter(id => id !== null && id !== undefined)
  )];

  if (!ids.length) return;

  const result = await client.query(
    'SELECT user_id FROM app_users WHERE user_id = ANY($1::bigint[])',
    [ids]
  );

  const validIds = new Set(result.rows.map(row => Number(row.user_id)));

  for (const row of rows) {
    const id = row.data.assigned_to;
    if (id && !validIds.has(id)) {
      row.errors.push(`assigned_to user ID ${id} does not exist.`);
    }
  }
}

async function findEmailMatches(client, rows) {
  const emails = [...new Set(
    rows.map(row => row.data.email?.toLowerCase()).filter(Boolean)
  )];

  if (!emails.length) return new Map();

  const result = await client.query(
    `SELECT candidate_id, email
     FROM candidates
     WHERE LOWER(email) = ANY($1::text[])`,
    [emails]
  );

  const matches = new Map();

  for (const candidate of result.rows) {
    const email = candidate.email.toLowerCase();
    if (!matches.has(email)) matches.set(email, []);
    matches.get(email).push(candidate);
  }

  return matches;
}

function detectCsvDuplicates(rows) {
  const seen = new Set();

  for (const row of rows) {
    const email = row.data.email?.toLowerCase();
    if (!email) continue;

    if (seen.has(email)) {
      row.errors.push('Duplicate email found in this CSV file.');
    } else {
      seen.add(email);
    }
  }
}

function csvCell(value) {
  let text = value === null || value === undefined ? '' : String(value);

  if (/^[\s]*[=+\-@\t\r]/.test(text)) {
    text = "'" + text;
  }

  return `"${text.replace(/"/g, '""')}"`;
}

export function registerCsvRoutes({
  app,
  pool,
  requireDatabase,
  requireAuth,
  requirePermission,
  writeAudit
}) {
  app.post(
    '/api/csv/candidates/preview',
    requireDatabase,
    requireAuth,
    requirePermission('csv.import'),
    handleUpload,
    async (req, res) => {
      try {
        const { rows } = parseCsvFile(req.file);

        const prepared = rows.map(row => {
          const result = validateRow(row, 'preview');
          return {
            rowNumber: row._rowNumber,
            data: result.data,
            errors: result.errors
          };
        });

        const client = await pool.connect();

        try {
          await validateAssignedUsers(client, prepared);
          detectCsvDuplicates(prepared);

          const matches = await findEmailMatches(client, prepared);

          const preview = prepared.map(row => {
            const email = row.data.email?.toLowerCase();
            const existing = email ? matches.get(email) || [] : [];

            let matchStatus = 'new';

            if (existing.length === 1) matchStatus = 'existing';
            if (existing.length > 1) {
              matchStatus = 'ambiguous_existing_match';
              row.errors.push('Multiple existing candidates have this email.');
            }

            return {
              rowNumber: row.rowNumber,
              full_name: row.data.full_name,
              email: row.data.email,
              matchStatus,
              errors: row.errors
            };
          });

          const errorCount = preview.filter(row => row.errors.length).length;

          res.json({
            success: true,
            totalRows: preview.length,
            validRows: preview.length - errorCount,
            invalidRows: errorCount,
            preview
          });
        } finally {
          client.release();
        }
      } catch (error) {
        res.status(400).json({ message: error.message });
      }
    }
  );

  app.post(
    '/api/csv/candidates/import',
    requireDatabase,
    requireAuth,
    requirePermission('csv.import'),
    handleUpload,
    async (req, res) => {
      const mode = req.body?.mode;

      if (!['new_only', 'update_matching'].includes(mode)) {
        return res.status(400).json({
          message: 'mode must be new_only or update_matching.'
        });
      }

      const client = await pool.connect();

      try {
        const { rows } = parseCsvFile(req.file);

        const prepared = rows.map(row => {
          const result = validateRow(row, mode);
          return {
            rowNumber: row._rowNumber,
            data: result.data,
            errors: result.errors
          };
        });

        await client.query('BEGIN');

        await validateAssignedUsers(client, prepared);
        detectCsvDuplicates(prepared);

        const matches = await findEmailMatches(client, prepared);

        for (const row of prepared) {
          const email = row.data.email?.toLowerCase();
          const existing = email ? matches.get(email) || [] : [];

          if (existing.length > 1) {
            row.errors.push('Multiple existing candidates have this email; resolve duplicates first.');
          }

          if (mode === 'update_matching' && existing.length === 1) {
            row.matchId = existing[0].candidate_id;
          }

          if (mode === 'new_only' && existing.length) {
            row.skipExisting = true;
          }
        }

        const invalidRows = prepared.filter(row => row.errors.length);

        if (invalidRows.length) {
          await client.query('ROLLBACK');
          return res.status(422).json({
            message: 'Import stopped. Correct the invalid rows and try again. No records were changed.',
            invalidRows: invalidRows.map(row => ({
              rowNumber: row.rowNumber,
              errors: row.errors
            }))
          });
        }

        let inserted = 0;
        let updated = 0;
        let skipped = 0;

        for (const row of prepared) {
          if (row.skipExisting) {
            skipped++;
            continue;
          }

          const data = row.data;

          if (row.matchId) {
            const fields = allowedFields.filter(field =>
              Object.prototype.hasOwnProperty.call(data, field) &&
              data[field] !== null &&
              field !== 'email'
            );

            if (fields.length) {
              const assignments = fields.map(
                (field, index) => `"${field}" = $${index + 1}`
              );

              const values = fields.map(field => data[field]);

              assignments.push('updated_at = NOW()');

              values.push(row.matchId);

              await client.query(
                `UPDATE candidates
                 SET ${assignments.join(', ')}
                 WHERE candidate_id = $${values.length}`,
                values
              );
              updated++;
            } else {
              skipped++;
            }
          } else {
            const fields = allowedFields.filter(field =>
              Object.prototype.hasOwnProperty.call(data, field)
            );

            const values = fields.map(field => data[field]);
            const placeholders = fields.map((_, index) => `$${index + 1}`);

            await client.query(
              `INSERT INTO candidates (${fields.join(', ')}, created_at, updated_at)
               VALUES (${placeholders.join(', ')}, NOW(), NOW())`,
              values
            );
            inserted++;
          }
        }

        await client.query(
          `INSERT INTO audit_logs
            (actor_user_id, action, entity_type, entity_id, details, ip_address, request_id)
           VALUES ($1, $2, $3, NULL, $4::jsonb, $5, $6)`,
          [
            req.user.user_id,
            'candidate_csv_imported',
            'candidate_import',
            JSON.stringify({
              mode,
              totalRows: prepared.length,
              inserted,
              updated,
              skipped
            }),
            req.ip,
            req.requestId || null
          ]
        );

        await client.query('COMMIT');

        res.json({
          success: true,
          mode,
          totalRows: prepared.length,
          inserted,
          updated,
          skipped
        });
      } catch (error) {
        await client.query('ROLLBACK').catch(() => {});
        res.status(400).json({ message: error.message });
      } finally {
        client.release();
      }
    }
  );

  app.get(
    '/api/csv/candidates/export',
    requireDatabase,
    requireAuth,
    requirePermission('csv.export'),
    async (req, res) => {
      try {
        const result = await pool.query(
          `SELECT ${exportColumns.map(column => `"${column}"`).join(', ')}
           FROM candidates
           ORDER BY candidate_id`
        );

        const lines = [
          exportColumns.map(csvCell).join(','),
          ...result.rows.map(row =>
            exportColumns.map(column => csvCell(row[column])).join(',')
          )
        ];

        await writeAudit({
          actorUserId: req.user.user_id,
          action: 'candidate_csv_exported',
          entityType: 'candidate_export',
          entityId: null,
          details: { exportedRows: result.rowCount },
          ipAddress: req.ip,
          requestId: req.requestId
        });

        res.setHeader('Content-Type', 'text/csv; charset=utf-8');
        res.setHeader(
          'Content-Disposition',
          'attachment; filename="brandorra_candidates.csv"'
        );

        res.send('\uFEFF' + lines.join('\r\n'));
      } catch (error) {
        res.status(500).json({ message: 'Candidate CSV export failed.' });
      }
    }
  );
}
