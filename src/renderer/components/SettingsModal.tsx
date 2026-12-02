import { useState } from 'react';
import {
  AppWindow,
  Clock,
  Download,
  FolderOpen,
  HardDrive,
  Keyboard,
  Lock,
  MessageCircle,
  Moon,
  Shield,
  ShieldOff,
  Sun,
  Upload,
  WifiOff,
  X,
} from 'lucide-react';
import type {
  BackupImportMode,
  BackupImportResult,
  BackupPreview,
  ThemeMode,
  UpdatableVaultSettings,
  VaultSettings,
  VaultStatus,
} from '../../vault-core/types';

interface SettingsModalProps {
  open: boolean;
  status: VaultStatus;
  settings: VaultSettings;
  onClose: () => void;
  onUpdateSettings: (partial: UpdatableVaultSettings) => Promise<void>;
  onEnablePassword: (newPassword: string) => Promise<void>;
  onDisablePassword: (currentPassword: string) => Promise<void>;
  onChangePassword: (
    currentPassword: string,
    newPassword: string
  ) => Promise<void>;
  onAfterImport: (result: BackupImportResult) => Promise<void>;
  onNotify: (text: string, kind?: 'success' | 'error') => void;
}

const AUTO_LOCK_OPTIONS = [
  { value: 1, label: '1 minute' },
  { value: 5, label: '5 minutes' },
  { value: 15, label: '15 minutes' },
  { value: 30, label: '30 minutes' },
  { value: 60, label: '60 minutes' },
  { value: 0, label: 'Never' },
];

