import type {
  ApiKeyEntry,
  ApiKeyEntryInput,
  CodeLanguage,
  KeyType,
  ThemeMode,
  VaultData,
  VaultSettings,
} from './types';

export const VAULT_SCHEMA_VERSION = 1;

const VALID_KEY_TYPES = new Set<KeyType>(['free', 'paid']);
const VALID_CODE_LANGUAGES = new Set<CodeLanguage>([
  'python',
  'javascript',
  'typescript',
  'bash',
  'json',
  'http',
]);
const VALID_THEMES = new Set<ThemeMode>(['dark', 'light']);

export function createDefaultSettings(): VaultSettings {
  return {
    passwordEnabled: false,
    autoLockMinutes: 15,
    theme: 'dark',
    runInBackground: false,
    floatingBubbleEnabled: false,
    globalShortcutEnabled: false,
    bubblePosition: null,
    savedAccounts: {},
  };
}

export function createEmptyVaultData(): VaultData {
  return {
    schemaVersion: VAULT_SCHEMA_VERSION,
    entries: [],
    settings: createDefaultSettings(),
  };
}

function asNonEmptyString(value: unknown, fieldName: string): string {
  if (typeof value !== 'string' || value.trim().length === 0) {
    throw new Error(`${fieldName} is required.`);
  }
  return value.trim();
}

function asString(value: unknown, fallback = ''): string {
  return typeof value === 'string' ? value : fallback;
}

export function normalizeEntryInput(input: ApiKeyEntryInput): ApiKeyEntryInput {
  const title = asNonEmptyString(input.title, 'Title / Alias');
  const provider = asNonEmptyString(input.provider, 'Provider');
  const account =
    typeof input.account === 'string' && input.account.trim().length > 0
      ? input.account.trim()
      : 'Default';
  const apiKey = typeof input.apiKey === 'string' ? input.apiKey.trim() : '';
  if (apiKey.length === 0) {
    throw new Error('API Key / Credential is required.');
  }

  const keyType: KeyType = VALID_KEY_TYPES.has(input.keyType)
    ? input.keyType
    : 'free';

  const baseUrl = asString(input.baseUrl).trim();
  let budget = asString(input.budget).trim();
  if (!budget && keyType === 'free') {
    budget = '$0.00';
  }

  let expirationDate: string | null = null;
  if (typeof input.expirationDate === 'string' && input.expirationDate.trim().length > 0) {
    const trimmedDate = input.expirationDate.trim();
    if (!/^\d{4}-\d{2}-\d{2}$/.test(trimmedDate)) {
      throw new Error('Expiration Date must be in YYYY-MM-DD format.');
    }
    expirationDate = trimmedDate;
  }

  const models: string[] = Array.isArray(input.models)
    ? Array.from(
        new Set(
          input.models
            .filter((m): m is string => typeof m === 'string')
            .map((m) => m.trim())
            .filter((m) => m.length > 0)
        )
      )
    : [];

  const additionalInfo = asString(input.additionalInfo);
  const codeLanguage: CodeLanguage = VALID_CODE_LANGUAGES.has(input.codeLanguage)
    ? input.codeLanguage
    : 'python';
  const codeSnippet = asString(input.codeSnippet);

  return {
    title,
    provider,
    account,
    apiKey,
    baseUrl,
    keyType,
    budget,
    expirationDate,
    models,
    additionalInfo,
    codeLanguage,
    codeSnippet,
  };
}

export function normalizeSavedAccounts(
  raw: unknown
): Record<string, string[]> {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return {};
  }
  const result: Record<string, string[]> = {};
  for (const [key, val] of Object.entries(raw as Record<string, unknown>)) {
    const k = key.trim().toLowerCase();
    if (!k || !Array.isArray(val)) continue;
    const cleaned = Array.from(
      new Set(
        val
          .filter((item): item is string => typeof item === 'string')
          .map((item) => item.trim())
          .filter((item) => item.length > 0)
      )
    );
    if (cleaned.length > 0) {
      result[k] = cleaned;
    }
  }
  return result;
}

