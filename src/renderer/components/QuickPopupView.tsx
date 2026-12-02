import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import {
  Check,
  Copy,
  ExternalLink,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  Search,
  X,
} from 'lucide-react';
import type { ApiKeyEntry, VaultStatus } from '../../vault-core/types';
import { maskApiKeyLastTwo } from '../utils/format';
import { MarqueeText } from './MarqueeText';
import { ProviderBadge } from './ProviderIcon';

export function QuickPopupView() {
  const [status, setStatus] = useState<VaultStatus | null>(null);
  const [entries, setEntries] = useState<ApiKeyEntry[]>([]);
  const [query, setQuery] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [revealedIds, setRevealedIds] = useState<Record<string, boolean>>({});

  const [password, setPassword] = useState('');
  const [unlockError, setUnlockError] = useState<string | null>(null);
  const [unlocking, setUnlocking] = useState(false);

  const searchInputRef = useRef<HTMLInputElement>(null);

  const refresh = useCallback(async () => {
    const nextStatus = await window.tokenDex.getStatus();
    setStatus(nextStatus);
    if (nextStatus.theme === 'dark') {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
    if (!nextStatus.locked) {
      const list = await window.tokenDex.listEntries();
      setEntries(list);
      setRevealedIds({});
      setTimeout(() => searchInputRef.current?.focus(), 30);
    } else {
      setEntries([]);
      setRevealedIds({});
    }
  }, []);

  useEffect(() => {
    void refresh();

    const unsubUpdate = window.tokenDex.onVaultUpdated(() => {
      void refresh();
    });
    const unsubLock = window.tokenDex.onVaultLocked((nextStatus) => {
      setStatus(nextStatus);
      setEntries([]);
      setRevealedIds({});
    });

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setRevealedIds({});
        void window.tokenDex.hideQuickPopup();
      }
    };
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      unsubUpdate();
      unsubLock();
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [refresh]);

  const filteredEntries = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return entries;
    return entries.filter(
      (e) =>
        e.title.toLowerCase().includes(q) ||
        e.provider.toLowerCase().includes(q) ||
        (e.account && e.account.toLowerCase().includes(q)) ||
        e.keyType.toLowerCase().includes(q)
    );
  }, [entries, query]);

  const handleCopyKey = async (entry: ApiKeyEntry) => {
    await window.tokenDex.copyToClipboard(entry.apiKey);
    setCopiedId(entry.id);
    setTimeout(() => {
      setCopiedId(null);
      setRevealedIds({});
      void window.tokenDex.hideQuickPopup();
    }, 450);
  };

  const toggleReveal = (id: string) => {
    setRevealedIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const handleUnlock = async (e: FormEvent) => {
    e.preventDefault();
    if (!password) return;
    setUnlockError(null);
    setUnlocking(true);
    try {
      await window.tokenDex.unlock(password);
      setPassword('');
      await refresh();
    } catch (err) {
      setUnlockError(
        err instanceof Error ? err.message : 'Incorrect master password.'
      );
    } finally {
      setUnlocking(false);
    }
  };

  return (
    <div className="h-full w-full select-none">
      <div className="flex h-full w-full flex-col overflow-hidden border border-[var(--border-strong)] bg-[var(--bg-panel)] text-[var(--text-primary)]">
        {/* Compact Header */}
        <div className="flex items-center justify-between border-b border-[var(--border-subtle)] bg-[var(--bg-sidebar)] px-3 py-2">
          <div className="flex items-center gap-1.5">
            <div className="flex h-5 w-5 items-center justify-center rounded-md bg-[var(--accent)] text-white">
              <KeyRound className="h-3 w-3" />
            </div>
            <span className="text-[11.5px] font-semibold tracking-tight text-[var(--text-primary)]">
              Token Dex
            </span>
          </div>

          <div className="flex items-center gap-0.5">
            <button
              type="button"
              onClick={() => void window.tokenDex.openMainApp()}
              title="Open full Token Dex app"
              className="rounded p-1 text-[var(--text-muted)] transition hover:bg-[var(--bg-card)] hover:text-[var(--text-primary)]"
            >
              <ExternalLink className="h-3 w-3" />
            </button>
            <button
              type="button"
              onClick={() => {
                setRevealedIds({});
                void window.tokenDex.hideQuickPopup();
              }}
              title="Close popup (Esc)"
              className="rounded p-1 text-[var(--text-muted)] transition hover:bg-[var(--bg-card)] hover:text-[var(--text-primary)]"
            >
              <X className="h-3 w-3" />
            </button>
          </div>
        </div>

        {/* Locked State */}
        {status?.locked ? (
          <div className="flex flex-1 flex-col items-center justify-center p-4 text-center">
            <div className="mb-2.5 flex h-8 w-8 items-center justify-center rounded-lg bg-[var(--accent-soft)] text-[var(--accent-text)]">
              <Lock className="h-4 w-4" />
            </div>
            <p className="text-xs font-semibold text-[var(--text-primary)]">
              Vault Locked
            </p>
            <p className="mt-0.5 text-[11px] text-[var(--text-muted)]">
              Enter master password to unlock.
            </p>

            <form onSubmit={handleUnlock} className="mt-3 w-full space-y-2">
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoFocus
                placeholder="Master password"
                className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-card)] px-2.5 py-1 text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent)] focus:outline-none"
              />
              {unlockError && (
                <p className="text-[10.5px] font-medium text-rose-500">
                  {unlockError}
                </p>
              )}
              <button
                type="submit"
                disabled={unlocking}
                className="w-full rounded-lg bg-[var(--accent)] px-3 py-1 text-[11.5px] font-medium text-white transition hover:bg-[var(--accent-hover)] disabled:opacity-60"
              >
                {unlocking ? 'Unlocking...' : 'Unlock'}
              </button>
            </form>
          </div>
        ) : (
          <>
            {/* Compact Search */}
            <div className="border-b border-[var(--border-subtle)] px-2.5 py-1.5">
              <div className="relative">
                <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3 w-3 -translate-y-1/2 text-[var(--text-muted)]" />
                <input
                  ref={searchInputRef}
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search keys..."
                  className="w-full rounded-md border border-[var(--border-subtle)] bg-[var(--bg-card)] py-1 pr-2.5 pl-7 text-[11.5px] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent)] focus:outline-none"
                />
              </div>
            </div>

            {/* Minimal Key Cards */}
            <div className="flex-1 space-y-1 overflow-y-auto p-1.5">
              {filteredEntries.length === 0 ? (
                <div className="flex h-full flex-col items-center justify-center px-4 text-center">
                  <p className="text-[11.5px] font-medium text-[var(--text-secondary)]">
                    {entries.length === 0
                      ? 'No API keys saved yet'
                      : 'No matching keys'}
                  </p>
                </div>
              ) : (
                filteredEntries.map((entry) => {
                  const isCopied = copiedId === entry.id;
                  const isRevealed = Boolean(revealedIds[entry.id]);

                  return (
                    <div
                      key={entry.id}
                      className="rounded-lg border border-transparent px-2.5 py-2 transition-colors hover:border-[var(--border-subtle)] hover:bg-[var(--bg-card)]"
                    >
                      {/* Title + Provider Icon + Eye & Copy Icon Buttons */}
                      <div className="flex items-center gap-2">
                        <ProviderBadge provider={entry.provider} size="xs" />

                        <MarqueeText
                          text={entry.title}
                          className="text-[12px] font-medium leading-tight text-[var(--text-primary)]"
                        />

                        <div className="flex shrink-0 items-center gap-1">
                          <button
                            type="button"
                            onClick={() => toggleReveal(entry.id)}
                            title={isRevealed ? 'Hide API key' : 'Show API key'}
                            aria-label={isRevealed ? 'Hide API key' : 'Show API key'}
                            className="flex h-6 w-6 items-center justify-center rounded-md border border-[var(--border-subtle)] bg-[var(--bg-panel)] text-[var(--text-secondary)] transition hover:border-[var(--border-strong)] hover:text-[var(--text-primary)]"
                          >
                            {isRevealed ? (
                              <EyeOff className="h-3 w-3" />
                            ) : (
                              <Eye className="h-3 w-3" />
                            )}
                          </button>

                          <button
                            type="button"
                            onClick={() => void handleCopyKey(entry)}
                            title="Copy API key"
                            aria-label="Copy API key"
                            className={`flex h-6 w-6 items-center justify-center rounded-md transition ${
                              isCopied
                                ? 'bg-emerald-500/15 text-emerald-500'
                                : 'bg-[var(--accent)] text-white hover:bg-[var(--accent-hover)]'
                            }`}
                          >
                            {isCopied ? (
                              <Check className="h-3 w-3" />
                            ) : (
                              <Copy className="h-3 w-3" />
                            )}
                          </button>
                        </div>
                      </div>

                      {/* Full-width API Key Line */}
                      <div className="mt-1.5 pl-7.5">
                        <div className="no-scrollbar overflow-x-auto rounded bg-[var(--bg-app)]/70 px-2 py-0.5">
                          <code className="block whitespace-nowrap font-mono text-[10.5px] tracking-wide text-[var(--text-primary)] select-all">
                            {isRevealed
                              ? entry.apiKey
                              : maskApiKeyLastTwo(entry.apiKey)}
                          </code>
                        </div>
                      </div>

                      {/* Provider & Type Points */}
                      <div className="mt-1 flex items-center gap-1 pl-7.5 text-[10px] leading-tight text-[var(--text-muted)]">
                        <span className="truncate">{entry.provider}</span>
                        {entry.account && entry.account !== 'Default' && (
                          <>
                            <span>·</span>
                            <span className="truncate">{entry.account}</span>
                          </>
                        )}
                        <span>·</span>
                        <span
                          className={
                            entry.keyType === 'free'
                              ? 'font-medium text-emerald-500'
                              : 'font-medium text-amber-500'
                          }
                        >
                          {entry.keyType === 'free' ? 'Free' : 'Paid'}
                        </span>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
