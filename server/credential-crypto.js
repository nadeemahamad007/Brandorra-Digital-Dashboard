import crypto from 'node:crypto';

const PREFIX = 'enc:v1:';
const KEY_SALT = 'brandorra-owner-tool-credentials-v1';

let cachedKey = null;
let cachedSecret = null;

function getKey() {
  const secret = process.env.OWNER_CREDENTIALS_KEY || process.env.JWT_SECRET;

  if (!secret || secret.length < 16) {
    throw new Error(
      'OWNER_CREDENTIALS_KEY (or JWT_SECRET) must be configured before storing tool passwords.'
    );
  }

  if (cachedKey && cachedSecret === secret) return cachedKey;

  cachedSecret = secret;
  cachedKey = crypto.scryptSync(secret, KEY_SALT, 32);
  return cachedKey;
}

// Encrypts a tool password with AES-256-GCM. The stored value never contains plain text.
export function encryptCredential(plainText) {
  if (plainText === null || plainText === undefined || plainText === '') return null;

  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', getKey(), iv);
  const ciphertext = Buffer.concat([
    cipher.update(String(plainText), 'utf8'),
    cipher.final()
  ]);
  const tag = cipher.getAuthTag();

  return `${PREFIX}${iv.toString('base64url')}:${tag.toString('base64url')}:${ciphertext.toString('base64url')}`;
}

// Decrypts a stored tool password. Throws when the key changed or data was tampered with.
export function decryptCredential(payload) {
  if (!payload) return null;

  if (typeof payload !== 'string' || !payload.startsWith(PREFIX)) {
    throw new Error('Stored credential is not in a supported encrypted format.');
  }

  const [ivPart, tagPart, dataPart] = payload.slice(PREFIX.length).split(':');

  if (!ivPart || !tagPart || !dataPart) {
    throw new Error('Stored credential is malformed.');
  }

  const decipher = crypto.createDecipheriv(
    'aes-256-gcm',
    getKey(),
    Buffer.from(ivPart, 'base64url')
  );
  decipher.setAuthTag(Buffer.from(tagPart, 'base64url'));

  return Buffer.concat([
    decipher.update(Buffer.from(dataPart, 'base64url')),
    decipher.final()
  ]).toString('utf8');
}