export function validateSettings(raw: unknown): VaultSettings {
  const defaults = createDefaultSettings();
  if (!raw || typeof raw !== 'object') {
    return defaults;
  }
  const obj = raw as Record<string, unknown>;
  const passwordEnabled =
    typeof obj.passwordEnabled === 'boolean'
      ? obj.passwordEnabled
      : defaults.passwordEnabled;
  const autoLockMinutes =
    typeof obj.autoLockMinutes === 'number' &&
    Number.isFinite(obj.autoLockMinutes) &&
    obj.autoLockMinutes >= 0
      ? Math.floor(obj.autoLockMinutes)
      : defaults.autoLockMinutes;
  const theme: ThemeMode = VALID_THEMES.has(obj.theme as ThemeMode)
    ? (obj.theme as ThemeMode)
    : defaults.theme;
  const runInBackground =
    typeof obj.runInBackground === 'boolean'
      ? obj.runInBackground
      : defaults.runInBackground;
  const floatingBubbleEnabled =
    runInBackground && typeof obj.floatingBubbleEnabled === 'boolean'
      ? obj.floatingBubbleEnabled
      : false;
  const globalShortcutEnabled =
    runInBackground && typeof obj.globalShortcutEnabled === 'boolean'
      ? obj.globalShortcutEnabled
      : false;

  let bubblePosition = defaults.bubblePosition;
  if (
    obj.bubblePosition &&
    typeof obj.bubblePosition === 'object' &&
    typeof (obj.bubblePosition as Record<string, unknown>).x === 'number' &&
    typeof (obj.bubblePosition as Record<string, unknown>).y === 'number' &&
    Number.isFinite((obj.bubblePosition as Record<string, unknown>).x) &&
    Number.isFinite((obj.bubblePosition as Record<string, unknown>).y)
  ) {
    bubblePosition = {
      x: Math.round((obj.bubblePosition as Record<string, unknown>).x as number),
      y: Math.round((obj.bubblePosition as Record<string, unknown>).y as number),
    };
  }

  const savedAccounts = normalizeSavedAccounts(obj.savedAccounts);

  return {
    passwordEnabled,
    autoLockMinutes,
    theme,
    runInBackground,
    floatingBubbleEnabled,
    globalShortcutEnabled,
    bubblePosition,
    savedAccounts,
  };
}

export function validateStoredEntry(raw: unknown): ApiKeyEntry {
  if (!raw || typeof raw !== 'object') {
    throw new Error('Invalid vault entry structure.');
  }
  const obj = raw as Record<string, unknown>;
  const id = asNonEmptyString(obj.id, 'Entry ID');
  const normalized = normalizeEntryInput({
    title: asString(obj.title),
    provider: asString(obj.provider),
    account: asString(obj.account, 'Default'),
    apiKey: asString(obj.apiKey),
    baseUrl: asString(obj.baseUrl),
    keyType: (obj.keyType as KeyType) || 'free',
    budget: asString(obj.budget),
    expirationDate:
      typeof obj.expirationDate === 'string' ? obj.expirationDate : null,
    models: Array.isArray(obj.models) ? (obj.models as string[]) : [],
    additionalInfo: asString(obj.additionalInfo),
    codeLanguage: (obj.codeLanguage as CodeLanguage) || 'python',
    codeSnippet: asString(obj.codeSnippet),
  });

  const now = new Date().toISOString();
  const createdAt =
    typeof obj.createdAt === 'string' && obj.createdAt.length > 0
      ? obj.createdAt
      : now;
  const updatedAt =
    typeof obj.updatedAt === 'string' && obj.updatedAt.length > 0
      ? obj.updatedAt
      : createdAt;

  return {
    id,
    ...normalized,
    createdAt,
    updatedAt,
  };
}

export function validateVaultData(raw: unknown): VaultData {
  if (!raw || typeof raw !== 'object') {
    throw new Error('Corrupted vault data: expected JSON object.');
  }
  const obj = raw as Record<string, unknown>;
  const schemaVersion =
    typeof obj.schemaVersion === 'number' ? obj.schemaVersion : 1;
  if (schemaVersion > VAULT_SCHEMA_VERSION) {
    throw new Error(
      `Unsupported vault schema version (${schemaVersion}). Please update Token Dex.`
    );
  }
  const rawEntries = Array.isArray(obj.entries) ? obj.entries : [];
  const entries = rawEntries.map((item) => validateStoredEntry(item));
  const settings = validateSettings(obj.settings);

  return {
    schemaVersion: VAULT_SCHEMA_VERSION,
    entries,
    settings,
  };
}
