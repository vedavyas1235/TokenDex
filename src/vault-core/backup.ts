import {
  BACKUP_MAGIC,
  decryptWithPassword,
  encryptWithPassword,
  type BackupFileEnvelope,
} from './crypto';
import { validateSettings, validateStoredEntry, VAULT_SCHEMA_VERSION } from './schema';
import type { BackupPreview, VaultData } from './types';

export async function createEncryptedBackup(
  vaultData: VaultData,
  backupPassword: string
): Promise<string> {
  if (!backupPassword || backupPassword.length < 4) {
    throw new Error('Backup password must be at least 4 characters long.');
  }

  const payloadObj: BackupPreview = {
    exportedAt: new Date().toISOString(),
    schemaVersion: VAULT_SCHEMA_VERSION,
    entryCount: vaultData.entries.length,
    entries: vaultData.entries,
    settings: vaultData.settings,
  };

  const encrypted = await encryptWithPassword(
    JSON.stringify(payloadObj),
    backupPassword,
    BACKUP_MAGIC
  );

  const envelope: BackupFileEnvelope = {
    magic: BACKUP_MAGIC,
    formatVersion: 1,
    kdf: 'scrypt',
    kdfParams: encrypted.kdfParams,
    salt: encrypted.salt,
    payload: encrypted.payload,
  };

  return JSON.stringify(envelope, null, 2);
}

export async function parseEncryptedBackup(
  rawFileContent: string,
  backupPassword: string
): Promise<BackupPreview> {
  if (!backupPassword) {
    throw new Error('Backup password is required.');
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(rawFileContent);
  } catch {
    throw new Error('Invalid backup file: not valid JSON.');
  }

  if (!parsed || typeof parsed !== 'object') {
    throw new Error('Invalid backup file format.');
  }

  const env = parsed as Partial<BackupFileEnvelope>;
  if (env.magic !== BACKUP_MAGIC || env.formatVersion !== 1 || !env.payload || !env.salt || !env.kdfParams) {
    throw new Error('Unrecognized Token Dex backup file format.');
  }

  let plaintext: string;
  try {
    plaintext = await decryptWithPassword(
      {
        salt: env.salt,
        kdfParams: env.kdfParams,
        payload: env.payload,
      },
      backupPassword,
      BACKUP_MAGIC
    );
  } catch {
    throw new Error('Incorrect backup password or corrupted backup file.');
  }

  const data = JSON.parse(plaintext) as Record<string, unknown>;
  const rawEntries = Array.isArray(data.entries) ? data.entries : [];
  const entries = rawEntries.map((item) => validateStoredEntry(item));
  const settings = validateSettings(data.settings);

  return {
    exportedAt:
      typeof data.exportedAt === 'string' ? data.exportedAt : new Date().toISOString(),
    schemaVersion:
      typeof data.schemaVersion === 'number' ? data.schemaVersion : VAULT_SCHEMA_VERSION,
    entryCount: entries.length,
    entries,
    settings,
  };
}