export function SettingsModal({
  open,
  status,
  settings,
  onClose,
  onUpdateSettings,
  onEnablePassword,
  onDisablePassword,
  onChangePassword,
  onAfterImport,
  onNotify,
}: SettingsModalProps) {
  const [activeTab, setActiveTab] = useState<
    'security' | 'tray' | 'backup' | 'general'
  >('security');

  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [currentPassword, setCurrentPassword] = useState('');
  const [securityBusy, setSecurityBusy] = useState(false);

  const [exportPass, setExportPass] = useState('');
  const [exportPassConfirm, setExportPassConfirm] = useState('');
  const [exportBusy, setExportBusy] = useState(false);

  const [importFilePath, setImportFilePath] = useState<string | null>(null);
  const [importPass, setImportPass] = useState('');
  const [importPreview, setImportPreview] = useState<BackupPreview | null>(null);
  const [importBusy, setImportBusy] = useState(false);

  if (!open) return null;

  const resetPasswordForms = () => {
    setNewPassword('');
    setConfirmPassword('');
    setCurrentPassword('');
  };

  const handleEnablePassword = async () => {
    if (newPassword.length < 4) {
      onNotify('Password must be at least 4 characters.', 'error');
      return;
    }
    if (newPassword !== confirmPassword) {
      onNotify('Passwords do not match.', 'error');
      return;
    }
    setSecurityBusy(true);
    try {
      await onEnablePassword(newPassword);
      resetPasswordForms();
      onNotify('Password protection enabled.');
    } catch (err) {
      onNotify(
        err instanceof Error ? err.message : 'Could not enable password.',
        'error'
      );
    } finally {
      setSecurityBusy(false);
    }
  };

  const handleChangePassword = async () => {
    if (!currentPassword) {
      onNotify('Enter your current password.', 'error');
      return;
    }
    if (newPassword.length < 4) {
      onNotify('New password must be at least 4 characters.', 'error');
      return;
    }
    if (newPassword !== confirmPassword) {
      onNotify('New passwords do not match.', 'error');
      return;
    }
    setSecurityBusy(true);
    try {
      await onChangePassword(currentPassword, newPassword);
      resetPasswordForms();
      onNotify('Master password updated.');
    } catch (err) {
      onNotify(
        err instanceof Error ? err.message : 'Could not change password.',
        'error'
      );
    } finally {
      setSecurityBusy(false);
    }
  };

  const handleDisablePassword = async () => {
    if (!currentPassword) {
      onNotify('Enter your current master password to turn off protection.', 'error');
      return;
    }
    setSecurityBusy(true);
    try {
      await onDisablePassword(currentPassword);
      resetPasswordForms();
      onNotify('Password protection turned off.');
    } catch (err) {
      onNotify(
        err instanceof Error ? err.message : 'Could not disable password.',
        'error'
      );
    } finally {
      setSecurityBusy(false);
    }
  };

  const handleExportBackup = async () => {
    if (exportPass.length < 4) {
      onNotify('Backup passphrase must be at least 4 characters.', 'error');
      return;
    }
    if (exportPass !== exportPassConfirm) {
      onNotify('Backup passphrases do not match.', 'error');
      return;
    }
    setExportBusy(true);
    try {
      const res = await window.tokenDex.exportBackupDialog(exportPass);
      if (!res.canceled) {
        setExportPass('');
        setExportPassConfirm('');
        onNotify(`Encrypted backup saved (${res.entryCount ?? 0} keys).`);
      }
    } catch (err) {
      onNotify(
        err instanceof Error ? err.message : 'Backup export failed.',
        'error'
      );
    } finally {
      setExportBusy(false);
    }
  };

  const handlePickBackupFile = async () => {
    const res = await window.tokenDex.openBackupFileDialog();
    if (!res.canceled && res.filePath) {
      setImportFilePath(res.filePath);
      setImportPreview(null);
      setImportPass('');
    }
  };

  const handlePreviewBackup = async () => {
    if (!importFilePath) return;
    if (!importPass) {
      onNotify('Enter the backup passphrase to decrypt.', 'error');
      return;
    }
    setImportBusy(true);
    try {
      const preview = await window.tokenDex.previewBackupFile(
        importFilePath,
        importPass
      );
      setImportPreview(preview);
    } catch (err) {
      onNotify(
        err instanceof Error ? err.message : 'Failed to decrypt backup file.',
        'error'
      );
    } finally {
      setImportBusy(false);
    }
  };

  const handleImportBackup = async (mode: BackupImportMode) => {
    if (!importFilePath || !importPass) return;
    setImportBusy(true);
    try {
      const result = await window.tokenDex.importBackupFile(
        importFilePath,
        importPass,
        mode
      );
      await onAfterImport(result);
      setImportFilePath(null);
      setImportPass('');
      setImportPreview(null);
      onNotify(
        mode === 'replace'
          ? `Vault restored (${result.totalCount} keys).`
          : `Merged backup: +${result.addedCount} added, ${result.updatedCount} updated.`
      );
    } catch (err) {
      onNotify(
        err instanceof Error ? err.message : 'Failed to import backup.',
        'error'
      );
    } finally {
      setImportBusy(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-black/50 p-4 backdrop-blur-[2px]"
      onClick={onClose}
    >
      <div
        className="animate-modal-pop flex max-h-[88vh] w-full max-w-xl flex-col overflow-hidden rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[var(--border-subtle)] px-5 py-3.5">
          <div>
            <h2 className="text-sm font-semibold text-[var(--text-primary)]">
              Settings
            </h2>
            <p className="text-[11px] text-[var(--text-muted)]">
              Security, auto-lock, encrypted backups, and appearance
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-[var(--text-muted)] transition hover:bg-[var(--bg-card)] hover:text-[var(--text-primary)]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Segmented Native Tabs */}
        <div className="border-b border-[var(--border-subtle)] bg-[var(--bg-sidebar)] px-5 py-2.5">
          <div className="inline-flex rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-card)] p-0.5">
            {(
              [
                { id: 'security', label: 'Security', icon: Lock },
                { id: 'tray', label: 'Tray & Quick Copy', icon: AppWindow },
                { id: 'backup', label: 'Backup & Restore', icon: HardDrive },
                { id: 'general', label: 'Appearance', icon: WifiOff },
              ] as const
            ).map((tab) => {
              const Icon = tab.icon;
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition ${
                    active
                      ? 'bg-[var(--bg-panel)] text-[var(--text-primary)] shadow-xs'
                      : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 space-y-4 overflow-y-auto p-5">
          {activeTab === 'security' && (
            <>
              <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-4">
                <div className="flex items-start justify-between gap-4">
                  <div className="flex items-start gap-3">
                    <div
                      className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${
                        status.passwordEnabled
                          ? 'bg-emerald-500/12 text-emerald-500'
                          : 'bg-[var(--bg-elevated)] text-[var(--text-muted)]'
                      }`}
                    >
                      {status.passwordEnabled ? (
                        <Shield className="h-4 w-4" />
                      ) : (
                        <ShieldOff className="h-4 w-4" />
                      )}
                    </div>
                    <div>
                      <h3 className="text-[13px] font-semibold text-[var(--text-primary)]">
                        Optional Password Protection
                      </h3>
                      <p className="mt-0.5 text-xs leading-relaxed text-[var(--text-secondary)]">
                        {status.passwordEnabled
                          ? 'Enabled — master password required to open or unlock.'
                          : 'Off by default — encrypted locally with Windows DPAPI.'}
                      </p>
                    </div>
                  </div>
                  <span
                    className={`shrink-0 rounded-md px-2 py-0.5 text-[11px] font-medium ${
                      status.passwordEnabled
                        ? 'bg-emerald-500/12 text-emerald-500'
                        : 'bg-[var(--bg-elevated)] text-[var(--text-muted)]'
                    }`}
                  >
                    {status.passwordEnabled ? 'Enabled' : 'Off'}
                  </span>
                </div>

                {!status.passwordEnabled ? (
                  <div className="mt-4 space-y-2.5 border-t border-[var(--border-subtle)] pt-3.5">
                    <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                      <input
                        type="password"
                        value={newPassword}
                        onChange={(e) => setNewPassword(e.target.value)}
                        placeholder="New password (min 4 chars)"
                        className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-panel)] px-3 py-1.5 text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent)] focus:outline-none"
                      />
                      <input
                        type="password"
                        value={confirmPassword}
                        onChange={(e) => setConfirmPassword(e.target.value)}
                        placeholder="Confirm password"
                        className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-panel)] px-3 py-1.5 text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent)] focus:outline-none"
                      />
                    </div>
                    <button
                      type="button"
                      disabled={securityBusy}
                      onClick={handleEnablePassword}
                      className="rounded-lg bg-[var(--accent)] px-3.5 py-1.5 text-xs font-medium text-white transition hover:bg-[var(--accent-hover)] disabled:opacity-60"
                    >
                      Enable Password Protection
                    </button>
                  </div>
                ) : (
                  <div className="mt-4 space-y-2.5 border-t border-[var(--border-subtle)] pt-3.5">
                    <input
                      type="password"
                      value={currentPassword}
                      onChange={(e) => setCurrentPassword(e.target.value)}
                      placeholder="Current master password"
                      className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-panel)] px-3 py-1.5 text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent)] focus:outline-none"
                    />
                    <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                      <input
                        type="password"
                        value={newPassword}
                        onChange={(e) => setNewPassword(e.target.value)}
                        placeholder="New password (for change)"
                        className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-panel)] px-3 py-1.5 text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent)] focus:outline-none"
                      />
                      <input
                        type="password"
                        value={confirmPassword}
                        onChange={(e) => setConfirmPassword(e.target.value)}
                        placeholder="Confirm new password"
                        className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-panel)] px-3 py-1.5 text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent)] focus:outline-none"
                      />
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        disabled={securityBusy}
                        onClick={handleChangePassword}
                        className="rounded-lg bg-[var(--accent)] px-3.5 py-1.5 text-xs font-medium text-white transition hover:bg-[var(--accent-hover)] disabled:opacity-60"
                      >
                        Change Password
                      </button>
                      <button
                        type="button"
                        disabled={securityBusy}
                        onClick={handleDisablePassword}
                        className="rounded-lg border border-rose-500/25 bg-rose-500/10 px-3.5 py-1.5 text-xs font-medium text-rose-500 transition hover:bg-rose-500/18 disabled:opacity-60"
                      >
                        Turn Off Password Protection
                      </button>
                    </div>
                  </div>
                )}
              </div>

              <div
                className={`rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-4 transition ${
                  !status.passwordEnabled ? 'opacity-55' : ''
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div className="flex items-start gap-3">
                    <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[var(--bg-elevated)] text-[var(--text-secondary)]">
                      <Clock className="h-4 w-4" />
                    </div>
                    <div>
                      <h3 className="text-[13px] font-semibold text-[var(--text-primary)]">
                        Auto-Lock Timer
                      </h3>
                      <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
                        {status.passwordEnabled
                          ? 'Automatically lock vault after inactivity.'
                          : 'Applies only when password protection is enabled.'}
                      </p>
                    </div>
                  </div>

                  <select
                    disabled={!status.passwordEnabled}
                    value={settings.autoLockMinutes}
                    onChange={(e) =>
                      onUpdateSettings({
                        autoLockMinutes: Number(e.target.value),
                      })
                    }
                    className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-panel)] px-3 py-1.5 text-xs text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none disabled:cursor-not-allowed"
                  >
                    {AUTO_LOCK_OPTIONS.map((opt) => (
                      <option
                        key={opt.value}
                        value={opt.value}
                        className="bg-zinc-900 text-zinc-100"
                      >
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </>
          )}

          {activeTab === 'tray' && (
            <div className="space-y-4">
              {/* Run in Background / Stay in System Tray */}
              <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-4">
                <div className="flex items-start justify-between gap-4">
                  <div className="flex items-start gap-3">
                    <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[var(--accent-soft)] text-[var(--accent-text)]">
                      <AppWindow className="h-4 w-4" />
                    </div>
                    <div>
                      <h3 className="text-[13px] font-semibold text-[var(--text-primary)]">
                        Run in Background (System Tray)
                      </h3>
                      <p className="mt-0.5 text-xs leading-relaxed text-[var(--text-secondary)]">
                        When enabled, closing the main window keeps Token Dex in
                        the Windows System Tray instead of shutting down. Off by
                        default.
                      </p>
                    </div>
                  </div>

                  <button
                    type="button"
                    role="switch"
                    aria-checked={settings.runInBackground}
                    onClick={() =>
                      void onUpdateSettings({
                        runInBackground: !settings.runInBackground,
                      })
                    }
                    className={`relative mt-0.5 inline-flex h-5 w-9 shrink-0 cursor-pointer items-center rounded-full transition-colors ${
                      settings.runInBackground
                        ? 'bg-[var(--accent)]'
                        : 'bg-[var(--bg-elevated)]'
                    }`}
                  >
                    <span
                      className={`inline-block h-3.5 w-3.5 rounded-full bg-white shadow transition-transform ${
                        settings.runInBackground
                          ? 'translate-x-4.5'
                          : 'translate-x-1'
                      }`}
                    />
                  </button>
                </div>
              </div>

              {/* Floating Quick-Copy Bubble */}
              <div
                className={`rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-4 transition ${
                  !settings.runInBackground ? 'opacity-55' : ''
                }`}
              >
                <div className="flex items-start justify-between gap-4">
                  <div className="flex items-start gap-3">
                    <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-emerald-500/12 text-emerald-500">
                      <MessageCircle className="h-4 w-4" />
                    </div>
                    <div>
                      <h3 className="text-[13px] font-semibold text-[var(--text-primary)]">
                        Floating Quick-Copy Bubble
                      </h3>
                      <p className="mt-0.5 text-xs leading-relaxed text-[var(--text-secondary)]">
                        {settings.runInBackground
                          ? 'Displays a subtle, draggable floating bubble (idle transparent, edge-snapping) for 1-click API key copying.'
                          : 'Requires "Run in Background" to be turned on. Automatically turns off when background mode is disabled.'}
                      </p>
                    </div>
                  </div>

                  <button
                    type="button"
                    role="switch"
                    disabled={!settings.runInBackground}
                    aria-checked={settings.floatingBubbleEnabled}
                    onClick={() =>
                      void onUpdateSettings({
                        floatingBubbleEnabled: !settings.floatingBubbleEnabled,
                      })
                    }
                    className={`relative mt-0.5 inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors disabled:cursor-not-allowed ${
                      settings.floatingBubbleEnabled
                        ? 'bg-emerald-600'
                        : 'bg-[var(--bg-elevated)]'
                    }`}
                  >
                    <span
                      className={`inline-block h-3.5 w-3.5 rounded-full bg-white shadow transition-transform ${
                        settings.floatingBubbleEnabled
                          ? 'translate-x-4.5'
                          : 'translate-x-1'
                      }`}
                    />
                  </button>
                </div>
              </div>

              {/* Global Shortcut */}
              <div
                className={`rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-4 transition ${
                  !settings.runInBackground ? 'opacity-55' : ''
                }`}
              >
                <div className="flex items-start justify-between gap-4">
                  <div className="flex items-start gap-3">
                    <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[var(--bg-elevated)] text-[var(--text-secondary)]">
                      <Keyboard className="h-4 w-4" />
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <h3 className="text-[13px] font-semibold text-[var(--text-primary)]">
                          Global Quick-Copy Shortcut
                        </h3>
                        <kbd className="rounded border border-[var(--border-strong)] bg-[var(--bg-panel)] px-1.5 py-0.5 font-mono text-[10px] text-[var(--text-secondary)]">
                          Ctrl+Shift+K
                        </kbd>
                      </div>
                      <p className="mt-0.5 text-xs leading-relaxed text-[var(--text-secondary)]">
                        {settings.runInBackground
                          ? 'Opens the compact quick-copy popup anywhere on Windows.'
                          : 'Requires "Run in Background" to be turned on.'}
                      </p>
                    </div>
                  </div>

                  <button
                    type="button"
                    role="switch"
                    disabled={!settings.runInBackground}
                    aria-checked={settings.globalShortcutEnabled}
                    onClick={() =>
                      void onUpdateSettings({
                        globalShortcutEnabled: !settings.globalShortcutEnabled,
                      })
                    }
                    className={`relative mt-0.5 inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors disabled:cursor-not-allowed ${
                      settings.globalShortcutEnabled
                        ? 'bg-[var(--accent)]'
                        : 'bg-[var(--bg-elevated)]'
                    }`}
                  >
                    <span
                      className={`inline-block h-3.5 w-3.5 rounded-full bg-white shadow transition-transform ${
                        settings.globalShortcutEnabled
                          ? 'translate-x-4.5'
                          : 'translate-x-1'
                      }`}
                    />
                  </button>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'backup' && (
            <div className="space-y-4">
              <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-4">
                <div className="flex items-start gap-3">
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-emerald-500/12 text-emerald-500">
                    <Download className="h-4 w-4" />
                  </div>
                  <div className="flex-1">
                    <h3 className="text-[13px] font-semibold text-[var(--text-primary)]">
                      Export Encrypted Backup
                    </h3>
                    <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
                      Creates an AES-256-GCM encrypted <code>.tdexbackup</code> file protected by a backup passphrase.
                    </p>

                    <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                      <input
                        type="password"
                        value={exportPass}
                        onChange={(e) => setExportPass(e.target.value)}
                        placeholder="Backup passphrase (min 4 chars)"
                        className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-panel)] px-3 py-1.5 text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent)] focus:outline-none"
                      />
                      <input
                        type="password"
                        value={exportPassConfirm}
                        onChange={(e) => setExportPassConfirm(e.target.value)}
                        placeholder="Confirm passphrase"
                        className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-panel)] px-3 py-1.5 text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent)] focus:outline-none"
                      />
                    </div>

                    <button
                      type="button"
                      disabled={exportBusy}
                      onClick={handleExportBackup}
                      className="mt-3 inline-flex items-center gap-1.5 rounded-lg bg-[var(--accent)] px-3.5 py-1.5 text-xs font-medium text-white transition hover:bg-[var(--accent-hover)] disabled:opacity-60"
                    >
                      <Download className="h-3.5 w-3.5" />
                      <span>
                        {exportBusy ? 'Exporting...' : 'Export Backup...'}
                      </span>
                    </button>
                  </div>
                </div>
              </div>

              <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-4">
                <div className="flex items-start gap-3">
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[var(--accent-soft)] text-[var(--accent-text)]">
                    <Upload className="h-4 w-4" />
                  </div>
                  <div className="flex-1">
                    <h3 className="text-[13px] font-semibold text-[var(--text-primary)]">
                      Restore from Encrypted Backup
                    </h3>
                    <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
                      Select a <code>.tdexbackup</code> file and decrypt it to merge or restore your keys.
                    </p>

                    <div className="mt-3 flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={handlePickBackupFile}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-panel)] px-3 py-1.5 text-xs font-medium text-[var(--text-primary)] transition hover:bg-[var(--bg-elevated)]"
                      >
                        <FolderOpen className="h-3.5 w-3.5" />
                        <span>Choose File...</span>
                      </button>
                      {importFilePath && (
                        <span className="max-w-xs truncate font-mono text-[11px] text-[var(--text-muted)]">
                          {importFilePath}
                        </span>
                      )}
                    </div>

                    {importFilePath && (
                      <div className="mt-3 space-y-2.5">
                        <div className="flex gap-2">
                          <input
                            type="password"
                            value={importPass}
                            onChange={(e) => {
                              setImportPass(e.target.value);
                              setImportPreview(null);
                            }}
                            placeholder="Backup passphrase"
                            className="flex-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-panel)] px-3 py-1.5 text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent)] focus:outline-none"
                          />
                          <button
                            type="button"
                            disabled={importBusy}
                            onClick={handlePreviewBackup}
                            className="rounded-lg bg-[var(--accent)] px-3.5 py-1.5 text-xs font-medium text-white transition hover:bg-[var(--accent-hover)] disabled:opacity-60"
                          >
                            Decrypt
                          </button>
                        </div>

                        {importPreview && (
                          <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-3">
                            <p className="text-xs font-medium text-[var(--text-primary)]">
                              Verified: {importPreview.entryCount}{' '}
                              {importPreview.entryCount === 1 ? 'key' : 'keys'} ·
                              Exported{' '}
                              {new Date(importPreview.exportedAt).toLocaleString()}
                            </p>
                            <div className="mt-2.5 flex flex-wrap gap-2">
                              <button
                                type="button"
                                disabled={importBusy}
                                onClick={() => handleImportBackup('merge')}
                                className="rounded-lg bg-[var(--accent)] px-3 py-1.5 text-xs font-medium text-white transition hover:bg-[var(--accent-hover)]"
                              >
                                Merge into Vault
                              </button>
                              <button
                                type="button"
                                disabled={importBusy}
                                onClick={() => handleImportBackup('replace')}
                                className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-1.5 text-xs font-medium text-rose-500 transition hover:bg-rose-500/20"
                              >
                                Replace Vault
                              </button>
                            </div>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'general' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-4">
                <div>
                  <h3 className="text-[13px] font-semibold text-[var(--text-primary)]">
                    Appearance Theme
                  </h3>
                  <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
                    Choose Dark Graphite or Crisp Light mode.
                  </p>
                </div>
                <div className="inline-flex rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-0.5">
                  {(
                    [
                      { id: 'dark', label: 'Dark', icon: Moon },
                      { id: 'light', label: 'Light', icon: Sun },
                    ] as Array<{ id: ThemeMode; label: string; icon: typeof Moon }>
                  ).map((t) => {
                    const Icon = t.icon;
                    const active = settings.theme === t.id;
                    return (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => onUpdateSettings({ theme: t.id })}
                        className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition ${
                          active
                            ? 'bg-[var(--accent)] text-white'
                            : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                        }`}
                      >
                        <Icon className="h-3.5 w-3.5" />
                        <span>{t.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-2.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-4">
                <div className="flex items-center gap-2 text-xs font-medium text-emerald-500">
                  <WifiOff className="h-3.5 w-3.5" />
                  <span>100% Offline Vault</span>
                </div>
                <p className="text-xs leading-relaxed text-[var(--text-secondary)]">
                  External network requests are blocked at the application session level. Your API keys remain strictly on this machine.
                </p>
                <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-2.5">
                  <div className="text-[10px] font-medium text-[var(--text-muted)] uppercase">
                    Local Vault File
                  </div>
                  <div className="mt-0.5 font-mono text-[11px] break-all text-[var(--text-primary)]">
                    {status.vaultPath}
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
