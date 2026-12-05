
import multer from 'multer';
import path from 'node:path';
import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import yauzl from 'yauzl';
import { fileURLToPath } from 'node:url';

const MAX_FILE_SIZE = 10 * 1024 * 1024;

const CURRENT_FILE = fileURLToPath(import.meta.url);
const CURRENT_DIR = path.dirname(CURRENT_FILE);

const STORAGE_DIR = path.resolve(
  CURRENT_DIR,
  '..',
  'private_uploads',
  'resumes'
);

const ALLOWED_TYPES = {
  '.pdf': {
    mime: 'application/pdf',
    signature: (buffer) =>
      buffer.subarray(0, 5).toString() === '%PDF-',
  },
  '.doc': {
    mime: 'application/msword',
    signature: (buffer) =>
      buffer.subarray(0, 8).equals(
        Buffer.from('D0CF11E0A1B11AE1', 'hex')
      ),
  },
  '.docx': {
    mime: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    signature: (buffer) =>
      buffer.length >= 4 &&
      buffer[0] === 0x50 &&
      buffer[1] === 0x4b &&
      [0x03, 0x05, 0x07].includes(buffer[2]) &&
      [0x04, 0x06, 0x08].includes(buffer[3]),
  },
};

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: MAX_FILE_SIZE,
    files: 1,
  },
  fileFilter: (_req, file, callback) => {
    const extension = path.extname(file.originalname).toLowerCase();
    const type = ALLOWED_TYPES[extension];

    if (!type || file.mimetype !== type.mime) {
      return callback(
        new Error('Only valid PDF, DOC and DOCX files are accepted.')
      );
    }

    callback(null, true);
  },
});

function handleResumeUpload(req, res, next) {
  upload.single('resume')(req, res, (error) => {
    if (!error) return next();

    if (error instanceof multer.MulterError) {
      const status = error.code === 'LIMIT_FILE_SIZE' ? 413 : 400;

      return res.status(status).json({
        error: error.code === 'LIMIT_FILE_SIZE'
          ? 'File exceeds the 10 MB upload limit.'
          : error.message,
      });
    }

    return res.status(400).json({
      error: error.message || 'Invalid resume upload.',
    });
  });
}

function validId(value) {
  return typeof value === 'string' && /^[1-9]\d*$/.test(value);
}

function safeFilename(filename) {
  return path.basename(filename)
    .replace(/[^\w.\- ]/g, '_')
    .slice(0, 180);
}

function validateDocx(buffer) {
  return new Promise((resolve) => {
    yauzl.fromBuffer(
      buffer,
      { lazyEntries: true, autoClose: true },
      (error, zipFile) => {
        if (error || !zipFile) {
          return resolve(false);
        }

        const requiredEntries = new Set([
          '[Content_Types].xml',
          'word/document.xml',
        ]);

        zipFile.on('error', () => resolve(false));

        zipFile.on('entry', (entry) => {
          requiredEntries.delete(entry.fileName);

          if (requiredEntries.size === 0) {
            zipFile.close();
            return resolve(true);
          }

          zipFile.readEntry();
        });

        zipFile.on('end', () => {
          resolve(requiredEntries.size === 0);
        });

        zipFile.readEntry();
      }
    );
  });
}

async function getFileType(file) {
  const extension = path.extname(file.originalname).toLowerCase();
  const type = ALLOWED_TYPES[extension];

  if (!type || !type.signature(file.buffer)) {
    return null;
  }

  if (extension === '.docx') {
    const isValidDocx = await validateDocx(file.buffer);

    if (!isValidDocx) {
      return null;
    }
  }

  return { extension, type };
}

function asyncRoute(handler) {
  return (req, res, next) => {
    Promise.resolve(handler(req, res, next)).catch(next);
  };
}

async function readStoredResume(filePath) {
  try {
    return await fs.readFile(filePath);
  } catch (error) {
    if (error.code === 'ENOENT') {
      const notFoundError = new Error('Stored resume file not found');
      notFoundError.statusCode = 404;
      throw notFoundError;
    }

    throw error;
  }
}

