import { useEffect, useState } from 'react';
import {
  Check,
  Copy,
  Edit3,
  Eye,
  EyeOff,
  KeyRound,
  Plus,
  Trash2,
} from 'lucide-react';
import type { ApiKeyEntry } from '../../vault-core/types';
import {
  formatShortDateTime,
  getExpirationInfo,
  maskApiKey,
} from '../utils/format';
import { CodeBlock } from './CodeBlock';
import { ProviderBadge } from './ProviderIcon';

interface KeyDetailProps {
  entry: ApiKeyEntry | null;
  onEdit: (entry: ApiKeyEntry) => void;
  onDelete: (entry: ApiKeyEntry) => void;
  onCopy: (text: string, label?: string) => Promise<void> | void;
  onNewKey: () => void;
}

export function KeyDetail({
  entry,
  onEdit,
  onDelete,
  onCopy,
  onNewKey,
}: KeyDetailProps) {
  const [revealed, setRevealed] = useState(false);
  const [copiedField, setCopiedField] = useState<string | null>(null);

  useEffect(() => {
    setRevealed(false);
    setCopiedField(null);
  }, [entry?.id]);

  if (!entry) {
    return (
      <main className="flex flex-1 flex-col items-center justify-center bg-[var(--bg-app)] p-10 text-center">
        <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-[var(--bg-card)] text-[var(--accent-text)]">
          <KeyRound className="h-6 w-6" />
        </div>
        <h2 className="text-base font-medium text-[var(--text-primary)]">
          Select an API key
        </h2>
        <p className="mt-1 max-w-xs text-[13px] leading-relaxed text-[var(--text-secondary)]">
          Choose a key from the list to view its credentials, models, notes, and
          connection snippet.
        </p>
        <button
          type="button"
          onClick={onNewKey}
          className="mt-5 inline-flex items-center gap-1.5 rounded-lg bg-[var(--accent)] px-3.5 py-2 text-[13px] font-medium text-white transition hover:bg-[var(--accent-hover)]"
        >
          <Plus className="h-3.5 w-3.5" />
          <span>New API Key</span>
        </button>
      </main>
    );
  }

  const exp = getExpirationInfo(entry.expirationDate);

  const handleCopyField = async (
    field: string,
    value: string,
    toastLabel: string
  ) => {
    await onCopy(value, toastLabel);
    setCopiedField(field);
    setTimeout(() => {
      setCopiedField((prev) => (prev === field ? null : prev));
    }, 1800);
  };

  return (
    <main className="flex-1 overflow-y-auto bg-[var(--bg-app)]">
      <div
        key={entry.id}
        className="animate-detail-in max-w-3xl space-y-6 px-9 py-7"
      >
        {/* Minimal Native Header */}
        <header className="flex flex-wrap items-center justify-between gap-4 border-b border-[var(--border-subtle)] pb-5">
          <div className="flex items-center gap-3.5">
            <ProviderBadge provider={entry.provider} size="lg" />
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-lg font-semibold tracking-tight text-[var(--text-primary)]">
                  {entry.title}
                </h1>
                <span
                  className={`inline-flex items-center rounded-md px-2 py-0.5 text-[11px] font-medium ${
                    entry.keyType === 'free'
                      ? 'bg-emerald-500/12 text-emerald-500'
                      : 'bg-amber-500/12 text-amber-500'
                  }`}
                >
                  {entry.keyType === 'free' ? 'Free' : 'Paid'}
                </span>
              </div>
              <p className="mt-0.5 text-[13px] text-[var(--text-secondary)]">
                {entry.provider}
                {entry.account ? ` · ${entry.account}` : ''}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => onEdit(entry)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-panel)] px-3 py-1.5 text-xs font-medium text-[var(--text-primary)] transition hover:bg-[var(--bg-card)]"
            >
              <Edit3 className="h-3.5 w-3.5 text-[var(--text-secondary)]" />
              <span>Edit</span>
            </button>
            <button
              type="button"
              onClick={() => onDelete(entry)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-panel)] px-3 py-1.5 text-xs font-medium text-rose-500 transition hover:bg-rose-500/10"
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span>Delete</span>
            </button>
          </div>
        </header>

        {/* Minimal Key-Value Sheet (Apple Passwords / 1Password style) */}
        <section className="overflow-hidden rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-panel)]">
          {/* API Key Row */}
          <div className="flex flex-wrap items-center justify-between gap-4 px-5 py-3.5">
            <div className="min-w-0 flex-1">
              <div className="text-[11px] text-[var(--text-muted)]">
                API Key
              </div>
              <code className="mt-1 block overflow-x-auto font-mono text-[13px] text-[var(--text-primary)] select-all">
                {revealed ? entry.apiKey : maskApiKey(entry.apiKey)}
              </code>
            </div>

            <div className="flex shrink-0 items-center gap-1.5">
              <button
                type="button"
                onClick={() => setRevealed((v) => !v)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-card)] px-2.5 py-1.5 text-xs font-medium text-[var(--text-secondary)] transition hover:text-[var(--text-primary)]"
              >
                {revealed ? (
                  <>
                    <EyeOff className="h-3.5 w-3.5" />
                    <span>Hide</span>
                  </>
                ) : (
                  <>
                    <Eye className="h-3.5 w-3.5" />
                    <span>Reveal</span>
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={() =>
                  handleCopyField('apiKey', entry.apiKey, 'API key copied')
                }
                className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--accent)] px-3 py-1.5 text-xs font-medium text-white transition hover:bg-[var(--accent-hover)]"
              >
                {copiedField === 'apiKey' ? (
                  <>
                    <Check className="h-3.5 w-3.5" />
                    <span>Copied</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" />
                    <span>Copy</span>
                  </>
                )}
              </button>
            </div>
          </div>

          <div className="h-px bg-[var(--border-subtle)]" />

          {/* Base URL Row */}
          <div className="flex flex-wrap items-center justify-between gap-4 px-5 py-3.5">
            <div className="min-w-0 flex-1">
              <div className="text-[11px] text-[var(--text-muted)]">
                Base URL
              </div>
              <code className="mt-0.5 block truncate font-mono text-xs text-[var(--text-secondary)]">
                {entry.baseUrl || 'Not specified'}
              </code>
            </div>

            {entry.baseUrl && (
              <button
                type="button"
                onClick={() =>
                  handleCopyField('baseUrl', entry.baseUrl, 'Base URL copied')
                }
                className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-card)] px-2.5 py-1.5 text-xs font-medium text-[var(--text-secondary)] transition hover:text-[var(--text-primary)]"
              >
                {copiedField === 'baseUrl' ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-emerald-500" />
                    <span className="text-emerald-500">Copied</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" />
                    <span>Copy</span>
                  </>
                )}
              </button>
            )}
          </div>

          <div className="h-px bg-[var(--border-subtle)]" />

          {/* Metadata Strip */}
          <div className="grid grid-cols-2 divide-x divide-[var(--border-subtle)] sm:grid-cols-4">
            <div className="px-5 py-3">
              <div className="text-[11px] text-[var(--text-muted)]">Account</div>
              <p className="mt-0.5 truncate text-[13px] font-medium text-[var(--text-primary)]">
                {entry.account || 'Default'}
              </p>
            </div>

            <div className="px-5 py-3">
              <div className="text-[11px] text-[var(--text-muted)]">Budget</div>
              <p className="mt-0.5 text-[13px] font-medium text-[var(--text-primary)]">
                {entry.budget || (entry.keyType === 'free' ? '$0.00' : 'Not set')}
              </p>
            </div>

            <div className="px-5 py-3">
              <div className="text-[11px] text-[var(--text-muted)]">
                Expiration
              </div>
              <p
                className={`mt-0.5 text-[13px] font-medium ${
                  exp.tone === 'expired'
                    ? 'text-rose-500'
                    : exp.tone === 'warning'
                      ? 'text-amber-500'
                      : 'text-[var(--text-primary)]'
                }`}
              >
                {exp.label}
              </p>
            </div>

            <div className="px-5 py-3">
              <div className="text-[11px] text-[var(--text-muted)]">Updated</div>
              <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
                {formatShortDateTime(entry.updatedAt)}
              </p>
            </div>
          </div>
        </section>

        {/* Allowed / Required Models */}
        <section className="space-y-2">
          <div className="text-xs font-medium text-[var(--text-secondary)]">
            Allowed / Required Models
          </div>

          {entry.models.length === 0 ? (
            <p className="text-xs text-[var(--text-muted)]">None listed</p>
          ) : (
            <div className="flex flex-wrap gap-1.5">
              {entry.models.map((model) => {
                const isModelCopied = copiedField === `model:${model}`;
                return (
                  <button
                    key={model}
                    type="button"
                    onClick={() =>
                      handleCopyField(
                        `model:${model}`,
                        model,
                        `Copied model "${model}"`
                      )
                    }
                    title="Click to copy model ID"
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-panel)] px-2.5 py-1 font-mono text-xs text-[var(--text-primary)] transition hover:border-[var(--accent)]/50 hover:bg-[var(--accent-soft)]"
                  >
                    <span>{model}</span>
                    {isModelCopied ? (
                      <Check className="h-3 w-3 text-emerald-500" />
                    ) : (
                      <Copy className="h-3 w-3 text-[var(--text-muted)]" />
                    )}
                  </button>
                );
              })}
            </div>
          )}
        </section>

        {/* Additional Info */}
        <section className="space-y-2">
          <div className="text-xs font-medium text-[var(--text-secondary)]">
            Additional Info
          </div>
          {entry.additionalInfo.trim() ? (
            <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] px-4 py-3 text-[13px] leading-relaxed whitespace-pre-wrap text-[var(--text-secondary)]">
              {entry.additionalInfo}
            </div>
          ) : (
            <p className="text-xs text-[var(--text-muted)]">No notes</p>
          )}
        </section>

        {/* Code Block (Strictly Placed Below Additional Info) */}
        <section className="space-y-2 pb-4">
          <div className="text-xs font-medium text-[var(--text-secondary)]">
            Connection Code
          </div>

          {entry.codeSnippet.trim() ? (
            <CodeBlock
              code={entry.codeSnippet}
              language={entry.codeLanguage}
              apiKey={entry.apiKey}
              onCopy={onCopy}
            />
          ) : (
            <div className="rounded-xl border border-dashed border-[var(--border-subtle)] px-4 py-3.5 text-xs text-[var(--text-muted)]">
              No code snippet configured. Click <strong>Edit</strong> to add or
              generate one.
            </div>
          )}
        </section>
      </div>
    </main>
  );
}
