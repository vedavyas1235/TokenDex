import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { createEncryptedBackup, parseEncryptedBackup } from './backup';
import {
  VAULT_MAGIC,
  decryptWithKey,
  deriveKeyFromPassword,
  encryptWithKey,
  generateRandomKey,
  type LocalWrappedEnvelope,
  type PasswordWrappedEnvelope,
  type VaultFileEnvelope,
} from './crypto';
import {
  VAULT_SCHEMA_VERSION,
  createEmptyVaultData,
  normalizeEntryInput,
  normalizeSavedAccounts,
  validateVaultData,
} from './schema';
import type {
  ApiKeyEntry,
  ApiKeyEntryInput,
  BackupImportMode,
  BackupImportResult,
  BackupPreview,
  SecretProtector,
  UpdatableVaultSettings,
  VaultData,
  VaultSettings,
  VaultStatus,
} from './types';

function cloneEntry(entry: ApiKeyEntry): ApiKeyEntry {
  return {
    ...entry,
    models: [...entry.models],
  };
}

interface ActivePasswordSession {
  key: Buffer;
  salt: string;
  kdfParams: { N: number; r: number; p: number };
}

function withRecordedAccount(
  settings: VaultSettings,
  provider: string,
  account: string
): VaultSettings {
  const trimmedAccount = account.trim();
  if (!trimmedAccount || trimmedAccount === 'Default') {
    return settings;
  }
  const providerKey = provider.trim().toLowerCase();
  if (!providerKey) return settings;

  const existing = settings.savedAccounts[providerKey] ?? [];
  if (existing.some((a) => a.toLowerCase() === trimmedAccount.toLowerCase())) {
    return settings;
  }
  return {
    ...settings,
    savedAccounts: {
      ...settings.savedAccounts,
      [providerKey]: [...existing, trimmedAccount],
    },
  };
}

export class VaultService {
  private readonly vaultPath: string;
  private readonly protector: SecretProtector;
  private data: VaultData | null = null;
  private cachedEnvelopeMode: 'local' | 'password' | null = null;
  private passwordSession: ActivePasswordSession | null = null;
  private initialized = false;

  constructor(options: { vaultPath: string; protector: SecretProtector }) {
    this.vaultPath = options.vaultPath;
    this.protector = options.protector;
  }

  async initialize(): Promise<VaultStatus> {
    await fs.mkdir(path.dirname(this.vaultPath), { recursive: true });

    try {
      const raw = await fs.readFile(this.vaultPath, 'utf8');
      const parsed = this.parseVaultEnvelope(raw);
      this.cachedEnvelopeMode = parsed.envelope.mode;
      this.initialized = true;

      if (parsed.envelope.mode === 'local') {
        await this.decryptLocalEnvelope(parsed.envelope);
      } else {
        this.clearMemorySecrets();
      }
    } catch (err) {
      if ((err as NodeJS.ErrnoException).code === 'ENOENT') {
        const empty = createEmptyVaultData();
        this.data = empty;
        this.cachedEnvelopeMode = 'local';
        this.initialized = true;
        await this.persistLocal(empty);
      } else {
        throw err;
      }
    }

    return this.getStatus();
  }

  getStatus(): VaultStatus {
    const passwordEnabled = this.cachedEnvelopeMode === 'password';
    const locked = passwordEnabled && this.data === null;
    return {
      initialized: this.initialized,
      passwordEnabled,
      locked,
      entryCount: this.data ? this.data.entries.length : 0,
      autoLockMinutes: this.data ? this.data.settings.autoLockMinutes : 15,
      theme: this.data ? this.data.settings.theme : 'dark',
      vaultPath: this.vaultPath,
    };
  }

  async unlock(password: string): Promise<VaultStatus> {
    if (!this.initialized) {
      await this.initialize();
    }
    const raw = await fs.readFile(this.vaultPath, 'utf8');
    const parsed = this.parseVaultEnvelope(raw);

    if (parsed.envelope.mode === 'local') {
      await this.decryptLocalEnvelope(parsed.envelope);
      return this.getStatus();
    }

    const env = parsed.envelope;
    const saltBuf = Buffer.from(env.salt, 'base64');
    const derivedKey = await deriveKeyFromPassword(
      password,
      saltBuf,
      env.kdfParams
    );

    let plaintext: string;
    try {
      plaintext = decryptWithKey(env.payload, derivedKey, VAULT_MAGIC).toString(
        'utf8'
      );
    } catch {
      derivedKey.fill(0);
      throw new Error('Incorrect master password.');
    }

    const validated = validateVaultData(JSON.parse(plaintext));
    validated.settings.passwordEnabled = true;

    this.clearPasswordSession();
    this.passwordSession = {
      key: derivedKey,
      salt: env.salt,
      kdfParams: { ...env.kdfParams },
    };
    this.data = validated;
    this.cachedEnvelopeMode = 'password';
    return this.getStatus();
  }

