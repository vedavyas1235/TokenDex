import { useEffect, useMemo, useRef, useState } from 'react';
import { Check, ChevronDown, Plus, Search } from 'lucide-react';
import { PROVIDER_PRESETS } from '../../vault-core/providers';
import { ProviderBadge } from './ProviderIcon';

export const CUSTOM_PROVIDER_VALUE = '__custom__';

interface ProviderPickerProps {
  selection: string;
  customProvider: string;
  providerKeyCounts: Record<string, number>;
  onSelect: (value: string) => void;
  onCustomChange: (value: string) => void;
}

export function ProviderPicker({
  selection,
  customProvider,
  providerKeyCounts,
  onSelect,
  onCustomChange,
}: ProviderPickerProps) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  const filteredPresets = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return PROVIDER_PRESETS;
    return PROVIDER_PRESETS.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        p.defaultBaseUrl.toLowerCase().includes(q)
    );
  }, [query]);

  const isCustom = selection === CUSTOM_PROVIDER_VALUE;
  const displayName = isCustom
    ? customProvider.trim() || 'Custom Provider'
    : selection;
  const currentCount = isCustom
    ? providerKeyCounts[customProvider.trim()] ?? 0
    : providerKeyCounts[selection] ?? 0;

  return (
    <div ref={containerRef} className="relative space-y-2">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="flex w-full items-center justify-between gap-3 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-card)] px-3 py-2 text-left transition hover:border-[var(--border-strong)] focus:border-[var(--accent)] focus:outline-none"
      >
        <div className="flex min-w-0 items-center gap-2.5">
          <ProviderBadge provider={displayName} size="sm" />
          <div className="min-w-0">
            <div className="truncate text-[13px] font-medium text-[var(--text-primary)]">
              {displayName}
            </div>
            <div className="text-[11px] text-[var(--text-muted)]">
              {currentCount > 0
                ? `${currentCount} ${currentCount === 1 ? 'key' : 'keys'} in vault`
                : isCustom
                  ? 'Custom provider'
                  : 'Provider preset'}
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
          <div className="border-b border-[var(--border-subtle)] p-2">
            <div className="relative">
              <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-[var(--text-muted)]" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search providers..."
                autoFocus
                className="w-full rounded-lg bg-[var(--bg-card)] py-1.5 pr-3 pl-8 text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none"
              />
            </div>
          </div>

          <div className="max-h-60 space-y-0.5 overflow-y-auto p-1.5">
            {filteredPresets.map((preset) => {
              const selected = !isCustom && selection === preset.name;
              const existingCount = providerKeyCounts[preset.name] ?? 0;

              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => {
                    onSelect(preset.name);
                    setOpen(false);
                    setQuery('');
                  }}
                  className={`flex w-full items-center justify-between gap-2.5 rounded-lg px-2.5 py-2 text-left transition-colors ${
                    selected
                      ? 'bg-[var(--accent-soft)] text-[var(--text-primary)]'
                      : 'text-[var(--text-secondary)] hover:bg-[var(--bg-card)]'
                  }`}
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    <ProviderBadge provider={preset.name} size="sm" />
                    <div className="min-w-0">
                      <div className="truncate text-[13px] font-medium text-[var(--text-primary)]">
                        {preset.name}
                      </div>
                      <div className="truncate font-mono text-[10px] text-[var(--text-muted)]">
                        {preset.defaultBaseUrl}
                      </div>
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-2">
                    {existingCount > 0 && (
                      <span className="rounded-md bg-[var(--bg-elevated)] px-1.5 py-0.5 text-[10px] font-medium tabular-nums text-[var(--text-secondary)]">
                        {existingCount} saved
                      </span>
                    )}
                    {selected && (
                      <Check className="h-3.5 w-3.5 text-[var(--accent-text)]" />
                    )}
                  </div>
                </button>
              );
            })}

            <button
              type="button"
              onClick={() => {
                onSelect(CUSTOM_PROVIDER_VALUE);
                setOpen(false);
                setQuery('');
              }}
              className={`mt-1 flex w-full items-center justify-between gap-2.5 rounded-lg border-t border-[var(--border-subtle)] px-2.5 py-2 text-left transition-colors ${
                isCustom
                  ? 'bg-[var(--accent-soft)] text-[var(--text-primary)]'
                  : 'text-[var(--text-secondary)] hover:bg-[var(--bg-card)]'
              }`}
            >
              <div className="flex items-center gap-2.5">
                <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-dashed border-[var(--border-strong)] bg-[var(--bg-card)] text-[var(--text-secondary)]">
                  <Plus className="h-3.5 w-3.5" />
                </div>
                <div>
                  <div className="text-[13px] font-medium text-[var(--text-primary)]">
                    Custom Provider
                  </div>
                  <div className="text-[10px] text-[var(--text-muted)]">
                    Type any custom or self-hosted provider
                  </div>
                </div>
              </div>
              {isCustom && (
                <Check className="h-3.5 w-3.5 text-[var(--accent-text)]" />
              )}
            </button>
          </div>
        </div>
      )}

      {isCustom && (
        <input
          type="text"
          value={customProvider}
          onChange={(e) => onCustomChange(e.target.value)}
          placeholder="Provider name (e.g. Fireworks AI, Azure OpenAI)"
          className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-card)] px-3 py-2 text-[13px] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent)] focus:outline-none"
        />
      )}
    </div>
  );
}
