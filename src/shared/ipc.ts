import type {
  ApiKeyEntry,
  ApiKeyEntryInput,
  BackupImportMode,
  BackupImportResult,
  BackupPreview,
  UpdatableVaultSettings,
  VaultSettings,
  VaultStatus,
} from '../vault-core/types';

export interface TokenDexApi {
  getStatus: () => Promise<VaultStatus>;
  unlock: (password: string) => Promise<VaultStatus>;
  lock: () => Promise<VaultStatus>;
  listEntries: () => Promise<ApiKeyEntry[]>;
  createEntry: (input: ApiKeyEntryInput) => Promise<ApiKeyEntry>;
  updateEntry: (id: string, input: ApiKeyEntryInput) => Promise<ApiKeyEntry>;
  deleteEntry: (id: string) => Promise<void>;
  getSettings: () => Promise<VaultSettings>;
  updateSettings: (partial: UpdatableVaultSettings) => Promise<VaultSettings>;
  enablePassword: (newPassword: string) => Promise<VaultStatus>;
  disablePassword: (currentPassword: string) => Promise<VaultStatus>;
  changePassword: (
    currentPassword: string,
    newPassword: string
  ) => Promise<VaultStatus>;
  exportBackupDialog: (backupPassword: string) => Promise<{
    canceled: boolean;
    filePath?: string;
    entryCount?: number;
  }>;
  openBackupFileDialog: () => Promise<{
    canceled: boolean;
    filePath?: string;
  }>;
  previewBackupFile: (
    filePath: string,
    backupPassword: string
  ) => Promise<BackupPreview>;
  importBackupFile: (
    filePath: string,
    backupPassword: string,
    mode: BackupImportMode
  ) => Promise<BackupImportResult>;
  copyToClipboard: (text: string) => Promise<void>;
  reportActivity: () => void;
  onVaultLocked: (callback: (status: VaultStatus) => void) => () => void;
  onVaultUpdated: (callback: () => void) => () => void;

  // System tray, floating bubble & quick-copy popup controls
  openMainApp: () => Promise<void>;
  toggleQuickPopup: () => Promise<void>;
  hideQuickPopup: () => Promise<void>;
  bubbleMoveBy: (dx: number, dy: number) => void;
  bubbleDragEnd: () => Promise<void>;
  bubbleSetHover: (hovered: boolean) => void;
  bubbleShowContextMenu: () => void;
}

declare global {
  interface Window {
    tokenDex: TokenDexApi;
  }
}
