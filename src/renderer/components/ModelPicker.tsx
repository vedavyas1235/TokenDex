import { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronDown, Plus, Search, X } from 'lucide-react';

interface ModelPickerProps {
  availableModels: string[];
  selectedModels: string[];
  onAdd: (model: string) => void;
  onRemove: (model: string) => void;
}

const MAX_RENDERED_RESULTS = 80;

export function ModelPicker({
  availableModels,
  selectedModels,
  onAdd,
  onRemove,
}: ModelPickerProps) {
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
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

  const selectedSet = useMemo(
    () => new Set(selectedModels.map((m) => m.toLowerCase())),
    [selectedModels]
  );

  const { filtered, totalMatches } = useMemo(() => {
    const q = query.trim().toLowerCase();
    const unselected = availableModels.filter(
      (m) => !selectedSet.has(m.toLowerCase())
    );
    const matches = q
      ? unselected.filter((m) => m.toLowerCase().includes(q))
      : unselected;

    return {
      filtered: matches.slice(0, MAX_RENDERED_RESULTS),
      totalMatches: matches.length,
    };
  }, [availableModels, selectedSet, query]);

  const trimmedQuery = query.trim();
  const canAddCustom =
    trimmedQuery.length > 0 &&
    !selectedSet.has(trimmedQuery.toLowerCase()) &&
    !availableModels.some(
      (m) => m.toLowerCase() === trimmedQuery.toLowerCase()
    );

  const handleCommit = (model: string) => {
    const cleaned = model.trim();
    if (!cleaned) return;
    onAdd(cleaned);
    setQuery('');
    setOpen(false);
  };

  return (
    <div ref={containerRef} className="space-y-2">
      <div className="relative">
        <div className="flex gap-2">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-[var(--text-muted)]" />
            <input
              type="text"
              value={query}
              onFocus={() => setOpen(true)}
              onChange={(e) => {
                setQuery(e.target.value);
                setOpen(true);
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  if (trimmedQuery) {
                    handleCommit(trimmedQuery);
                  }
                } else if (e.key === 'Escape') {
                  setOpen(false);
                }
              }}
              placeholder={
                availableModels.length > 0
                  ? `Search ${availableModels.length} models or type custom ID...`
                  : 'Type model ID and press Enter...'
              }
              className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-card)] py-1.5 pr-8 pl-8 font-mono text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent)] focus:outline-none"
            />
            {availableModels.length > 0 && (
              <button
                type="button"
                onClick={() => setOpen((v) => !v)}
                tabIndex={-1}
                aria-label="Toggle model list"
                className="absolute top-1/2 right-2 -translate-y-1/2 text-[var(--text-muted)] hover:text-[var(--text-primary)]"
              >
                <ChevronDown
                  className={`h-3.5 w-3.5 transition-transform duration-150 ${
                    open ? 'rotate-180' : ''
                  }`}
                />
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={() => handleCommit(query)}
            disabled={!trimmedQuery}
            className="inline-flex items-center gap-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-card)] px-3 py-1.5 text-xs font-medium text-[var(--text-primary)] transition hover:bg-[var(--bg-elevated)] disabled:opacity-45"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Add</span>
          </button>
        </div>

        {/* Autocomplete Dropdown Below Input */}
        {open && (filtered.length > 0 || canAddCustom) && (
          <div className="animate-modal-pop absolute left-0 right-0 top-10 z-40 overflow-hidden rounded-xl border border-[var(--border-strong)] bg-[var(--bg-panel)] shadow-2xl">
            <div className="max-h-56 space-y-0.5 overflow-y-auto p-1.5">
              {canAddCustom && (
                <button
                  type="button"
                  onClick={() => handleCommit(trimmedQuery)}
                  className="flex w-full items-center justify-between gap-2 rounded-lg bg-[var(--accent-soft)] px-2.5 py-1.5 text-left text-xs font-medium text-[var(--accent-text)] transition hover:opacity-90"
                >
                  <span className="flex min-w-0 items-center gap-2">
                    <Plus className="h-3.5 w-3.5 shrink-0" />
                    <span className="truncate font-mono">
                      Add custom &ldquo;{trimmedQuery}&rdquo;
                    </span>
                  </span>
                  <span className="shrink-0 text-[10px] opacity-80">Enter</span>
                </button>
              )}

              {filtered.map((model) => {
                const isFree =
                  model.endsWith(':free') || model === 'openrouter/free';
                return (
                  <button
                    key={model}
                    type="button"
                    onClick={() => handleCommit(model)}
                    className="flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-left transition-colors hover:bg-[var(--bg-card)]"
                  >
                    <span className="truncate font-mono text-xs text-[var(--text-primary)]">
                      {model}
                    </span>
                    {isFree && (
                      <span className="shrink-0 rounded px-1.5 py-0.5 text-[10px] font-medium bg-emerald-500/12 text-emerald-500">
                        Free
                      </span>
                    )}
                  </button>
                );
              })}
            </div>

            {totalMatches > MAX_RENDERED_RESULTS && (
              <div className="border-t border-[var(--border-subtle)] bg-[var(--bg-sidebar)] px-3 py-1.5 text-[10px] text-[var(--text-muted)]">
                Showing {MAX_RENDERED_RESULTS} of {totalMatches} models — keep
                typing to narrow results
              </div>
            )}
          </div>
        )}
      </div>

      {/* Selected Model Chips */}
      {selectedModels.length > 0 && (
        <div className="flex flex-wrap gap-1.5 pt-0.5">
          {selectedModels.map((m) => (
            <span
              key={m}
              className="inline-flex items-center gap-1 rounded-md bg-[var(--accent-soft)] px-2 py-1 font-mono text-[11px] text-[var(--accent-text)]"
            >
              <span>{m}</span>
              <button
                type="button"
                onClick={() => onRemove(m)}
                className="opacity-70 hover:opacity-100"
                title={`Remove ${m}`}
              >
                <X className="h-3 w-3" />
              </button>
            </span>
          ))}
        </div>
      )}
    </div>
  );
}
