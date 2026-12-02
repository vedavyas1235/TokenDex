import { useState } from 'react';
import {
  ArrowUpDown,
  Check,
  Copy,
  KeyRound,
  Plus,
  Search,
  X,
} from 'lucide-react';
import type { ApiKeyEntry } from '../../vault-core/types';
import { getExpirationInfo } from '../utils/format';
import { ProviderBadge } from './ProviderIcon';

export type SortMode = 'updated' | 'title' | 'provider' | 'expiration';

interface KeyListProps {
  entries: ApiKeyEntry[];
  selectedId: string | null;
  searchQuery: string;
  onSearchChange: (value: string) => void;
  sortMode: SortMode;
  onSortChange: (mode: SortMode) => void;
  onSelect: (id: string) => void;
  onQuickCopyKey: (entry: ApiKeyEntry) => Promise<void> | void;
  onNewKey: () => void;
  hasAnyEntriesInVault: boolean;
}

export function KeyList({
  entries,
  selectedId,
  searchQuery,
  onSearchChange,
  sortMode,
  onSortChange,
  onSelect,
  onQuickCopyKey,
  onNewKey,
  hasAnyEntriesInVault,
}: KeyListProps) {
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const handleQuickCopy = async (e: React.MouseEvent, entry: ApiKeyEntry) => {
    e.stopPropagation();
    await onQuickCopyKey(entry);
    setCopiedId(entry.id);
    setTimeout(() => setCopiedId((prev) => (prev === entry.id ? null : prev)), 1500);
  };

  return (
    <section className="flex h-full w-72 shrink-0 flex-col border-r border-[var(--border-subtle)] bg-[var(--bg-panel)]">
      {/* Clean Search Header */}
      <div className="space-y-2 border-b border-[var(--border-subtle)] px-3 pt-4 pb-2.5">
        <div className="relative">
          <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-[var(--text-muted)]" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Search keys..."
            className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-card)] py-1.5 pr-7 pl-8 text-[12.5px] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] transition focus:border-[var(--accent)] focus:outline-none"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => onSearchChange('')}
              className="absolute top-1/2 right-2 -translate-y-1/2 text-[var(--text-muted)] hover:text-[var(--text-primary)]"
              title="Clear search"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>

        <div className="flex items-center justify-between px-0.5 text-[11px] text-[var(--text-muted)]">
          <span>
            {entries.length} {entries.length === 1 ? 'key' : 'keys'}
          </span>
          <div className="flex items-center gap-1">
            <ArrowUpDown className="h-3 w-3 opacity-65" />
            <select
              value={sortMode}
              onChange={(e) => onSortChange(e.target.value as SortMode)}
              className="cursor-pointer bg-transparent py-0.5 text-[11px] text-[var(--text-secondary)] focus:outline-none"
            >
              <option value="updated" className="bg-zinc-900 text-zinc-100">
                Recent
              </option>
              <option value="title" className="bg-zinc-900 text-zinc-100">
                Title (A–Z)
              </option>
              <option value="provider" className="bg-zinc-900 text-zinc-100">
                Provider
              </option>
              <option value="expiration" className="bg-zinc-900 text-zinc-100">
                Expiration
              </option>
            </select>
          </div>
        </div>
      </div>

      {/* Key Items */}
      <div className="flex-1 space-y-0.5 overflow-y-auto p-2">
        {entries.length === 0 ? (
          <div className="flex h-full flex-col items-center justify-center px-4 text-center">
            <div className="mb-2.5 flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--bg-card)] text-[var(--text-muted)]">
              <KeyRound className="h-4.5 w-4.5" />
            </div>
            <p className="text-[13px] font-medium text-[var(--text-primary)]">
              {hasAnyEntriesInVault ? 'No matches found' : 'Vault is empty'}
            </p>
            <p className="mt-1 text-xs text-[var(--text-muted)]">
              {hasAnyEntriesInVault
                ? 'Clear your search or try another filter.'
                : 'Add your first API key to store it safely offline.'}
            </p>
            {!hasAnyEntriesInVault && (
              <button
                type="button"
                onClick={onNewKey}
                className="mt-3.5 inline-flex items-center gap-1.5 rounded-lg bg-[var(--accent)] px-3 py-1.5 text-xs font-medium text-white transition hover:bg-[var(--accent-hover)]"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Add Key</span>
              </button>
            )}
          </div>
        ) : (
          entries.map((entry) => {
            const isActive = entry.id === selectedId;
            const exp = getExpirationInfo(entry.expirationDate);
            const isCopied = copiedId === entry.id;

            return (
              <div
                key={entry.id}
                role="button"
                tabIndex={0}
                onClick={() => onSelect(entry.id)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    onSelect(entry.id);
                  }
                }}
                className={`group relative cursor-pointer rounded-lg px-2.5 py-2.5 transition-colors ${
                  isActive
                    ? 'bg-[var(--accent-soft)]'
                    : 'hover:bg-[var(--bg-card)]'
                }`}
              >
                <div className="flex items-center gap-2.5">
                  <ProviderBadge provider={entry.provider} size="sm" />

                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-1.5">
                      <h3
                        className={`truncate text-[13px] font-medium ${
                          isActive
                            ? 'text-[var(--accent-text)]'
                            : 'text-[var(--text-primary)]'
                        }`}
                      >
                        {entry.title}
                      </h3>
                      <button
                        type="button"
                        onClick={(e) => handleQuickCopy(e, entry)}
                        title="Copy API key"
                        className={`shrink-0 rounded-md p-1 transition ${
                          isCopied
                            ? 'text-emerald-500 opacity-100'
                            : 'text-[var(--text-muted)] opacity-0 group-hover:opacity-100 hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)]'
                        }`}
                      >
                        {isCopied ? (
                          <Check className="h-3.5 w-3.5" />
                        ) : (
                          <Copy className="h-3.5 w-3.5" />
                        )}
                      </button>
                    </div>

                    <div className="mt-0.5 flex items-center gap-1.5 text-[11px] text-[var(--text-muted)]">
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
                            ? 'text-emerald-500'
                            : 'text-amber-500'
                        }
                      >
                        {entry.keyType === 'free' ? 'Free' : 'Paid'}
                      </span>
                      {entry.budget && (
                        <>
                          <span>·</span>
                          <span className="truncate">{entry.budget}</span>
                        </>
                      )}
                    </div>
                  </div>
                </div>

                {(exp.tone === 'expired' || exp.tone === 'warning') && (
                  <div className="mt-1.5 pl-10.5">
                    <span
                      className={`inline-block rounded px-1.5 py-0.5 text-[10px] font-medium ${
                        exp.tone === 'expired'
                          ? 'bg-rose-500/12 text-rose-500'
                          : 'bg-amber-500/12 text-amber-500'
                      }`}
                    >
                      {exp.label}
                    </span>
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>
    </section>
  );
}