  lock(): VaultStatus {
    if (this.cachedEnvelopeMode === 'password') {
      this.clearMemorySecrets();
    }
    return this.getStatus();
  }

  listEntries(): ApiKeyEntry[] {
    const data = this.requireUnlocked();
    return data.entries
      .map(cloneEntry)
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  }

  getEntry(id: string): ApiKeyEntry | undefined {
    const data = this.requireUnlocked();
    const found = data.entries.find((e) => e.id === id);
    return found ? cloneEntry(found) : undefined;
  }

  async createEntry(input: ApiKeyEntryInput): Promise<ApiKeyEntry> {
    const data = this.requireUnlocked();
    const normalized = normalizeEntryInput(input);
    const now = new Date().toISOString();

    const entry: ApiKeyEntry = {
      id: crypto.randomUUID(),
      ...normalized,
      createdAt: now,
      updatedAt: now,
    };

    const nextSettings = withRecordedAccount(
      data.settings,
      entry.provider,
      entry.account
    );
    const nextData: VaultData = {
      ...data,
      entries: [entry, ...data.entries],
      settings: nextSettings,
    };

    await this.persistCurrentMode(nextData);
    this.data = nextData;
    return cloneEntry(entry);
  }

  async updateEntry(id: string, input: ApiKeyEntryInput): Promise<ApiKeyEntry> {
    const data = this.requireUnlocked();
    const index = data.entries.findIndex((e) => e.id === id);
    if (index === -1) {
      throw new Error('API key entry not found.');
    }

    const normalized = normalizeEntryInput(input);
    const existing = data.entries[index];
    const updated: ApiKeyEntry = {
      ...existing,
      ...normalized,
      id: existing.id,
      createdAt: existing.createdAt,
      updatedAt: new Date().toISOString(),
    };

    const nextEntries = [...data.entries];
    nextEntries[index] = updated;
    const nextSettings = withRecordedAccount(
      data.settings,
      updated.provider,
      updated.account
    );
    const nextData: VaultData = {
      ...data,
      entries: nextEntries,
      settings: nextSettings,
    };

    await this.persistCurrentMode(nextData);
    this.data = nextData;
    return cloneEntry(updated);
  }

  async deleteEntry(id: string): Promise<void> {
    const data = this.requireUnlocked();
    const exists = data.entries.some((e) => e.id === id);
    if (!exists) {
      throw new Error('API key entry not found.');
    }

    const nextData: VaultData = {
      ...data,
      entries: data.entries.filter((e) => e.id !== id),
    };

    await this.persistCurrentMode(nextData);
    this.data = nextData;
  }

  getSettings(): VaultSettings {
    const data = this.requireUnlocked();
    return { ...data.settings };
  }

  async updateSettings(
    partial: UpdatableVaultSettings
  ): Promise<VaultSettings> {
    const data = this.requireUnlocked();
    const runInBackground =
      typeof partial.runInBackground === 'boolean'
        ? partial.runInBackground
        : data.settings.runInBackground;

    // Turning off background mode automatically disables the floating bubble and global shortcut
    const floatingBubbleEnabled = runInBackground
      ? typeof partial.floatingBubbleEnabled === 'boolean'
        ? partial.floatingBubbleEnabled
        : data.settings.floatingBubbleEnabled
      : false;

    const globalShortcutEnabled = runInBackground
      ? typeof partial.globalShortcutEnabled === 'boolean'
        ? partial.globalShortcutEnabled
        : data.settings.globalShortcutEnabled
      : false;

    let bubblePosition = data.settings.bubblePosition;
    if (partial.bubblePosition === null) {
      bubblePosition = null;
    } else if (
      partial.bubblePosition &&
      typeof partial.bubblePosition.x === 'number' &&
      typeof partial.bubblePosition.y === 'number' &&
      Number.isFinite(partial.bubblePosition.x) &&
      Number.isFinite(partial.bubblePosition.y)
    ) {
      bubblePosition = {
        x: Math.round(partial.bubblePosition.x),
        y: Math.round(partial.bubblePosition.y),
      };
    }

    const savedAccounts =
      partial.savedAccounts !== undefined
        ? normalizeSavedAccounts(partial.savedAccounts)
        : data.settings.savedAccounts;

    const nextSettings: VaultSettings = {
      ...data.settings,
      autoLockMinutes:
        typeof partial.autoLockMinutes === 'number' &&
        Number.isFinite(partial.autoLockMinutes) &&
        partial.autoLockMinutes >= 0
          ? Math.floor(partial.autoLockMinutes)
          : data.settings.autoLockMinutes,
      theme:
        partial.theme === 'dark' || partial.theme === 'light'
          ? partial.theme
          : data.settings.theme,
      runInBackground,
      floatingBubbleEnabled,
      globalShortcutEnabled,
      bubblePosition,
      savedAccounts,
    };

    const nextData: VaultData = {
      ...data,
      settings: nextSettings,
    };

    await this.persistCurrentMode(nextData);
    this.data = nextData;
    return { ...nextSettings };
  }

