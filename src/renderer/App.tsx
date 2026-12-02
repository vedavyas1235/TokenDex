import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type {
  ApiKeyEntry,
  ApiKeyEntryInput,
  BackupImportResult,
  UpdatableVaultSettings,
  VaultSettings,
  VaultStatus,
} from '../vault-core/types';
import { BrowserPopupPreview } from './components/BrowserPopupPreview';
import { ConfirmDialog } from './components/ConfirmDialog';
import { KeyDetail } from './components/KeyDetail';
import { KeyFormModal } from './components/KeyFormModal';
import { KeyList, type SortMode } from './components/KeyList';
import { LockScreen } from './components/LockScreen';
import { SettingsModal } from './components/SettingsModal';
import { Sidebar, type SidebarFilter } from './components/Sidebar';
import { ToastContainer, type ToastMessage } from './components/Toast';
import { isBrowserPreviewMode } from './utils/browser-preview-bridge';

const DEFAULT_SETTINGS: VaultSettings = {
  passwordEnabled: false,
  autoLockMinutes: 15,
  theme: 'dark',
  runInBackground: false,
  floatingBubbleEnabled: false,
  globalShortcutEnabled: false,
  bubblePosition: null,
  savedAccounts: {},
};

export function App() {
  const [status, setStatus] = useState<VaultStatus | null>(null);
  const [entries, setEntries] = useState<ApiKeyEntry[]>([]);
  const [settings, setSettings] = useState<VaultSettings>(DEFAULT_SETTINGS);

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [filter, setFilter] = useState<SidebarFilter>({ kind: 'all' });
  const [searchQuery, setSearchQuery] = useState('');
  const [sortMode, setSortMode] = useState<SortMode>('updated');

  const [formOpen, setFormOpen] = useState(false);
  const [editingEntry, setEditingEntry] = useState<ApiKeyEntry | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<ApiKeyEntry | null>(null);

  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const toastIdRef = useRef(0);

  const notify = useCallback(
    (text: string, kind: 'success' | 'error' = 'success') => {
      const id = ++toastIdRef.current;
      setToasts((prev) => [...prev, { id, text, kind }]);
      setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 2800);
    },
    []
  );

  // Apply theme to <html>
  useEffect(() => {
    const root = document.documentElement;
    if (settings.theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [settings.theme]);

  const loadUnlockedData = useCallback(async () => {
    const [nextEntries, nextSettings] = await Promise.all([
      window.tokenDex.listEntries(),
      window.tokenDex.getSettings(),
    ]);
    setEntries(nextEntries);
    setSettings(nextSettings);
    setSelectedId((prev) => {
      if (prev && nextEntries.some((e) => e.id === prev)) return prev;
      return nextEntries[0]?.id ?? null;
    });
  }, []);

  // Initial bootstrap + auto-lock listener + user activity pings
  useEffect(() => {
    let mounted = true;
    window.tokenDex.getStatus().then(async (initialStatus) => {
      if (!mounted) return;
      setStatus(initialStatus);
      if (!initialStatus.locked) {
        await loadUnlockedData();
      }
    });

    const unsubLock = window.tokenDex.onVaultLocked((nextStatus) => {
      setStatus(nextStatus);
      setEntries([]);
      setFormOpen(false);
      setSettingsOpen(false);
      setDeleteTarget(null);
    });

    const unsubUpdated = window.tokenDex.onVaultUpdated(() => {
      void window.tokenDex.getStatus().then(async (nextStatus) => {
        if (!mounted) return;
        setStatus(nextStatus);
        if (!nextStatus.locked) {
          await loadUnlockedData();
        }
      });
    });

    let lastPing = 0;
    const handleActivity = () => {
      const now = Date.now();
      if (now - lastPing > 5000) {
        lastPing = now;
        window.tokenDex.reportActivity();
      }
    };

    window.addEventListener('pointerdown', handleActivity);
    window.addEventListener('keydown', handleActivity);

    return () => {
      mounted = false;
      unsubLock();
      unsubUpdated();
      window.removeEventListener('pointerdown', handleActivity);
      window.removeEventListener('keydown', handleActivity);
    };
  }, [loadUnlockedData]);

  const handleUnlock = async (password: string) => {
    const nextStatus = await window.tokenDex.unlock(password);
    setStatus(nextStatus);
    await loadUnlockedData();
  };

  const handleLockVault = async () => {
    const nextStatus = await window.tokenDex.lock();
    setStatus(nextStatus);
    setEntries([]);
    setFormOpen(false);
    setSettingsOpen(false);
  };

  const handleSaveEntry = async (
    input: ApiKeyEntryInput,
    existingId?: string
  ) => {
    if (existingId) {
      const updated = await window.tokenDex.updateEntry(existingId, input);
      setEntries((prev) =>
        prev.map((item) => (item.id === updated.id ? updated : item))
      );
      setSelectedId(updated.id);
      notify(`Updated "${updated.title}"`);
    } else {
      const created = await window.tokenDex.createEntry(input);
      setEntries((prev) => [created, ...prev]);
      setSelectedId(created.id);
      notify(`Saved "${created.title}"`);
    }
    setStatus(await window.tokenDex.getStatus());
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    const target = deleteTarget;
    setDeleteTarget(null);
    await window.tokenDex.deleteEntry(target.id);
    setEntries((prev) => {
      const remaining = prev.filter((item) => item.id !== target.id);
      if (selectedId === target.id) {
        setSelectedId(remaining[0]?.id ?? null);
      }
      return remaining;
    });
    setStatus(await window.tokenDex.getStatus());
    notify(`Deleted "${target.title}"`);
  };

  const handleCopy = async (text: string, label = 'Copied to clipboard') => {
    await window.tokenDex.copyToClipboard(text);
    notify(label);
  };

  const handleUpdateSettings = async (partial: UpdatableVaultSettings) => {
    const next = await window.tokenDex.updateSettings(partial);
    setSettings(next);
    setStatus(await window.tokenDex.getStatus());
  };

  const handleEnablePassword = async (newPassword: string) => {
    const nextStatus = await window.tokenDex.enablePassword(newPassword);
    setStatus(nextStatus);
    setSettings(await window.tokenDex.getSettings());
  };

  const handleDisablePassword = async (currentPassword: string) => {
    const nextStatus = await window.tokenDex.disablePassword(currentPassword);
    setStatus(nextStatus);
    setSettings(await window.tokenDex.getSettings());
  };

  const handleChangePassword = async (
    currentPassword: string,
    newPassword: string
  ) => {
    const nextStatus = await window.tokenDex.changePassword(
      currentPassword,
      newPassword
    );
    setStatus(nextStatus);
  };

  const handleAfterImport = async (_result: BackupImportResult) => {
    setStatus(await window.tokenDex.getStatus());
    await loadUnlockedData();
  };

  const providerCounts = useMemo(() => {
    const counts = new Map<string, number>();
    for (const e of entries) {
      counts.set(e.provider, (counts.get(e.provider) ?? 0) + 1);
    }
    return Array.from(counts.entries())
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [entries]);

  const freeCount = useMemo(
    () => entries.filter((e) => e.keyType === 'free').length,
    [entries]
  );
  const paidCount = useMemo(
    () => entries.filter((e) => e.keyType === 'paid').length,
    [entries]
  );

  const filteredEntries = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = entries.filter((entry) => {
      if (filter.kind === 'type' && entry.keyType !== filter.keyType) {
        return false;
      }
      if (filter.kind === 'provider' && entry.provider !== filter.provider) {
        return false;
      }
      if (!q) return true;
      return (
        entry.title.toLowerCase().includes(q) ||
        entry.provider.toLowerCase().includes(q) ||
        entry.account.toLowerCase().includes(q) ||
        entry.baseUrl.toLowerCase().includes(q) ||
        entry.additionalInfo.toLowerCase().includes(q) ||
        entry.models.some((m) => m.toLowerCase().includes(q))
      );
    });

    return [...list].sort((a, b) => {
      switch (sortMode) {
        case 'title':
          return a.title.localeCompare(b.title);
        case 'provider':
          return a.provider.localeCompare(b.provider) || a.title.localeCompare(b.title);
        case 'expiration': {
          if (!a.expirationDate && !b.expirationDate) return 0;
          if (!a.expirationDate) return 1;
          if (!b.expirationDate) return -1;
          return a.expirationDate.localeCompare(b.expirationDate);
        }
        case 'updated':
        default:
          return b.updatedAt.localeCompare(a.updatedAt);
      }
    });
  }, [entries, filter, searchQuery, sortMode]);

  const selectedEntry = useMemo(
    () => entries.find((e) => e.id === selectedId) ?? null,
    [entries, selectedId]
  );

  if (!status) {
    return (
      <div className="flex h-full items-center justify-center bg-[var(--bg-app)] text-sm text-[var(--text-muted)]">
        Opening Token Dex vault...
      </div>
    );
  }

  if (status.locked) {
    return <LockScreen onUnlock={handleUnlock} />;
  }

  return (
    <div className="flex h-full w-full overflow-hidden bg-[var(--bg-app)] text-[var(--text-primary)]">
      <Sidebar
        totalCount={entries.length}
        freeCount={freeCount}
        paidCount={paidCount}
        providers={providerCounts}
        activeFilter={filter}
        onSelectFilter={setFilter}
        onNewKey={() => {
          setEditingEntry(null);
          setFormOpen(true);
        }}
        isAddingNew={formOpen && editingEntry === null}
        onOpenSettings={() => setSettingsOpen(true)}
        passwordEnabled={status.passwordEnabled}
        onLockVault={handleLockVault}
        theme={settings.theme}
        onToggleTheme={() =>
          handleUpdateSettings({
            theme: settings.theme === 'dark' ? 'light' : 'dark',
          })
        }
      />

      <KeyList
        entries={filteredEntries}
        selectedId={selectedId}
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        sortMode={sortMode}
        onSortChange={setSortMode}
        onSelect={(id) => {
          setFormOpen(false);
          setSelectedId(id);
        }}
        onQuickCopyKey={(entry) =>
          handleCopy(entry.apiKey, `Copied key for "${entry.title}"`)
        }
        onNewKey={() => {
          setEditingEntry(null);
          setFormOpen(true);
        }}
        hasAnyEntriesInVault={entries.length > 0}
      />

      {formOpen ? (
        <KeyFormModal
          open={formOpen}
          editingEntry={editingEntry}
          existingEntries={entries}
          savedAccounts={settings.savedAccounts}
          onAddSavedAccount={async (providerName, accountName) => {
            const key = providerName.trim().toLowerCase();
            const trimmed = accountName.trim();
            if (!key || !trimmed || trimmed === 'Default') return;
            const current = settings.savedAccounts[key] ?? [];
            if (current.some((a) => a.toLowerCase() === trimmed.toLowerCase())) {
              return;
            }
            await handleUpdateSettings({
              savedAccounts: {
                ...settings.savedAccounts,
                [key]: [...current, trimmed],
              },
            });
          }}
          onClose={() => setFormOpen(false)}
          onSave={handleSaveEntry}
        />
      ) : (
        <KeyDetail
          entry={selectedEntry}
          onEdit={(entry) => {
            setEditingEntry(entry);
            setFormOpen(true);
          }}
          onDelete={(entry) => setDeleteTarget(entry)}
          onCopy={handleCopy}
          onNewKey={() => {
            setEditingEntry(null);
            setFormOpen(true);
          }}
        />
      )}

      <SettingsModal
        open={settingsOpen}
        status={status}
        settings={settings}
        onClose={() => setSettingsOpen(false)}
        onUpdateSettings={handleUpdateSettings}
        onEnablePassword={handleEnablePassword}
        onDisablePassword={handleDisablePassword}
        onChangePassword={handleChangePassword}
        onAfterImport={handleAfterImport}
        onNotify={notify}
      />

      <ConfirmDialog
        open={deleteTarget !== null}
        title="Delete API Key?"
        message={
          deleteTarget
            ? `Are you sure you want to permanently delete "${deleteTarget.title}" (${deleteTarget.provider}) from your local vault?`
            : ''
        }
        confirmLabel="Delete Key"
        danger
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />

      <ToastContainer toasts={toasts} />

      {isBrowserPreviewMode() && (
        <BrowserPopupPreview
          entries={entries}
          settings={settings}
          onCopy={handleCopy}
        />
      )}
    </div>
  );
}

export default App;
