import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import {
  AlertTriangle,
  Calendar,
  Eye,
  EyeOff,
  Sparkles,
  Wand2,
  X,
} from 'lucide-react';
import {
  PROVIDER_PRESETS,
  findProviderPreset,
  generateSnippetForEntry,
} from '../../vault-core/providers';
import type {
  ApiKeyEntry,
  ApiKeyEntryInput,
  CodeLanguage,
  KeyType,
} from '../../vault-core/types';
import { AccountPicker } from './AccountPicker';
import { ModelPicker } from './ModelPicker';
import { ProviderBadge } from './ProviderIcon';
import { CUSTOM_PROVIDER_VALUE, ProviderPicker } from './ProviderPicker';

interface KeyFormModalProps {
  open: boolean;
  editingEntry: ApiKeyEntry | null;
  existingEntries: ApiKeyEntry[];
  savedAccounts: Record<string, string[]>;
  onAddSavedAccount: (provider: string, account: string) => Promise<void> | void;
  onClose: () => void;
  onSave: (input: ApiKeyEntryInput, existingId?: string) => Promise<void>;
}

const LANGUAGES: Array<{ value: CodeLanguage; label: string }> = [
  { value: 'python', label: 'Python' },
  { value: 'javascript', label: 'JavaScript' },
  { value: 'typescript', label: 'TypeScript' },
  { value: 'bash', label: 'cURL' },
  { value: 'http', label: 'HTTP' },
  { value: 'json', label: 'JSON' },
];