  async enablePasswordProtection(newPassword: string): Promise<VaultStatus> {
    const data = this.requireUnlocked();
    if (!newPassword || newPassword.length < 4) {
      throw new Error('Master password must be at least 4 characters long.');
    }

    const nextData: VaultData = {
      ...data,
      settings: {
        ...data.settings,
        passwordEnabled: true,
      },
    };

    const session = await this.persistWithNewPassword(nextData, newPassword);
    this.clearPasswordSession();
    this.passwordSession = session;
    this.data = nextData;
    this.cachedEnvelopeMode = 'password';
    return this.getStatus();
  }

  async disablePasswordProtection(currentPassword: string): Promise<VaultStatus> {
    const data = this.requireUnlocked();
    await this.verifyCurrentPasswordOnDisk(currentPassword);

    const nextData: VaultData = {
      ...data,
      settings: {
        ...data.settings,
        passwordEnabled: false,
      },
    };

    await this.persistLocal(nextData);
    this.clearPasswordSession();
    this.data = nextData;
    this.cachedEnvelopeMode = 'local';
    return this.getStatus();
  }

  async changePassword(
    currentPassword: string,
    newPassword: string
  ): Promise<VaultStatus> {
    const data = this.requireUnlocked();
    if (!newPassword || newPassword.length < 4) {
      throw new Error('New master password must be at least 4 characters long.');
    }
    await this.verifyCurrentPasswordOnDisk(currentPassword);

    const nextData: VaultData = {
      ...data,
      settings: {
        ...data.settings,
        passwordEnabled: true,
      },
    };

    const session = await this.persistWithNewPassword(nextData, newPassword);
    this.clearPasswordSession();
    this.passwordSession = session;
    this.data = nextData;
    this.cachedEnvelopeMode = 'password';
    return this.getStatus();
  }

  async exportBackup(backupPassword: string): Promise<string> {
    const data = this.requireUnlocked();
    return createEncryptedBackup(data, backupPassword);
  }

  async previewBackup(
    rawBackupContent: string,
    backupPassword: string
  ): Promise<BackupPreview> {
    return parseEncryptedBackup(rawBackupContent, backupPassword);
  }

  async importBackup(
    rawBackupContent: string,
    backupPassword: string,
    mode: BackupImportMode
  ): Promise<BackupImportResult> {
    const data = this.requireUnlocked();
    const preview = await parseEncryptedBackup(rawBackupContent, backupPassword);

    let nextEntries: ApiKeyEntry[];
    let addedCount = 0;
    let updatedCount = 0;

    if (mode === 'replace') {
      nextEntries = preview.entries.map(cloneEntry);
      addedCount = nextEntries.length;
    } else {
      const byId = new Map<string, ApiKeyEntry>();
      for (const existing of data.entries) {
        byId.set(existing.id, cloneEntry(existing));
      }
      for (const incoming of preview.entries) {
        const current = byId.get(incoming.id);
        if (!current) {
          byId.set(incoming.id, cloneEntry(incoming));
          addedCount++;
        } else if (incoming.updatedAt > current.updatedAt) {
          byId.set(incoming.id, cloneEntry(incoming));
          updatedCount++;
        }
      }
      nextEntries = Array.from(byId.values());
    }

    const nextData: VaultData = {
      schemaVersion: VAULT_SCHEMA_VERSION,
      entries: nextEntries,
      settings: { ...data.settings },
    };

    await this.persistCurrentMode(nextData);
    this.data = nextData;

    return {
      addedCount,
      updatedCount,
      totalCount: nextEntries.length,
    };
  }

  // --- Internal helpers ---

  private clearPasswordSession(): void {
    if (this.passwordSession) {
      this.passwordSession.key.fill(0);
      this.passwordSession = null;
    }
  }

  private clearMemorySecrets(): void {
    this.clearPasswordSession();
    this.data = null;
  }

  private requireUnlocked(): VaultData {
    if (!this.initialized) {
      throw new Error('Vault is not initialized.');
    }
    if (!this.data) {
      throw new Error('Vault is locked. Unlock with your master password first.');
    }
    return this.data;
  }

