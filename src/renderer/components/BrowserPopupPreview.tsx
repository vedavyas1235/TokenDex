import { useEffect, useMemo, useRef, useState } from 'react';
import { Check, Copy, Eye, EyeOff, KeyRound, Search, X } from 'lucide-react';
import type { ApiKeyEntry, VaultSettings } from '../../vault-core/types';
import { maskApiKeyLastTwo } from '../utils/format';
import { MarqueeText } from './MarqueeText';
import { ProviderBadge } from './ProviderIcon';

interface BrowserPopupPreviewProps {
  entries: ApiKeyEntry[];
  settings: VaultSettings;
  onCopy: (text: string, label?: string) => Promise<void> | void;
}

/**
 * Interactive preview of the Floating Bubble & Compact Quick-Copy Popup when
 * inspecting http://localhost:5173 inside a regular web browser.
 * Not rendered inside Electron (Electron uses native OS windows instead).
 */
export function BrowserPopupPreview({
  entries,
  settings,
  onCopy,
}: BrowserPopupPreviewProps) {
  const [popupOpen, setPopupOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [revealedIds, setRevealedIds] = useState<Record<string, boolean>>({});
  const [side, setSide] = useState<'left' | 'right'>('right');
  const [topPx, setTopPx] = useState(260);
  const [dragPos, setDragPos] = useState<{ x: number; y: number } | null>(null);

  const bubbleRef = useRef<HTMLDivElement>(null);
  const popupRef = useRef<HTMLDivElement>(null);

  const dragRef = useRef<{
    active: boolean;
    moved: boolean;
    startX: number;
    startY: number;
    originX: number;
    originY: number;
  }>({
    active: false,
    moved: false,
    startX: 0,
    startY: 0,
    originX: 0,
    originY: 0,
  });

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        settings.runInBackground &&
        settings.globalShortcutEnabled &&
        (e.ctrlKey || e.metaKey) &&
        e.shiftKey &&
        e.key.toLowerCase() === 'k'
      ) {
        e.preventDefault();
        setPopupOpen((v) => {
          if (v) setRevealedIds({});
          return !v;
        });
      } else if (e.key === 'Escape' && popupOpen) {
        setRevealedIds({});
        setPopupOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [settings.runInBackground, settings.globalShortcutEnabled, popupOpen]);

  useEffect(() => {
    if (!popupOpen) return;
    const handleOutside = (e: PointerEvent) => {
      const target = e.target as Node | null;
      if (!target) return;
      if (popupRef.current?.contains(target)) return;
      if (bubbleRef.current?.contains(target)) return;
      setRevealedIds({});
      setPopupOpen(false);
    };
    document.addEventListener('pointerdown', handleOutside, true);
    return () => document.removeEventListener('pointerdown', handleOutside, true);
  }, [popupOpen]);

  useEffect(() => {
    if (!settings.runInBackground || !settings.floatingBubbleEnabled) {
      if (!settings.globalShortcutEnabled) {
        setRevealedIds({});
        setPopupOpen(false);
      }
    }
  }, [
    settings.runInBackground,
    settings.floatingBubbleEnabled,
    settings.globalShortcutEnabled,
  ]);

  const filtered = useMemo(() => {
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

  const showBubble =
    settings.runInBackground && settings.floatingBubbleEnabled;

  if (!showBubble && !popupOpen) {
    return null;
  }

  const bubbleLeft = dragPos
    ? dragPos.x
    : side === 'right'
      ? window.innerWidth - 52
      : 14;
  const bubbleTop = dragPos ? dragPos.y : topPx;

  const popupLeft =
    side === 'right'
      ? Math.max(14, window.innerWidth - 52 - 316)
      : 60;
  const popupTop = Math.max(
    14,
    Math.min(window.innerHeight - 368, bubbleTop - 150)
  );

  return (
    <>
      {showBubble && (
        <div
          ref={bubbleRef}
          style={{ left: `${bubbleLeft}px`, top: `${bubbleTop}px` }}
          onPointerDown={(e) => {
            if (e.button !== 0) return;
            e.currentTarget.setPointerCapture(e.pointerId);
            dragRef.current = {
              active: true,
              moved: false,
              startX: e.clientX,
              startY: e.clientY,
              originX: bubbleLeft,
              originY: bubbleTop,
            };
          }}
          onPointerMove={(e) => {
            const st = dragRef.current;
            if (!st.active) return;
            const dx = e.clientX - st.startX;
            const dy = e.clientY - st.startY;
            if (!st.moved && Math.hypot(dx, dy) >= 5) {
              st.moved = true;
            }
            if (st.moved) {
              setDragPos({
                x: Math.max(8, Math.min(window.innerWidth - 46, st.originX + dx)),
                y: Math.max(8, Math.min(window.innerHeight - 46, st.originY + dy)),
              });
            }
          }}
          onPointerUp={(e) => {
            const st = dragRef.current;
            if (!st.active) return;
            if (e.currentTarget.hasPointerCapture(e.pointerId)) {
              e.currentTarget.releasePointerCapture(e.pointerId);
            }
            const wasDragged = st.moved;
            st.active = false;
            st.moved = false;

            if (wasDragged && dragPos) {
              setSide(dragPos.x < window.innerWidth / 2 ? 'left' : 'right');
              setTopPx(
                Math.max(14, Math.min(window.innerHeight - 52, dragPos.y))
              );
              setDragPos(null);
            } else {
              setDragPos(null);
              setPopupOpen((v) => {
                if (v) setRevealedIds({});
                return !v;
              });
            }
          }}
          title="Browser Preview: Floating Quick-Copy Bubble (drag to snap edges, click to open popup)"
          className="fixed z-50 flex h-9 w-9 cursor-pointer items-center justify-center rounded-full border border-[#60a5fa]/40 bg-[#191a1f] text-[#60a5fa] opacity-75 shadow-lg transition-all duration-150 hover:scale-105 hover:border-[#2f81f7] hover:bg-[#2f81f7] hover:text-white hover:opacity-100 select-none"
        >
          <KeyRound className="h-4 w-4" />
        </div>
      )}

      {popupOpen && (
        <div
          ref={popupRef}
          style={{ left: `${popupLeft}px`, top: `${popupTop}px` }}
          className="animate-modal-pop fixed z-50 flex h-88 w-76 flex-col overflow-hidden rounded-xl border border-[var(--border-strong)] bg-[var(--bg-panel)] text-[var(--text-primary)] shadow-2xl select-none"
        >
          <div className="flex items-center justify-between border-b border-[var(--border-subtle)] bg-[var(--bg-sidebar)] px-3 py-2">
            <div className="flex items-center gap-1.5">
              <div className="flex h-5 w-5 items-center justify-center rounded-md bg-[var(--accent)] text-white">
                <KeyRound className="h-3 w-3" />
              </div>
              <span className="text-[11.5px] font-semibold tracking-tight">
                Token Dex
              </span>
            </div>
            <button
              type="button"
              onClick={() => {
                setRevealedIds({});
                setPopupOpen(false);
              }}
              className="rounded p-1 text-[var(--text-muted)] transition hover:bg-[var(--bg-card)] hover:text-[var(--text-primary)]"
            >
              <X className="h-3 w-3" />
            </button>
          </div>

          <div className="border-b border-[var(--border-subtle)] px-2.5 py-1.5">
            <div className="relative">
              <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3 w-3 -translate-y-1/2 text-[var(--text-muted)]" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                autoFocus
                placeholder="Search keys..."
                className="w-full rounded-md border border-[var(--border-subtle)] bg-[var(--bg-card)] py-1 pr-2.5 pl-7 text-[11.5px] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent)] focus:outline-none"
              />
            </div>
          </div>

          <div className="flex-1 space-y-1 overflow-y-auto p-1.5">
            {filtered.length === 0 ? (
              <div className="flex h-full flex-col items-center justify-center px-4 text-center">
                <p className="text-[11.5px] font-medium text-[var(--text-secondary)]">
                  {entries.length === 0
                    ? 'No API keys saved yet'
                    : 'No matching keys'}
                </p>
              </div>
            ) : (
              filtered.map((entry) => {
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
                          onClick={() =>
                            setRevealedIds((prev) => ({
                              ...prev,
                              [entry.id]: !prev[entry.id],
                            }))
                          }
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
                          onClick={async () => {
                            await onCopy(
                              entry.apiKey,
                              `Copied key for "${entry.title}"`
                            );
                            setCopiedId(entry.id);
                            setTimeout(() => {
                              setCopiedId(null);
                              setRevealedIds({});
                              setPopupOpen(false);
                            }, 450);
                          }}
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
        </div>
      )}
    </>
  );
}
