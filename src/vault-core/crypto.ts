import crypto from 'node:crypto';

export const VAULT_MAGIC = 'TOKENDEX_VAULT_V1';
export const BACKUP_MAGIC = 'TOKENDEX_BACKUP_V1';

const AES_ALGORITHM = 'aes-256-gcm';
const KEY_LENGTH = 32;
const IV_LENGTH = 12;
const SALT_LENGTH = 16;

// scrypt parameters tuned for strong offline resistance while staying fast (~50-120ms) on desktop
const SCRYPT_PARAMS = {
  N: 32768,
  r: 8,
  p: 1,
  maxmem: 64 * 1024 * 1024,
} as const;

export interface EncryptedBlob {
  iv: string; // base64
  authTag: string; // base64
  ciphertext: string; // base64
}

export interface PasswordWrappedEnvelope {
  mode: 'password';
  kdf: 'scrypt';
  kdfParams: {
    N: number;
    r: number;
    p: number;
  };
  salt: string; // base64
  payload: EncryptedBlob;
}

export interface LocalWrappedEnvelope {
  mode: 'local';
  protector: string;
  wrappedKey: string; // base64 of SecretProtector.protect(masterKey)
  payload: EncryptedBlob;
}

export interface VaultFileEnvelope {
  magic: typeof VAULT_MAGIC;
  formatVersion: 1;
  envelope: PasswordWrappedEnvelope | LocalWrappedEnvelope;
}

export interface BackupFileEnvelope {
  magic: typeof BACKUP_MAGIC;
  formatVersion: 1;
  kdf: 'scrypt';
  kdfParams: {
    N: number;
    r: number;
    p: number;
  };
  salt: string;
  payload: EncryptedBlob;
}

export function generateRandomKey(): Buffer {
  return crypto.randomBytes(KEY_LENGTH);
}

export function deriveKeyFromPassword(
  password: string,
  salt: Buffer,
  params: { N: number; r: number; p: number } = {
    N: SCRYPT_PARAMS.N,
    r: SCRYPT_PARAMS.r,
    p: SCRYPT_PARAMS.p,
  }
): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    crypto.scrypt(
      Buffer.from(password, 'utf8'),
      salt,
      KEY_LENGTH,
      {
        N: params.N,
        r: params.r,
        p: params.p,
        maxmem: SCRYPT_PARAMS.maxmem,
      },
      (err, derivedKey) => {
        if (err) {
          reject(err);
          return;
        }
        resolve(derivedKey);
      }
    );
  });
}

export function encryptWithKey(
  plaintext: Buffer | string,
  key: Buffer,
  aad?: string
): EncryptedBlob {
  if (key.length !== KEY_LENGTH) {
    throw new Error(`Invalid encryption key length: expected ${KEY_LENGTH} bytes.`);
  }
  const iv = crypto.randomBytes(IV_LENGTH);
  const cipher = crypto.createCipheriv(AES_ALGORITHM, key, iv);
  if (aad) {
    cipher.setAAD(Buffer.from(aad, 'utf8'));
  }
  const input = typeof plaintext === 'string' ? Buffer.from(plaintext, 'utf8') : plaintext;
  const encrypted = Buffer.concat([cipher.update(input), cipher.final()]);
  const authTag = cipher.getAuthTag();

  return {
    iv: iv.toString('base64'),
    authTag: authTag.toString('base64'),
    ciphertext: encrypted.toString('base64'),
  };
}

export function decryptWithKey(
  blob: EncryptedBlob,
  key: Buffer,
  aad?: string
): Buffer {
  if (key.length !== KEY_LENGTH) {
    throw new Error(`Invalid decryption key length: expected ${KEY_LENGTH} bytes.`);
  }
  const iv = Buffer.from(blob.iv, 'base64');
  const authTag = Buffer.from(blob.authTag, 'base64');
  const ciphertext = Buffer.from(blob.ciphertext, 'base64');

  const decipher = crypto.createDecipheriv(AES_ALGORITHM, key, iv);
  if (aad) {
    decipher.setAAD(Buffer.from(aad, 'utf8'));
  }
  decipher.setAuthTag(authTag);

  return Buffer.concat([decipher.update(ciphertext), decipher.final()]);
}

export async function encryptWithPassword(
  plaintext: string,
  password: string,
  aad: string
): Promise<{
  salt: string;
  kdfParams: { N: number; r: number; p: number };
  payload: EncryptedBlob;
}> {
  const salt = crypto.randomBytes(SALT_LENGTH);
  const kdfParams = { N: SCRYPT_PARAMS.N, r: SCRYPT_PARAMS.r, p: SCRYPT_PARAMS.p };
  const derivedKey = await deriveKeyFromPassword(password, salt, kdfParams);
  try {
    const payload = encryptWithKey(plaintext, derivedKey, aad);
    return {
      salt: salt.toString('base64'),
      kdfParams,
      payload,
    };
  } finally {
    derivedKey.fill(0);
  }
}

export async function decryptWithPassword(
  encrypted: {
    salt: string;
    kdfParams: { N: number; r: number; p: number };
    payload: EncryptedBlob;
  },
  password: string,
  aad: string
): Promise<string> {
  const salt = Buffer.from(encrypted.salt, 'base64');
  const derivedKey = await deriveKeyFromPassword(password, salt, encrypted.kdfParams);
  try {
    const plaintext = decryptWithKey(encrypted.payload, derivedKey, aad);
    return plaintext.toString('utf8');
  } finally {
    derivedKey.fill(0);
  }
}
