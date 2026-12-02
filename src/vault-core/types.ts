export type KeyType = 'free' | 'paid';

export type CodeLanguage =
  | 'python'
  | 'javascript'
  | 'typescript'
  | 'bash'
  | 'json'
  | 'http';

export type ThemeMode = 'dark' | 'light';

export interface ApiKeyEntry {
  id: string;
  title: string;
  provider: string;
  account: string;
  apiKey: string;
  baseUrl: string;
  keyType: KeyType;
  budget: string;
  expirationDate: string | null;
  models: string[];
  additionalInfo: string;
  codeLanguage: CodeLanguage;
  codeSnippet: string;
  createdAt: string;
  updatedAt: string;
}

export type ApiKeyEntryInput = Omit<ApiKeyEntry, 'id' | 'createdAt' | 'updatedAt'>;

export interface BubblePosition {
  x: number;
  y: number;
}

export interface VaultSettings {
  passwordEnabled: boolean;
  autoLockMinutes: number; // 0 = never; applies only when passwordEnabled is true
  theme: ThemeMode;
  runInBackground: boolean; // default false: stay in system tray when closed
  floatingBubbleEnabled: boolean; // default false: Messenger-style quick-copy toggle
  globalShortcutEnabled: boolean; // default false: Ctrl+Shift+K quick-copy popup
  bubblePosition: BubblePosition | null;
  savedAccounts: Record<string, string[]>; // keyed by lowercased provider name
}

export type UpdatableVaultSettings = Partial<
  Pick<
    VaultSettings,
    | 'autoLockMinutes'
    | 'theme'
    | 'runInBackground'
    | 'floatingBubbleEnabled'
    | 'globalShortcutEnabled'
    | 'bubblePosition'
    | 'savedAccounts'
  >
>;

export interface VaultData {
  schemaVersion: number;
  entries: ApiKeyEntry[];
  settings: VaultSettings;
}

export interface VaultStatus {
  initialized: boolean;
  passwordEnabled: boolean;
  locked: boolean;
  entryCount: number;
  autoLockMinutes: number;
  theme: ThemeMode;
  vaultPath: string;
}

export type BackupImportMode = 'merge' | 'replace';

export interface BackupPreview {
  exportedAt: string;
  schemaVersion: number;
  entryCount: number;
  entries: ApiKeyEntry[];
  settings: VaultSettings;
}

export interface BackupImportResult {
  addedCount: number;
  updatedCount: number;
  totalCount: number;
}

export interface ProviderPreset {
  id: string;
  name: string;
  defaultBaseUrl: string;
  suggestedModels: string[];
  accentColor: string;
  defaultLanguage: CodeLanguage;
  buildSnippet: (params: {
    baseUrl: string;
    model: string;
    language: CodeLanguage;
    apiKeyPlaceholder?: string;
  }) => string;
}

/**
 * Abstraction for protecting the local vault key when password protection is OFF.
 * Electron main process implements this via Windows DPAPI (safeStorage), while a
 * future v2 Browser Native Messaging host or CLI test runner can supply its own protector.
 */
export interface SecretProtector {
  readonly kind: string;
  protect(plaintext: Buffer): Promise<Buffer>;
  unprotect(ciphertext: Buffer): Promise<Buffer>;
}