function getLocalTodayIso(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function KeyFormModal({
  open,
  editingEntry,
  existingEntries,
  savedAccounts,
  onAddSavedAccount,
  onClose,
  onSave,
}: KeyFormModalProps) {
  const [title, setTitle] = useState('');
  const [presetSelection, setPresetSelection] = useState<string>('OpenAI');
  const [customProvider, setCustomProvider] = useState('');
  const [account, setAccount] = useState('Default');
  const [apiKey, setApiKey] = useState('');
  const [showKey, setShowKey] = useState(false);
  const [baseUrl, setBaseUrl] = useState('');
  const [keyType, setKeyType] = useState<KeyType>('free');
  const [budget, setBudget] = useState('$0.00');
  const [expirationDate, setExpirationDate] = useState('');
  const [models, setModels] = useState<string[]>([]);
  const [additionalInfo, setAdditionalInfo] = useState('');
  const [codeLanguage, setCodeLanguage] = useState<CodeLanguage>('python');
  const [codeSnippet, setCodeSnippet] = useState('');
  const [snippetCustomized, setSnippetCustomized] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [expiredPopupOpen, setExpiredPopupOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const dateInputRef = useRef<HTMLInputElement>(null);
  const todayIso = getLocalTodayIso();

  const effectiveProvider =
    presetSelection === CUSTOM_PROVIDER_VALUE
      ? customProvider.trim()
      : presetSelection;

  const activePreset = useMemo(
    () => findProviderPreset(effectiveProvider),
    [effectiveProvider]
  );

  const providerKeyCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const item of existingEntries) {
      counts[item.provider] = (counts[item.provider] ?? 0) + 1;
    }
    return counts;
  }, [existingEntries]);

  const sameProviderKeys = useMemo(() => {
    if (!effectiveProvider) return [];
    return existingEntries.filter(
      (item) =>
        item.provider.toLowerCase() === effectiveProvider.toLowerCase() &&
        item.id !== editingEntry?.id
    );
  }, [existingEntries, effectiveProvider, editingEntry?.id]);

  useEffect(() => {
    if (!open) return;
    setError(null);
    setExpiredPopupOpen(false);
    setShowKey(false);

    if (editingEntry) {
      setTitle(editingEntry.title);
      const matched = findProviderPreset(editingEntry.provider);
      if (matched) {
        setPresetSelection(matched.name);
        setCustomProvider('');
      } else {
        setPresetSelection(CUSTOM_PROVIDER_VALUE);
        setCustomProvider(editingEntry.provider);
      }
      setAccount(editingEntry.account || 'Default');
      setApiKey(editingEntry.apiKey);
      setBaseUrl(editingEntry.baseUrl);
      setKeyType(editingEntry.keyType);
      setBudget(editingEntry.budget);
      setExpirationDate(editingEntry.expirationDate ?? '');
      setModels(editingEntry.models);
      setAdditionalInfo(editingEntry.additionalInfo);
      setCodeLanguage(editingEntry.codeLanguage);
      setCodeSnippet(editingEntry.codeSnippet);
      setSnippetCustomized(Boolean(editingEntry.codeSnippet.trim()));
    } else {
      const defaultPreset = PROVIDER_PRESETS[0];
      setTitle('');
      setPresetSelection(defaultPreset.name);
      setCustomProvider('');
      setAccount('Default');
      setApiKey('');
      setBaseUrl(defaultPreset.defaultBaseUrl);
      setKeyType('free');
      setBudget('$0.00');
      setExpirationDate('');
      setModels([defaultPreset.suggestedModels[0]]);
      setAdditionalInfo('');
      setCodeLanguage(defaultPreset.defaultLanguage);
      setCodeSnippet(
        generateSnippetForEntry({
          provider: defaultPreset.name,
          baseUrl: defaultPreset.defaultBaseUrl,
          models: [defaultPreset.suggestedModels[0]],
          language: defaultPreset.defaultLanguage,
        })
      );
      setSnippetCustomized(false);
    }
  }, [open, editingEntry]);

  if (!open) return null;

  const handlePresetChange = (nextValue: string) => {
    const prevPreset = findProviderPreset(presetSelection);
    setPresetSelection(nextValue);
    if (!editingEntry) {
      setAccount('Default');
    }

    if (nextValue === CUSTOM_PROVIDER_VALUE) {
      const nextUrl =
        prevPreset && baseUrl.trim() === prevPreset.defaultBaseUrl ? '' : baseUrl;
      setBaseUrl(nextUrl);
      if (!snippetCustomized) {
        setCodeSnippet(
          generateSnippetForEntry({
            provider: customProvider.trim() || 'Custom',
            baseUrl: nextUrl,
            models,
            language: codeLanguage,
          })
        );
      }
      return;
    }

    const nextPreset = findProviderPreset(nextValue);
    if (nextPreset) {
      const wasEmptyOrPreviousDefault =
        !baseUrl.trim() ||
        (prevPreset && baseUrl.trim() === prevPreset.defaultBaseUrl);
      const nextUrl = wasEmptyOrPreviousDefault
        ? nextPreset.defaultBaseUrl
        : baseUrl;
      if (wasEmptyOrPreviousDefault) {
        setBaseUrl(nextUrl);
      }

      let nextModels = models;
      const modelsWereFromPrevPreset =
        models.length === 0 ||
        (prevPreset &&
          models.every((m) => prevPreset.suggestedModels.includes(m)));
      if (!editingEntry && modelsWereFromPrevPreset) {
        const firstSuggested = nextPreset.suggestedModels[0];
        nextModels = firstSuggested ? [firstSuggested] : [];
        setModels(nextModels);
      }

      if (!snippetCustomized) {
        setCodeLanguage(nextPreset.defaultLanguage);
        setCodeSnippet(
          generateSnippetForEntry({
            provider: nextPreset.name,
            baseUrl: nextUrl,
            models: nextModels,
            language: nextPreset.defaultLanguage,
          })
        );
      }
    }
  };

  const handleKeyTypeChange = (nextType: KeyType) => {
    setKeyType(nextType);
    if (nextType === 'free' && (!budget.trim() || budget.trim() === '$')) {
      setBudget('$0.00');
    } else if (nextType === 'paid' && budget.trim() === '$0.00') {
      setBudget('');
    }
  };

  const addModel = (raw: string) => {
    const cleaned = raw.trim();
    if (!cleaned) return;
    if (!models.includes(cleaned)) {
      const nextModels = [...models, cleaned];
      setModels(nextModels);
      if (!snippetCustomized) {
        setCodeSnippet(
          generateSnippetForEntry({
            provider: effectiveProvider || 'Custom',
            baseUrl,
            models: nextModels,
            language: codeLanguage,
          })
        );
      }
    }
  };

  const removeModel = (model: string) => {
    const nextModels = models.filter((m) => m !== model);
    setModels(nextModels);
    if (!snippetCustomized) {
      setCodeSnippet(
        generateSnippetForEntry({
          provider: effectiveProvider || 'Custom',
          baseUrl,
          models: nextModels,
          language: codeLanguage,
        })
      );
    }
  };

  const handleGenerateSnippet = () => {
    const generated = generateSnippetForEntry({
      provider: effectiveProvider || 'Custom',
      baseUrl,
      models,
      language: codeLanguage,
    });
    setCodeSnippet(generated);
    setSnippetCustomized(false);
  };

  const handleLanguageChange = (nextLang: CodeLanguage) => {
    setCodeLanguage(nextLang);
    if (!snippetCustomized || !codeSnippet.trim()) {
      setCodeSnippet(
        generateSnippetForEntry({
          provider: effectiveProvider || 'Custom',
          baseUrl,
          models,
          language: nextLang,
        })
      );
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      setError('Title / Alias is required.');
      return;
    }
    if (!effectiveProvider) {
      setError('Provider is required.');
      return;
    }
    if (!apiKey.trim()) {
      setError('API Key / Credential is required.');
      return;
    }
    const trimmedExp = expirationDate.trim();
    if (trimmedExp && trimmedExp < getLocalTodayIso()) {
      setExpiredPopupOpen(true);
      return;
    }

    setError(null);
    setSaving(true);
    try {
      await onSave(
        {
          title: title.trim(),
          provider: effectiveProvider,
          account: account.trim() || 'Default',
          apiKey: apiKey.trim(),
          baseUrl: baseUrl.trim(),
          keyType,
          budget: budget.trim(),
          expirationDate: expirationDate.trim() || null,
          models,
          additionalInfo,
          codeLanguage,
          codeSnippet,
        },
        editingEntry?.id
      );
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save entry.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <main className="animate-slide-left flex h-full flex-1 flex-col overflow-hidden bg-[var(--bg-app)]">
      {/* Editor Top Bar (aligned to max-w-3xl) */}
      <div className="border-b border-[var(--border-subtle)] bg-[var(--bg-panel)] px-9 py-4">
        <div className="flex max-w-3xl items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <ProviderBadge
              provider={effectiveProvider || 'Custom'}
              size="sm"
            />
            <div>
              <h2 className="text-sm font-semibold text-[var(--text-primary)]">
                {editingEntry ? 'Edit API Key' : 'New API Key'}
              </h2>
              <p className="text-[11px] text-[var(--text-muted)]">
                Encrypted locally in your offline vault
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            title="Close editor"
            className="rounded-lg p-1.5 text-[var(--text-muted)] transition hover:bg-[var(--bg-card)] hover:text-[var(--text-primary)]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Form Body */}
      <form
        onSubmit={handleSubmit}
        className="flex flex-1 flex-col overflow-hidden"
      >
        <div className="flex-1 overflow-y-auto px-9 py-6">
          <div className="max-w-3xl space-y-5">
            {error && (
              <div className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-3.5 py-2 text-xs font-medium text-rose-500">
                {error}
              </div>
            )}

            {/* Provider, Account & Title */}
            <div className="space-y-4">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-[var(--text-secondary)]">
                    Provider
                  </label>
                  <ProviderPicker
                    selection={presetSelection}
                    customProvider={customProvider}
                    providerKeyCounts={providerKeyCounts}
                    onSelect={handlePresetChange}
                    onCustomChange={setCustomProvider}
                  />
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-medium text-[var(--text-secondary)]">
                    Account
                  </label>
                  <AccountPicker
                    provider={effectiveProvider || 'Custom'}
                    value={account}
                    existingEntries={existingEntries}
                    savedAccounts={savedAccounts}
                    onChange={setAccount}
                    onAddSavedAccount={onAddSavedAccount}
                  />
                </div>
              </div>

              {/* Shows existing keys already present for this provider */}
              {!editingEntry && sameProviderKeys.length > 0 && (
                <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-card)]/70 px-3 py-2">
                  <div className="text-[11px] font-medium text-[var(--text-secondary)]">
                    Already saved for {effectiveProvider}:
                  </div>
                  <div className="mt-1 flex flex-wrap gap-1.5">
                    {sameProviderKeys.map((k) => (
                      <span
                        key={k.id}
                        className="inline-flex items-center gap-1 rounded-md bg-[var(--bg-panel)] px-2 py-0.5 text-[11px] text-[var(--text-secondary)] ring-1 ring-[var(--border-subtle)]"
                      >
                        <span>{k.title}</span>
                        <span className="text-[var(--text-muted)]">
                          · {k.account || 'Default'}
                        </span>
                        <span
                          className={
                            k.keyType === 'free'
                              ? 'text-emerald-500'
                              : 'text-amber-500'
                          }
                        >
                          ({k.keyType})
                        </span>
                      </span>
                    ))}
                  </div>
                </div>
              )}

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div className="sm:col-span-2">
                  <label className="mb-1.5 block text-xs font-medium text-[var(--text-secondary)]">
                    Title / Alias
                  </label>
                  <input
                    type="text"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="e.g. OpenRouter Free Hackathon"
                    className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-card)] px-3 py-2 text-[13px] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent)] focus:outline-none"
                    autoFocus
                  />
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-medium text-[var(--text-secondary)]">
                    Key Type
                  </label>
                  <div className="grid grid-cols-2 gap-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-card)] p-0.5">
                    <button
                      type="button"
                      onClick={() => handleKeyTypeChange('free')}
                      className={`flex items-center justify-center gap-1 rounded-md py-1.5 text-xs font-medium transition ${
                        keyType === 'free'
                          ? 'bg-emerald-600 text-white'
                          : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                      }`}
                    >
                      <Sparkles className="h-3 w-3" />
                      <span>Free</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleKeyTypeChange('paid')}
                      className={`rounded-md py-1.5 text-xs font-medium transition ${
                        keyType === 'paid'
                          ? 'bg-amber-600 text-white'
                          : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                      }`}
                    >
                      Paid
                    </button>
                  </div>
                </div>
              </div>
            </div>

            <div className="h-px bg-[var(--border-subtle)]" />

            {/* Credential, Base URL, Budget, Expiration */}
            <div className="space-y-4">
              <div>
                <label className="mb-1.5 block text-xs font-medium text-[var(--text-secondary)]">
                  API Key / Credential
                </label>
                <div className="relative">
                  <input
                    type={showKey ? 'text' : 'password'}
                    value={apiKey}
                    onChange={(e) => setApiKey(e.target.value)}
                    placeholder="Paste your API key"
                    className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-card)] py-2 pr-10 pl-3 font-mono text-[13px] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent)] focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowKey((v) => !v)}
                    className="absolute top-1/2 right-2.5 -translate-y-1/2 text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                    title={showKey ? 'Hide key' : 'Reveal key'}
                  >
                    {showKey ? (
                      <EyeOff className="h-4 w-4" />
                    ) : (
                      <Eye className="h-4 w-4" />
                    )}
                  </button>
                </div>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium text-[var(--text-secondary)]">
                  Base URL / Endpoint
                </label>
                <input
                  type="text"
                  value={baseUrl}
                  onChange={(e) => setBaseUrl(e.target.value)}
                  placeholder="https://api.openai.com/v1"
                  className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-card)] px-3 py-2 font-mono text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent)] focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-[var(--text-secondary)]">
                    Budget
                  </label>
                  <input
                    type="text"
                    value={budget}
                    onChange={(e) => setBudget(e.target.value)}
                    placeholder={keyType === 'free' ? '$0.00' : '$25.00 / mo'}
                    className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-card)] px-3 py-2 text-[13px] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent)] focus:outline-none"
                  />
                </div>

                <div>
                  <div className="mb-1.5 flex items-center justify-between">
                    <label className="text-xs font-medium text-[var(--text-secondary)]">
                      Expiration Date
                    </label>
                    {expirationDate && (
                      <button
                        type="button"
                        onClick={() => setExpirationDate('')}
                        className="text-[11px] text-[var(--accent-text)] hover:underline"
                      >
                        Clear
                      </button>
                    )}
                  </div>
                  <div
                    role="button"
                    tabIndex={0}
                    onClick={() => {
                      const el = dateInputRef.current;
                      if (!el) return;
                      el.focus();
                      try {
                        el.showPicker?.();
                      } catch {
                        // fallback if showPicker isn't supported
                      }
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        dateInputRef.current?.showPicker?.();
                      }
                    }}
                    className="relative flex w-full cursor-pointer items-center justify-between rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-card)] px-3 py-2 text-[13px] transition hover:border-[var(--border-strong)] focus-within:border-[var(--accent)]"
                  >
                    <span
                      className={
                        expirationDate
                          ? 'text-[var(--text-primary)]'
                          : 'text-[var(--text-muted)]'
                      }
                    >
                      {expirationDate
                        ? new Date(`${expirationDate}T00:00:00`).toLocaleDateString(
                            undefined,
                            {
                              year: 'numeric',
                              month: 'short',
                              day: 'numeric',
                            }
                          )
                        : 'Select expiration date'}
                    </span>
                    <Calendar className="h-4 w-4 shrink-0 text-[var(--text-muted)]" />
                    <input
                      ref={dateInputRef}
                      type="date"
                      min={todayIso}
                      value={expirationDate}
                      onChange={(e) => setExpirationDate(e.target.value)}
                      tabIndex={-1}
                      aria-label="Expiration Date"
                      className="pointer-events-none absolute inset-0 h-full w-full opacity-0"
                    />
                  </div>
                </div>
              </div>
            </div>

            <div className="h-px bg-[var(--border-subtle)]" />

            {/* Models & Additional Info */}
            <div className="space-y-4">
              <div>
                <label className="mb-1.5 block text-xs font-medium text-[var(--text-secondary)]">
                  Allowed / Required Models
                </label>
                <ModelPicker
                  availableModels={activePreset?.suggestedModels ?? []}
                  selectedModels={models}
                  onAdd={addModel}
                  onRemove={removeModel}
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium text-[var(--text-secondary)]">
                  Additional Info
                </label>
                <textarea
                  rows={3}
                  value={additionalInfo}
                  onChange={(e) => setAdditionalInfo(e.target.value)}
                  placeholder="Rate limits, project notes, account email..."
                  className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-card)] px-3 py-2 text-[13px] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent)] focus:outline-none"
                />
              </div>
            </div>

            <div className="h-px bg-[var(--border-subtle)]" />

            {/* Connection Code Snippet */}
            <div>
              <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                <label className="text-xs font-medium text-[var(--text-secondary)]">
                  Connection Code Block
                </label>
                <div className="flex items-center gap-1.5">
                  <select
                    value={codeLanguage}
                    onChange={(e) =>
                      handleLanguageChange(e.target.value as CodeLanguage)
                    }
                    className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-card)] px-2.5 py-1 text-xs font-medium text-[var(--text-primary)] focus:outline-none"
                  >
                    {LANGUAGES.map((l) => (
                      <option
                        key={l.value}
                        value={l.value}
                        className="bg-zinc-900 text-zinc-100"
                      >
                        {l.label}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={handleGenerateSnippet}
                    className="inline-flex items-center gap-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-card)] px-2.5 py-1 text-xs font-medium text-[var(--accent-text)] transition hover:bg-[var(--bg-elevated)]"
                  >
                    <Wand2 className="h-3 w-3" />
                    <span>Auto-fill</span>
                  </button>
                </div>
              </div>

              <textarea
                rows={7}
                value={codeSnippet}
                onChange={(e) => {
                  setCodeSnippet(e.target.value);
                  setSnippetCustomized(true);
                }}
                placeholder="Paste or generate a connection snippet..."
                spellCheck={false}
                className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--code-bg)] p-3 font-mono text-xs leading-relaxed text-[var(--code-text)] placeholder:text-zinc-500 focus:border-[var(--accent)] focus:outline-none"
              />
            </div>
          </div>
        </div>

        {/* Sticky Editor Footer (aligned to max-w-3xl) */}
        <div className="border-t border-[var(--border-subtle)] bg-[var(--bg-panel)] px-9 py-3.5">
          <div className="flex max-w-3xl items-center justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-card)] px-4 py-1.5 text-xs font-medium text-[var(--text-secondary)] transition hover:text-[var(--text-primary)]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-lg bg-[var(--accent)] px-4 py-1.5 text-xs font-medium text-white transition hover:bg-[var(--accent-hover)] disabled:opacity-60"
            >
              {saving
                ? 'Saving...'
                : editingEntry
                  ? 'Save Changes'
                  : 'Save Key'}
            </button>
          </div>
        </div>
      </form>

      {expiredPopupOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-[2px]"
          onClick={() => setExpiredPopupOpen(false)}
        >
          <div
            className="animate-modal-pop w-full max-w-sm rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-5 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start gap-3">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-amber-500/12 text-amber-500">
                <AlertTriangle className="h-4.5 w-4.5" />
              </div>
              <div>
                <h3 className="text-sm font-semibold text-[var(--text-primary)]">
                  Expiration is over
                </h3>
                <p className="mt-1 text-xs leading-relaxed text-[var(--text-secondary)]">
                  Past expiration dates cannot be saved. Please choose today or
                  a future date, or clear the expiration date.
                </p>
              </div>
            </div>
            <div className="mt-4 flex justify-end">
              <button
                type="button"
                onClick={() => setExpiredPopupOpen(false)}
                className="rounded-lg bg-[var(--accent)] px-4 py-1.5 text-xs font-medium text-white transition hover:bg-[var(--accent-hover)]"
              >
                OK
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