  private parseVaultEnvelope(raw: string): VaultFileEnvelope {
    let parsed: unknown;
    try {
      parsed = JSON.parse(raw);
    } catch {
      throw new Error('Vault file is corrupted (invalid JSON).');
    }

    if (!parsed || typeof parsed !== 'object') {
      throw new Error('Vault file has invalid structure.');
    }

    const env = parsed as Partial<VaultFileEnvelope>;
    if (env.magic !== VAULT_MAGIC || env.formatVersion !== 1 || !env.envelope) {
      throw new Error('Unrecognized Token Dex vault file.');
    }

    return env as VaultFileEnvelope;
  }

  private async decryptLocalEnvelope(
    envelope: LocalWrappedEnvelope
  ): Promise<void> {
    const wrappedKeyBuf = Buffer.from(envelope.wrappedKey, 'base64');
    const masterKey = await this.protector.unprotect(wrappedKeyBuf);
    try {
      const plaintext = decryptWithKey(
        envelope.payload,
        masterKey,
        VAULT_MAGIC
      ).toString('utf8');
      const validated = validateVaultData(JSON.parse(plaintext));
      validated.settings.passwordEnabled = false;
      this.data = validated;
    } finally {
      masterKey.fill(0);
    }
  }

  private async verifyCurrentPasswordOnDisk(password: string): Promise<void> {
    const raw = await fs.readFile(this.vaultPath, 'utf8');
    const parsed = this.parseVaultEnvelope(raw);
    if (parsed.envelope.mode !== 'password') {
      throw new Error('Password protection is not currently enabled.');
    }
    const saltBuf = Buffer.from(parsed.envelope.salt, 'base64');
    const derivedKey = await deriveKeyFromPassword(
      password,
      saltBuf,
      parsed.envelope.kdfParams
    );
    try {
      decryptWithKey(parsed.envelope.payload, derivedKey, VAULT_MAGIC);
    } catch {
      throw new Error('Current master password is incorrect.');
    } finally {
      derivedKey.fill(0);
    }
  }

  private async persistCurrentMode(data: VaultData): Promise<void> {
    if (this.cachedEnvelopeMode === 'password') {
      if (!this.passwordSession) {
        throw new Error('Vault session key missing. Please unlock the vault.');
      }
      const payload = encryptWithKey(
        JSON.stringify(data),
        this.passwordSession.key,
        VAULT_MAGIC
      );
      const envelope: PasswordWrappedEnvelope = {
        mode: 'password',
        kdf: 'scrypt',
        kdfParams: { ...this.passwordSession.kdfParams },
        salt: this.passwordSession.salt,
        payload,
      };
      await this.writeEnvelopeAtomically(envelope);
      return;
    }
    await this.persistLocal(data);
  }

  private async persistLocal(data: VaultData): Promise<void> {
    const masterKey = generateRandomKey();
    try {
      const payload = encryptWithKey(
        JSON.stringify(data),
        masterKey,
        VAULT_MAGIC
      );
      const wrappedKey = await this.protector.protect(masterKey);
      const envelope: LocalWrappedEnvelope = {
        mode: 'local',
        protector: this.protector.kind,
        wrappedKey: wrappedKey.toString('base64'),
        payload,
      };
      await this.writeEnvelopeAtomically(envelope);
    } finally {
      masterKey.fill(0);
    }
  }

  private async persistWithNewPassword(
    data: VaultData,
    password: string
  ): Promise<ActivePasswordSession> {
    const saltBuf = crypto.randomBytes(16);
    const kdfParams = { N: 32768, r: 8, p: 1 };
    const key = await deriveKeyFromPassword(password, saltBuf, kdfParams);
    try {
      const payload = encryptWithKey(JSON.stringify(data), key, VAULT_MAGIC);
      const salt = saltBuf.toString('base64');
      const envelope: PasswordWrappedEnvelope = {
        mode: 'password',
        kdf: 'scrypt',
        kdfParams,
        salt,
        payload,
      };
      await this.writeEnvelopeAtomically(envelope);
      return { key, salt, kdfParams };
    } catch (err) {
      key.fill(0);
      throw err;
    }
  }

  private async writeEnvelopeAtomically(
    envelope: PasswordWrappedEnvelope | LocalWrappedEnvelope
  ): Promise<void> {
    const fileContent: VaultFileEnvelope = {
      magic: VAULT_MAGIC,
      formatVersion: 1,
      envelope,
    };
    const serialized = JSON.stringify(fileContent, null, 2);
    const tempPath = `${this.vaultPath}.tmp-${crypto.randomUUID()}`;
    await fs.writeFile(tempPath, serialized, 'utf8');
    await fs.rename(tempPath, this.vaultPath);
  }
}
