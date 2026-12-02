import type { TokenDexApi } from '../../shared/ipc';
import type {
  ApiKeyEntry,
  ApiKeyEntryInput,
  VaultSettings,
  VaultStatus,
} from '../../vault-core/types';

const STORAGE_ENTRIES_KEY = 'tokendex_preview_entries_v2';
const STORAGE_SETTINGS_KEY = 'tokendex_preview_settings_v2';

let previewModeActive = false;

export function isBrowserPreviewMode(): boolean {
  return previewModeActive;
}

/**
 * Provides a session-backed bridge ONLY when opening http://localhost:5173
 * directly in a regular web browser outside Electron.
 * Inside Electron, preload.ts always exposes window.tokenDex before render.
 */
export function ensureBrowserPreviewBridge(): boolean {
  if (typeof window.tokenDex !== 'undefined') {
    previewModeActive = false;
    return false;
  }

  previewModeActive = true;

  // Clear any legacy v1 keys if present
  try {
    sessionStorage.removeItem('tokendex_preview_entries_v1');
    sessionStorage.removeItem('tokendex_preview_settings_v1');
  } catch {
    // ignore
  }

  const defaultSettings: VaultSettings = {
    passwordEnabled: false,
    autoLockMinutes: 15,
    theme: 'dark',
    runInBackground: false,
    floatingBubbleEnabled: false,
    globalShortcutEnabled: false,
    bubblePosition: null,
    savedAccounts: {},
  };

  let entries: ApiKeyEntry[] = (() => {
    try {
      const saved = sessionStorage.getItem(STORAGE_ENTRIES_KEY);
      if (saved) return JSON.parse(saved) as ApiKeyEntry[];
    } catch {
      // ignore
    }
    return [];
  })();

  let settings: VaultSettings = (() => {
    try {
      const saved = sessionStorage.getItem(STORAGE_SETTINGS_KEY);
      if (saved) {
        return {
          ...defaultSettings,
          ...(JSON.parse(saved) as Partial<VaultSettings>),
        };
      }
    } catch {
      // ignore
    }
    return defaultSettings;
  })();

  let locked = false;
  const updateListeners = new Set<() => void>();
  const lockListeners = new Set<(status: VaultStatus) => void>();

  const persist = () => {
    try {
      sessionStorage.setItem(STORAGE_ENTRIES_KEY, JSON.stringify(entries));
      sessionStorage.setItem(STORAGE_SETTINGS_KEY, JSON.stringify(settings));
    } catch {
      // ignore
    }
    updateListeners.forEach((cb) => cb());
  };

  const getStatus = (): VaultStatus => ({
    initialized: true,
    passwordEnabled: settings.passwordEnabled,
    locked,
    entryCount: entries.length,
    autoLockMinutes: settings.autoLockMinutes,
    theme: settings.theme,
    vaultPath:
      'Browser Preview (session memory — use Electron for encrypted disk vault)',
  });

  const api: TokenDexApi = {
    getStatus: async () => getStatus(),
    unlock: async () => {
      locked = false;
      persist();
      return getStatus();
    },
    lock: async () => {
      if (settings.passwordEnabled) {
        locked = true;
        const s = getStatus();
        lockListeners.forEach((cb) => cb(s));
      }
      return getStatus();
    },
    listEntries: async () => [...entries],
    createEntry: async (input: ApiKeyEntryInput) => {
      const now = new Date().toISOString();
      const account = input.account.trim() || 'Default';
      const created: ApiKeyEntry = {
        ...input,
        account,
        id: crypto.randomUUID(),
        createdAt: now,
        updatedAt: now,
      };
      entries = [created, ...entries];
      if (account !== 'Default') {
        const key = created.provider.trim().toLowerCase();
        const cur = settings.savedAccounts[key] ?? [];
        if (!cur.some((a) => a.toLowerCase() === account.toLowerCase())) {
          settings = {
            ...settings,
            savedAccounts: {
              ...settings.savedAccounts,
              [key]: [...cur, account],
            },
          };
        }
      }
      persist();
      return created;
    },
    updateEntry: async (id: string, input: ApiKeyEntryInput) => {
      const idx = entries.findIndex((e) => e.id === id);
      if (idx === -1) throw new Error('Entry not found.');
      const account = input.account.trim() || 'Default';
      const updated: ApiKeyEntry = {
        ...entries[idx],
        ...input,
        account,
        id,
        updatedAt: new Date().toISOString(),
      };
      entries[idx] = updated;
      if (account !== 'Default') {
        const key = updated.provider.trim().toLowerCase();
        const cur = settings.savedAccounts[key] ?? [];
        if (!cur.some((a) => a.toLowerCase() === account.toLowerCase())) {
          settings = {
            ...settings,
            savedAccounts: {
              ...settings.savedAccounts,
              [key]: [...cur, account],
            },
          };
        }
      }
      persist();
      return updated;
    },
    deleteEntry: async (id: string) => {
      entries = entries.filter((e) => e.id !== id);
      persist();
    },
    getSettings: async () => ({ ...settings }),
    updateSettings: async (partial) => {
      const runInBackground =
        typeof partial.runInBackground === 'boolean'
          ? partial.runInBackground
          : settings.runInBackground;
      const floatingBubbleEnabled = runInBackground
        ? typeof partial.floatingBubbleEnabled === 'boolean'
          ? partial.floatingBubbleEnabled
          : settings.floatingBubbleEnabled
        : false;
      const globalShortcutEnabled = runInBackground
        ? typeof partial.globalShortcutEnabled === 'boolean'
          ? partial.globalShortcutEnabled
          : settings.globalShortcutEnabled
        : false;

      settings = {
        ...settings,
        ...partial,
        runInBackground,
        floatingBubbleEnabled,
        globalShortcutEnabled,
      };
      persist();
      return { ...settings };
    },
    enablePassword: async () => {
      settings = { ...settings, passwordEnabled: true };
      persist();
      return getStatus();
    },
    disablePassword: async () => {
      settings = { ...settings, passwordEnabled: false };
      locked = false;
      persist();
      return getStatus();
    },
    changePassword: async () => getStatus(),
    exportBackupDialog: async () => {
      throw new Error(
        'Encrypted file backup requires the Electron desktop app.'
      );
    },
    openBackupFileDialog: async () => ({ canceled: true }),
    previewBackupFile: async () => {
      throw new Error(
        'Encrypted file restore requires the Electron desktop app.'
      );
    },
    importBackupFile: async () => {
      throw new Error(
        'Encrypted file restore requires the Electron desktop app.'
      );
    },
    copyToClipboard: async (text: string) => {
      if (navigator.clipboard) {
        await navigator.clipboard.writeText(text);
      }
    },
    reportActivity: () => {},
    onVaultLocked: (cb) => {
      lockListeners.add(cb);
      return () => {
        lockListeners.delete(cb);
      };
    },
    onVaultUpdated: (cb) => {
      updateListeners.add(cb);
      return () => {
        updateListeners.delete(cb);
      };
    },
    openMainApp: async () => {},
    toggleQuickPopup: async () => {},
    hideQuickPopup: async () => {},
    bubbleMoveBy: () => {},
    bubbleDragEnd: async () => {},
    bubbleSetHover: () => {},
    bubbleShowContextMenu: () => {},
  };

  window.tokenDex = api;
  return true;
}
