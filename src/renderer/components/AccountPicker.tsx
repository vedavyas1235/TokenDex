import { useEffect, useMemo, useRef, useState } from 'react';
import { Check, ChevronDown, Plus, User } from 'lucide-react';
import type { ApiKeyEntry } from '../../vault-core/types';

interface AccountPickerProps {
  provider: string;
  value: string;
  existingEntries: ApiKeyEntry[];
  savedAccounts: Record<string, string[]>;
  onChange: (account: string) => void;
  onAddSavedAccount: (provider: string, account: string) => Promise<void> | void;
}

export function AccountPicker({
  provider,
  value,
  existingEntries,
  savedAccounts,
  onChange,
  onAddSavedAccount,
}: AccountPickerProps) {
  const [open, setOpen] = useState(false);
  const [addingNew, setAddingNew] = useState(false);
  const [newAccountName, setNewAccountName] = useState('');
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        setOpen(false);
        setAddingNew(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  const providerKey = provider.trim().toLowerCase();

  const { providerAccounts, accountCounts } = useMemo(() => {
    const counts = new Map<string, number>();
    const list: string[] = ['Default'];
    const seenLower = new Set<string>(['default']);

    const addUnique = (raw: string) => {
      const trimmed = raw.trim();
      if (!trimmed) return;
      const lower = trimmed.toLowerCase();
      if (!seenLower.has(lower)) {
        seenLower.add(lower);
        list.push(trimmed);
      }
    };

    for (const acc of savedAccounts[providerKey] ?? []) {
      addUnique(acc);
    }

    for (const entry of existingEntries) {
      if (entry.provider.trim().toLowerCase() === providerKey) {
        const acc = entry.account?.trim() || 'Default';
        addUnique(acc);
        const key = acc.toLowerCase();
        counts.set(key, (counts.get(key) ?? 0) + 1);
      }
    }

    // Include current selected value if user just created it
    addUnique(value);

    return { providerAccounts: list, accountCounts: counts };
  }, [existingEntries, savedAccounts, providerKey, value]);

  const currentAccount = value.trim() || 'Default';
  const currentKeyCount = accountCounts.get(currentAccount.toLowerCase()) ?? 0;

  const handleConfirmNewAccount = async () => {
    const trimmed = newAccountName.trim();
    if (!trimmed) return;
    await onAddSavedAccount(provider, trimmed);
    onChange(trimmed);
    setNewAccountName('');
    setAddingNew(false);
    setOpen(false);
  };

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="flex w-full items-center justify-between gap-3 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-card)] px-3 py-2 text-left transition hover:border-[var(--border-strong)] focus:border-[var(--accent)] focus:outline-none"
      >
        <div className="flex min-w-0 items-center gap-2.5">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-panel)] text-[var(--text-secondary)]">
            <User className="h-4 w-4" />
          </div>
          <div className="min-w-0">
            <div className="truncate text-[13px] font-medium text-[var(--text-primary)]">
              {currentAccount}
            </div>
            <div className="text-[11px] text-[var(--text-muted)]">
              {currentKeyCount > 0
                ? `${currentKeyCount} ${currentKeyCount === 1 ? 'key' : 'keys'} under ${provider || 'provider'}`
                : currentAccount === 'Default'
                  ? 'Default account'
                  : `Saved for ${provider || 'provider'}`}
            </div>
          </div>
        </div>
        <ChevronDown
          className={`h-4 w-4 shrink-0 text-[var(--text-muted)] transition-transform duration-150 ${
            open ? 'rotate-180' : ''
          }`}
        />
      </button>

      {open && (
        <div className="animate-modal-pop absolute left-0 right-0 top-13 z-50 overflow-hidden rounded-xl border border-[var(--border-strong)] bg-[var(--bg-panel)] shadow-2xl">
          <div className="max-h-56 space-y-0.5 overflow-y-auto p-1.5">
            {providerAccounts.map((acc) => {
              const selected =
                acc.toLowerCase() === currentAccount.toLowerCase();
              const count = accountCounts.get(acc.toLowerCase()) ?? 0;

              return (
                <button
                  key={acc}
                  type="button"
                  onClick={() => {
                    onChange(acc);
                    setOpen(false);
                    setAddingNew(false);
                  }}
                  className={`flex w-full items-center justify-between gap-2.5 rounded-lg px-2.5 py-2 text-left transition-colors ${
                    selected
                      ? 'bg-[var(--accent-soft)] text-[var(--text-primary)]'
                      : 'text-[var(--text-secondary)] hover:bg-[var(--bg-card)]'
                  }`}
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    <User className="h-3.5 w-3.5 shrink-0 text-[var(--text-muted)]" />
                    <span className="truncate text-[13px] font-medium text-[var(--text-primary)]">
                      {acc}
                    </span>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    {count > 0 && (
                      <span className="rounded-md bg-[var(--bg-elevated)] px-1.5 py-0.5 text-[10px] font-medium tabular-nums text-[var(--text-secondary)]">
                        {count} {count === 1 ? 'key' : 'keys'}
                      </span>
                    )}
                    {selected && (
                      <Check className="h-3.5 w-3.5 text-[var(--accent-text)]" />
                    )}
                  </div>
                </button>
              );
            })}
          </div>

          <div className="border-t border-[var(--border-subtle)] p-1.5">
            {!addingNew ? (
              <button
                type="button"
                onClick={() => setAddingNew(true)}
                className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs font-medium text-[var(--accent-text)] transition hover:bg-[var(--accent-soft)]"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Add new account for {provider || 'provider'}</span>
              </button>
            ) : (
              <div className="flex items-center gap-1.5 p-1">
                <input
                  type="text"
                  value={newAccountName}
                  onChange={(e) => setNewAccountName(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      void handleConfirmNewAccount();
                    } else if (e.key === 'Escape') {
                      setAddingNew(false);
                      setNewAccountName('');
                    }
                  }}
                  autoFocus
                  placeholder="e.g. work@gmail.com, Personal"
                  className="flex-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-card)] px-2.5 py-1.5 text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent)] focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => void handleConfirmNewAccount()}
                  className="rounded-lg bg-[var(--accent)] px-3 py-1.5 text-xs font-medium text-white transition hover:bg-[var(--accent-hover)]"
                >
                  Add
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
