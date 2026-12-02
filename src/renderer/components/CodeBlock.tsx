import { useMemo, useState } from 'react';
import hljs from 'highlight.js/lib/core';
import python from 'highlight.js/lib/languages/python';
import javascript from 'highlight.js/lib/languages/javascript';
import typescript from 'highlight.js/lib/languages/typescript';
import bash from 'highlight.js/lib/languages/bash';
import json from 'highlight.js/lib/languages/json';
import http from 'highlight.js/lib/languages/http';
import { Check, Copy, Eye, EyeOff, Terminal } from 'lucide-react';
import type { CodeLanguage } from '../../vault-core/types';

hljs.registerLanguage('python', python);
hljs.registerLanguage('javascript', javascript);
hljs.registerLanguage('typescript', typescript);
hljs.registerLanguage('bash', bash);
hljs.registerLanguage('json', json);
hljs.registerLanguage('http', http);

interface CodeBlockProps {
  code: string;
  language: CodeLanguage;
  apiKey: string;
  onCopy: (text: string, label?: string) => Promise<void> | void;
}

const LANGUAGE_LABELS: Record<CodeLanguage, string> = {
  python: 'python',
  javascript: 'javascript',
  typescript: 'typescript',
  bash: 'bash',
  json: 'json',
  http: 'http',
};

export function CodeBlock({ code, language, apiKey, onCopy }: CodeBlockProps) {
  const [injectKey, setInjectKey] = useState(false);
  const [copied, setCopied] = useState(false);

  const displayCode = useMemo(() => {
    if (!injectKey) return code;
    return code
      .replace(/YOUR_[A-Z0-9_]*API_KEY/g, apiKey)
      .replace(/YOUR_API_KEY/g, apiKey);
  }, [code, injectKey, apiKey]);

  const highlightedHtml = useMemo(() => {
    try {
      return hljs.highlight(displayCode, {
        language: hljs.getLanguage(language) ? language : 'bash',
      }).value;
    } catch {
      return displayCode
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;');
    }
  }, [displayCode, language]);

  const hasPlaceholder = /YOUR_[A-Z0-9_]*API_KEY|YOUR_API_KEY/.test(code);

  const handleCopy = async () => {
    await onCopy(displayCode, 'Code snippet copied');
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <div className="overflow-hidden rounded-xl border border-[var(--border-subtle)] bg-[var(--code-bg)]">
      <div className="flex items-center justify-between border-b border-white/8 bg-white/[0.02] px-3.5 py-2">
        <div className="flex items-center gap-2 text-[11px] text-zinc-400">
          <Terminal className="h-3.5 w-3.5 text-zinc-400" />
          <span className="font-mono font-medium text-zinc-300">
            {LANGUAGE_LABELS[language] ?? language}
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          {hasPlaceholder && (
            <button
              type="button"
              onClick={() => setInjectKey((v) => !v)}
              className="inline-flex items-center gap-1.5 rounded-md border border-white/10 bg-white/5 px-2.5 py-1 text-[11px] font-medium text-zinc-300 transition hover:bg-white/10"
              title="Toggle between placeholder and your real API key"
            >
              {injectKey ? (
                <>
                  <EyeOff className="h-3 w-3 text-amber-400" />
                  <span>Hide Key</span>
                </>
              ) : (
                <>
                  <Eye className="h-3 w-3 text-zinc-400" />
                  <span>Insert Key</span>
                </>
              )}
            </button>
          )}
          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex items-center gap-1.5 rounded-md border border-white/10 bg-white/5 px-2.5 py-1 text-[11px] font-medium text-zinc-200 transition hover:bg-white/12"
          >
            {copied ? (
              <>
                <Check className="h-3 w-3 text-emerald-400" />
                <span className="text-emerald-300">Copied</span>
              </>
            ) : (
              <>
                <Copy className="h-3 w-3" />
                <span>Copy</span>
              </>
            )}
          </button>
        </div>
      </div>

      <pre className="m-0 overflow-x-auto p-4 text-[12.5px] leading-relaxed">
        <code
          className={`hljs language-${language}`}
          dangerouslySetInnerHTML={{ __html: highlightedHtml }}
        />
      </pre>
    </div>
  );
}