export function registerResumeRoutes({
  app,
  pool,
  requireDatabase,
  requireAuth,
  requirePermission,
  writeAudit,
  writeAuditTransaction
}) {
  // List resume metadata for a candidate.
  app.get(
    '/api/candidates/:candidateId/resumes',
    requireDatabase,
    requireAuth,
    requirePermission('resumes.view'),
    asyncRoute(async (req, res) => {
      const { candidateId } = req.params;

      if (!validId(candidateId)) {
        return res.status(400).json({ error: 'Invalid candidate ID' });
      }

      const candidate = await pool.query(
        'SELECT candidate_id FROM candidates WHERE candidate_id = $1',
        [candidateId]
      );

      if (!candidate.rowCount) {
        return res.status(404).json({ error: 'Candidate not found' });
      }

      const result = await pool.query(
        `SELECT resume_id, candidate_id, original_filename,
                mime_type, file_size_bytes, uploaded_by,
                uploaded_at, is_current
         FROM resumes
         WHERE candidate_id = $1
           AND deleted_at IS NULL
         ORDER BY uploaded_at DESC, resume_id DESC`,
        [candidateId]
      );

      return res.json({ resumes: result.rows });
    })
  );

  // Upload a new resume or replace the current resume.
  app.post(
    '/api/candidates/:candidateId/resumes',
    requireDatabase,
    requireAuth,
    requirePermission('resumes.manage'),
    handleResumeUpload,
    asyncRoute(async (req, res) => {
      const { candidateId } = req.params;   

      if (!validId(candidateId)) {
        return res.status(400).json({ error: 'Invalid candidate ID' });
      }

      if (!req.file) {
        return res.status(400).json({
          error: 'Attach a resume using the "resume" field.',
        });
      }

      const fileType = await getFileType(req.file);

      if (!fileType) {
        return res.status(400).json({
          error: 'File signature does not match a supported document.',
        });
      }

      const candidate = await pool.query(
        `SELECT candidate_id
         FROM candidates
         WHERE candidate_id = $1
           AND archived_at IS NULL`,
        [candidateId]
      );

      if (!candidate.rowCount) {
        return res.status(404).json({
          error: 'Active candidate not found',
        });
      }

      await fs.mkdir(STORAGE_DIR, { recursive: true });

      const storageKey =
        `${crypto.randomUUID()}${fileType.extension}`;

      const filePath = path.join(STORAGE_DIR, storageKey);

      await fs.writeFile(filePath, req.file.buffer, {
        flag: 'wx',
        mode: 0o600,
      });

      let client;
      let transactionStarted = false;
      let savedResume;

      try {
        client = await pool.connect();

        await client.query('BEGIN');
        transactionStarted = true;

        // Lock the candidate row to serialize resume replacements.
const lockedCandidate = await client.query(
  `SELECT candidate_id
   FROM candidates
   WHERE candidate_id = $1
     AND archived_at IS NULL
   FOR UPDATE`,
  [candidateId]
);

if (!lockedCandidate.rowCount) {
  const error = new Error('Active candidate not found');
  error.statusCode = 404;
  throw error;
}

        await client.query(
          `UPDATE resumes
           SET is_current = FALSE
           WHERE candidate_id = $1
             AND is_current = TRUE`,
          [candidateId]
        );

        const inserted = await client.query(
          `INSERT INTO resumes
            (candidate_id, original_filename, storage_key,
             mime_type, file_size_bytes, uploaded_by, is_current)
           VALUES ($1, $2, $3, $4, $5, $6, TRUE)
           RETURNING resume_id, candidate_id, original_filename,
                     mime_type, file_size_bytes, uploaded_by,
                     uploaded_at, is_current`,
          [
            candidateId,
            safeFilename(req.file.originalname),
            storageKey,
            fileType.type.mime,
            req.file.size,
            req.user.user_id,
          ]
        );

        savedResume = inserted.rows[0];

        await client.query('COMMIT');
        transactionStarted = false;
      } catch (error) {
        if (transactionStarted) {
          await client.query('ROLLBACK').catch(() => {});
        }

        await fs.unlink(filePath).catch(() => {});
        throw error;
      } finally {
        client?.release();
      }

      await writeAudit({
        actorUserId: req.user.user_id,
        action: 'resume_uploaded',
        entityType: 'resume',
        entityId: String(savedResume.resume_id),
        details: {
          candidateId: String(candidateId),
          filename: savedResume.original_filename,
          fileSizeBytes: Number(savedResume.file_size_bytes),
        },
        ipAddress: req.ip,
        requestId: req.requestId,
      });

      return res.status(201).json({
        message: 'Resume uploaded successfully',
        resume: savedResume,
      });
    })
  );


  // List resumes currently in Trash.
  app.get(
    '/api/resumes/trash',
    requireDatabase,
    requireAuth,
    requirePermission('resumes.view'),
    asyncRoute(async (req, res) => {
      const result = await pool.query(
        `SELECT r.resume_id, r.candidate_id, c.full_name AS candidate_name,
                r.original_filename, r.mime_type, r.file_size_bytes,
                r.uploaded_at, r.deleted_at, r.deleted_by,
                r.deleted_with_candidate
         FROM resumes r
         JOIN candidates c ON c.candidate_id = r.candidate_id
         WHERE r.deleted_at IS NOT NULL
         ORDER BY r.deleted_at DESC, r.resume_id DESC
         LIMIT 200`
      );

      return res.json({
        resumes: result.rows,
        count: result.rows.length
      });
    })
  );

  // Move a resume to Trash without deleting its stored file.
  app.delete(
    '/api/resumes/:resumeId',
    requireDatabase,
    requireAuth,
    requirePermission('resumes.manage'),
    asyncRoute(async (req, res) => {
      const { resumeId } = req.params;

      if (!validId(resumeId)) {
        return res.status(400).json({ error: 'Invalid resume ID' });
      }

      const lookup = await pool.query(
        `SELECT candidate_id
         FROM resumes
         WHERE resume_id = $1
           AND deleted_at IS NULL`,
        [resumeId]
      );

      if (!lookup.rowCount) {
        return res.status(404).json({
          error: 'Active resume not found'
        });
      }

      const client = await pool.connect();
      let transactionStarted = false;

      try {
        await client.query('BEGIN');
        transactionStarted = true;

        const candidateId = lookup.rows[0].candidate_id;

        await client.query(
          `SELECT candidate_id
           FROM candidates
           WHERE candidate_id = $1
           FOR UPDATE`,
          [candidateId]
        );

        const locked = await client.query(
          `SELECT resume_id, candidate_id, original_filename, is_current
           FROM resumes
           WHERE resume_id = $1
             AND deleted_at IS NULL
           FOR UPDATE`,
          [resumeId]
        );

        if (!locked.rowCount) {
          const error = new Error('Resume not found or already in Trash');
          error.statusCode = 404;
          throw error;
        }

        const resume = locked.rows[0];

        await client.query(
          `UPDATE resumes
           SET deleted_at = NOW(),
               deleted_by = $1,
               deleted_with_candidate = FALSE,
               is_current = FALSE
           WHERE resume_id = $2`,
          [req.user.user_id, resumeId]
        );

        if (resume.is_current) {
          const replacement = await client.query(
            `SELECT resume_id
             FROM resumes
             WHERE candidate_id = $1
               AND deleted_at IS NULL
             ORDER BY uploaded_at DESC, resume_id DESC
             LIMIT 1`,
            [candidateId]
          );

          if (replacement.rowCount) {
            await client.query(
              `UPDATE resumes
               SET is_current = (resume_id = $2)
               WHERE candidate_id = $1
                 AND deleted_at IS NULL`,
              [candidateId, replacement.rows[0].resume_id]
            );
          }
        }

        await writeAuditTransaction(client, {
          actorUserId: req.user.user_id,
          action: 'resume_trashed',
          entityType: 'resume',
          entityId: String(resumeId),
          details: {
            candidateId: String(candidateId),
            filename: resume.original_filename
          },
          ipAddress: req.ip,
          requestId: req.requestId
        });

        await client.query('COMMIT');
        transactionStarted = false;

        return res.json({
          message: 'Resume moved to Trash successfully',
          resumeId: String(resumeId)
        });
      } catch (error) {
        if (transactionStarted) {
          await client.query('ROLLBACK').catch(() => {});
        }
        throw error;
      } finally {
        client.release();
      }
    })
  );

  // Restore a resume from Trash.
  app.post(
    '/api/resumes/:resumeId/restore',
    requireDatabase,
    requireAuth,
    requirePermission('resumes.manage'),
    asyncRoute(async (req, res) => {
      const { resumeId } = req.params;

      if (!validId(resumeId)) {
        return res.status(400).json({ error: 'Invalid resume ID' });
      }

      const lookup = await pool.query(
        `SELECT candidate_id
         FROM resumes
         WHERE resume_id = $1
           AND deleted_at IS NOT NULL`,
        [resumeId]
      );

      if (!lookup.rowCount) {
        return res.status(404).json({
          error: 'Trashed resume not found'
        });
      }

      const candidateId = lookup.rows[0].candidate_id;
      const client = await pool.connect();
      let transactionStarted = false;

      try {
        await client.query('BEGIN');
        transactionStarted = true;

        const candidate = await client.query(
          `SELECT candidate_id, archived_at
           FROM candidates
           WHERE candidate_id = $1
           FOR UPDATE`,
          [candidateId]
        );

        if (!candidate.rowCount) {
          const error = new Error('Candidate not found');
          error.statusCode = 404;
          throw error;
        }

        if (candidate.rows[0].archived_at) {
          const error = new Error(
            'Restore the candidate before restoring this resume'
          );
          error.statusCode = 409;
          throw error;
        }

        const locked = await client.query(
          `SELECT resume_id, original_filename
           FROM resumes
           WHERE resume_id = $1
             AND deleted_at IS NOT NULL
           FOR UPDATE`,
          [resumeId]
        );

        if (!locked.rowCount) {
          const error = new Error('Resume is no longer in Trash');
          error.statusCode = 404;
          throw error;
        }

        const current = await client.query(
          `SELECT resume_id
           FROM resumes
           WHERE candidate_id = $1
             AND is_current = TRUE
             AND deleted_at IS NULL
           LIMIT 1`,
          [candidateId]
        );

        const restored = await client.query(
          `UPDATE resumes
           SET deleted_at = NULL,
               deleted_by = NULL,
               deleted_with_candidate = FALSE,
               is_current = $2
           WHERE resume_id = $1
           RETURNING resume_id, candidate_id, original_filename,
                     mime_type, file_size_bytes, uploaded_at, is_current`,
          [resumeId, !current.rowCount]
        );

        await writeAuditTransaction(client, {
          actorUserId: req.user.user_id,
          action: 'resume_restored',
          entityType: 'resume',
          entityId: String(resumeId),
          details: {
            candidateId: String(candidateId),
            filename: locked.rows[0].original_filename
          },
          ipAddress: req.ip,
          requestId: req.requestId
        });

        await client.query('COMMIT');
        transactionStarted = false;

        return res.json({
          message: 'Resume restored successfully',
          resume: restored.rows[0]
        });
      } catch (error) {
        if (transactionStarted) {
          await client.query('ROLLBACK').catch(() => {});
        }
        throw error;
      } finally {
        client.release();
      }
    })
  );
  // Authenticated PDF preview.
  app.get(
    '/api/resumes/:resumeId/preview',
    requireDatabase,
    requireAuth,
    requirePermission('resumes.view'),
    asyncRoute(async (req, res) => {
      const { resumeId } = req.params;

      if (!validId(resumeId)) {
        return res.status(400).json({ error: 'Invalid resume ID' });
      }

      const result = await pool.query(
        `SELECT storage_key, original_filename, mime_type
         FROM resumes
         WHERE resume_id = $1
           AND deleted_at IS NULL`,
        [resumeId]
      );

      if (!result.rowCount) {
        return res.status(404).json({ error: 'Resume not found' });
      }

      const resume = result.rows[0];

      if (resume.mime_type !== 'application/pdf') {
        return res.status(415).json({
          error: 'Inline preview is supported only for PDF files. Use the download endpoint for Word documents.',
        });
      }

      const filePath = path.join(STORAGE_DIR, resume.storage_key);
      const file = await readStoredResume(filePath);

      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader('Content-Length', file.length);
      res.setHeader(
        'Content-Disposition',
        `inline; filename="resume-${resumeId}.pdf"`
      );
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.setHeader('Cache-Control', 'private, no-store');

      return res.send(file);
    })
  );

  // Authenticated download for PDF, DOC and DOCX.
  app.get(
    '/api/resumes/:resumeId/download',
    requireDatabase,
    requireAuth,
    requirePermission('resumes.view'),
    asyncRoute(async (req, res) => {
      const { resumeId } = req.params;

      if (!validId(resumeId)) {
        return res.status(400).json({ error: 'Invalid resume ID' });
      }

      const result = await pool.query(
        `SELECT storage_key, original_filename, mime_type
         FROM resumes
         WHERE resume_id = $1
           AND deleted_at IS NULL`,
        [resumeId]
      );

      if (!result.rowCount) {
        return res.status(404).json({ error: 'Resume not found' });
      }

      const resume = result.rows[0];
      const filePath = path.join(STORAGE_DIR, resume.storage_key);
      const file = await readStoredResume(filePath);

      res.setHeader('Content-Type', resume.mime_type);
      res.setHeader('Content-Length', file.length);
      res.setHeader(
        'Content-Disposition',
        `attachment; filename="resume-${resumeId}${path.extname(resume.storage_key)}"`
      );
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.setHeader('Cache-Control', 'private, no-store');

      return res.send(file);
    })
  );
}



