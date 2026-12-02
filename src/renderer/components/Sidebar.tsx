import {
  KeyRound,
  Lock,
  Moon,
  Plus,
  Settings,
  ShieldCheck,
  Sparkles,
  Sun,
  Wallet,
} from 'lucide-react';
import type { ThemeMode } from '../../vault-core/types';
import { getProviderAccent } from '../utils/format';
import { ProviderIcon } from './ProviderIcon';

export type SidebarFilter =
  | { kind: 'all' }
  | { kind: 'type'; keyType: 'free' | 'paid' }
  | { kind: 'provider'; provider: string };

interface SidebarProps {
  totalCount: number;
  freeCount: number;
  paidCount: number;
  providers: Array<{ name: string; count: number }>;
  activeFilter: SidebarFilter;
  onSelectFilter: (filter: SidebarFilter) => void;
  onNewKey: () => void;
  isAddingNew: boolean;
  onOpenSettings: () => void;
  passwordEnabled: boolean;
  onLockVault: () => void;
  theme: ThemeMode;
  onToggleTheme: () => void;
}

export function Sidebar({
  totalCount,
  freeCount,
  paidCount,
  providers,
  activeFilter,
  onSelectFilter,
  onNewKey,
  isAddingNew,
  onOpenSettings,
  passwordEnabled,
  onLockVault,
  theme,
  onToggleTheme,
}: SidebarProps) {
  const isSelected = (candidate: SidebarFilter) => {
    if (candidate.kind !== activeFilter.kind) return false;
    if (candidate.kind === 'type' && activeFilter.kind === 'type') {
      return candidate.keyType === activeFilter.keyType;
    }
    if (candidate.kind === 'provider' && activeFilter.kind === 'provider') {
      return candidate.provider === activeFilter.provider;
    }
    return true;
  };

  return (
    <aside className="flex h-full w-56 shrink-0 flex-col border-r border-[var(--border-subtle)] bg-[var(--bg-sidebar)] select-none">
      {/* Top Brand + Theme Toggle */}
      <div className="flex items-center justify-between gap-2 px-4 pt-4 pb-3">
        <div className="flex min-w-0 items-center gap-2.5">
          <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[var(--accent)] text-white">
            <KeyRound className="h-3.5 w-3.5" />
          </div>
          <div className="min-w-0">
            <div className="truncate text-[13px] font-semibold tracking-tight text-[var(--text-primary)]">
              Token Dex
            </div>
            <div className="flex items-center gap-1.5 text-[10px] text-[var(--text-muted)]">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
              <span>Offline</span>
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={onToggleTheme}
          title={
            theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'
          }
          aria-label={
            theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'
          }
          className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-panel)] text-[var(--text-secondary)] transition-colors hover:bg-[var(--bg-card)] hover:text-[var(--text-primary)]"
        >
          {theme === 'dark' ? (
            <Sun className="h-3.5 w-3.5" />
          ) : (
            <Moon className="h-3.5 w-3.5" />
          )}
        </button>
      </div>

      {/* Minimal Action Button */}
      <div className="px-3 py-1.5">
        <button
          type="button"
          onClick={onNewKey}
          className={`flex w-full items-center justify-center gap-1.5 rounded-lg px-3 py-1.5 text-[13px] font-medium transition-all ${
            isAddingNew
              ? 'bg-[var(--accent)] text-white'
              : 'border border-[var(--border-strong)] bg-[var(--bg-panel)] text-[var(--text-primary)] hover:border-[var(--accent)]/50 hover:bg-[var(--accent-soft)] hover:text-[var(--accent-text)]'
          }`}
        >
          <Plus className="h-3.5 w-3.5" />
          <span>New API Key</span>
        </button>
      </div>

      {/* Navigation */}
      <div className="flex-1 overflow-y-auto px-2.5 py-3">
        <div className="mb-1 px-2 text-[10px] font-semibold tracking-wider text-[var(--text-muted)] uppercase">
          Vault
        </div>
        <div className="space-y-0.5">
          <button
            type="button"
            onClick={() => onSelectFilter({ kind: 'all' })}
            className={`flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-[13px] transition-colors ${
              isSelected({ kind: 'all' })
                ? 'bg-[var(--bg-elevated)] font-medium text-[var(--text-primary)]'
                : 'text-[var(--text-secondary)] hover:bg-[var(--bg-card)] hover:text-[var(--text-primary)]'
            }`}
          >
            <span className="flex items-center gap-2">
              <ShieldCheck className="h-3.5 w-3.5 text-[var(--accent-text)]" />
              <span>All Keys</span>
            </span>
            <span className="text-[11px] tabular-nums text-[var(--text-muted)]">
              {totalCount}
            </span>
          </button>

          <button
            type="button"
            onClick={() => onSelectFilter({ kind: 'type', keyType: 'free' })}
            className={`flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-[13px] transition-colors ${
              isSelected({ kind: 'type', keyType: 'free' })
                ? 'bg-[var(--bg-elevated)] font-medium text-[var(--text-primary)]'
                : 'text-[var(--text-secondary)] hover:bg-[var(--bg-card)] hover:text-[var(--text-primary)]'
            }`}
          >
            <span className="flex items-center gap-2">
              <Sparkles className="h-3.5 w-3.5 text-emerald-500" />
              <span>Free Tier</span>
            </span>
            <span className="text-[11px] tabular-nums text-[var(--text-muted)]">
              {freeCount}
            </span>
          </button>

          <button
            type="button"
            onClick={() => onSelectFilter({ kind: 'type', keyType: 'paid' })}
            className={`flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-[13px] transition-colors ${
              isSelected({ kind: 'type', keyType: 'paid' })
                ? 'bg-[var(--bg-elevated)] font-medium text-[var(--text-primary)]'
                : 'text-[var(--text-secondary)] hover:bg-[var(--bg-card)] hover:text-[var(--text-primary)]'
            }`}
          >
            <span className="flex items-center gap-2">
              <Wallet className="h-3.5 w-3.5 text-amber-500" />
              <span>Paid Keys</span>
            </span>
            <span className="text-[11px] tabular-nums text-[var(--text-muted)]">
              {paidCount}
            </span>
          </button>
        </div>

        {/* Providers List */}
        {providers.length > 0 && (
          <div className="mt-5">
            <div className="mb-1 px-2 text-[10px] font-semibold tracking-wider text-[var(--text-muted)] uppercase">
              Providers
            </div>
            <div className="space-y-0.5">
              {providers.map((p) => {
                const selected = isSelected({
                  kind: 'provider',
                  provider: p.name,
                });
                const accent = getProviderAccent(p.name);
                return (
                  <button
                    key={p.name}
                    type="button"
                    onClick={() =>
                      onSelectFilter({ kind: 'provider', provider: p.name })
                    }
                    className={`flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-[13px] transition-colors ${
                      selected
                        ? 'bg-[var(--bg-elevated)] font-medium text-[var(--text-primary)]'
                        : 'text-[var(--text-secondary)] hover:bg-[var(--bg-card)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    <span className="flex min-w-0 items-center gap-2">
                      <span
                        className="flex h-4 w-4 shrink-0 items-center justify-center"
                        style={{ color: accent }}
                      >
                        <ProviderIcon provider={p.name} className="h-3.5 w-3.5" />
                      </span>
                      <span className="truncate">{p.name}</span>
                    </span>
                    <span className="ml-2 shrink-0 text-[11px] tabular-nums text-[var(--text-muted)]">
                      {p.count}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* Footer */}
      <div className="space-y-0.5 border-t border-[var(--border-subtle)] p-2.5">
        {passwordEnabled && (
          <button
            type="button"
            onClick={onLockVault}
            className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-[13px] font-medium text-amber-500 transition-colors hover:bg-amber-500/10"
          >
            <Lock className="h-3.5 w-3.5" />
            <span>Lock Vault</span>
          </button>
        )}
        <button
          type="button"
          onClick={onOpenSettings}
          className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-[13px] text-[var(--text-secondary)] transition-colors hover:bg-[var(--bg-card)] hover:text-[var(--text-primary)]"
        >
          <Settings className="h-3.5 w-3.5" />
          <span>Settings & Backup</span>
        </button>
      </div>
    </aside>
  );
}
