import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { safeStorage } from 'electron';
import type { SecretProtector } from '../vault-core';

const PREFIX_DPAPI = 0x01;
const PREFIX_FALLBACK = 0x02;

/**
 * Windows DPAPI protector backed by Electron's safeStorage.
 * If safeStorage is unavailable in an edge environment, falls back to a local
 * 256-bit keyfile stored in userData.
 */
export class ElectronSecretProtector implements SecretProtector {
  readonly kind = 'electron-safe-storage';
  private readonly fallbackKeyPath: string;

  constructor(userDataDir: string) {
    this.fallbackKeyPath = path.join(userDataDir, '.local-device.key');
  }

  async protect(plaintext: Buffer): Promise<Buffer> {
    if (safeStorage.isEncryptionAvailable()) {
      const encrypted = safeStorage.encryptString(plaintext.toString('base64'));
      return Buffer.concat([Buffer.from([PREFIX_DPAPI]), encrypted]);
    }

    const fallbackKey = await this.getOrCreateFallbackKey();
    const iv = crypto.randomBytes(12);
    const cipher = crypto.createCipheriv('aes-256-gcm', fallbackKey, iv);
    const enc = Buffer.concat([cipher.update(plaintext), cipher.final()]);
    const tag = cipher.getAuthTag();
    return Buffer.concat([Buffer.from([PREFIX_FALLBACK]), iv, tag, enc]);
  }

  async unprotect(ciphertext: Buffer): Promise<Buffer> {
    if (ciphertext.length < 2) {
      throw new Error('Corrupted protected key envelope.');
    }
    const prefix = ciphertext[0];
    const body = ciphertext.subarray(1);

    if (prefix === PREFIX_DPAPI) {
      if (!safeStorage.isEncryptionAvailable()) {
        throw new Error(
          'Windows DPAPI safeStorage is unavailable to decrypt the local vault key.'
        );
      }
      const b64 = safeStorage.decryptString(body);
      return Buffer.from(b64, 'base64');
    }

    if (prefix === PREFIX_FALLBACK) {
      const fallbackKey = await this.getOrCreateFallbackKey();
      const iv = body.subarray(0, 12);
      const tag = body.subarray(12, 28);
      const enc = body.subarray(28);
      const decipher = crypto.createDecipheriv('aes-256-gcm', fallbackKey, iv);
      decipher.setAuthTag(tag);
      return Buffer.concat([decipher.update(enc), decipher.final()]);
    }

    throw new Error('Unknown local key protection format.');
  }

  private async getOrCreateFallbackKey(): Promise<Buffer> {
    try {
      const hex = (await fs.readFile(this.fallbackKeyPath, 'utf8')).trim();
      return Buffer.from(hex, 'hex');
    } catch {
      const key = crypto.randomBytes(32);
      await fs.mkdir(path.dirname(this.fallbackKeyPath), { recursive: true });
      await fs.writeFile(this.fallbackKeyPath, key.toString('hex'), 'utf8');
      return key;
    }
  }
}
