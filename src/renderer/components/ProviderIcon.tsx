import { Cpu } from 'lucide-react';
import { findProviderPreset } from '../../vault-core/providers';
import { getProviderAccent } from '../utils/format';

interface ProviderIconProps {
  provider: string;
  className?: string;
}

export function ProviderIcon({
  provider,
  className = 'h-4 w-4',
}: ProviderIconProps) {
  const preset = findProviderPreset(provider);
  const id = preset?.id ?? provider.trim().toLowerCase();

  switch (id) {
    case 'openai':
      return (
        <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
          <path d="M22.28 9.82a5.98 5.98 0 0 0-.52-4.91 6.05 6.05 0 0 0-6.51-2.9A6.07 6.07 0 0 0 4.98 4.18a5.98 5.98 0 0 0-4 2.9 6.05 6.05 0 0 0 .74 7.1 5.98 5.98 0 0 0 .51 4.91 6.05 6.05 0 0 0 6.51 2.9 5.98 5.98 0 0 0 4.5 2.01 6.06 6.06 0 0 0 5.77-4.21 5.99 5.99 0 0 0 4-2.9 6.06 6.06 0 0 0-.73-7.07Zm-9.04 12.6a4.48 4.48 0 0 1-2.88-1.04l.14-.08 4.78-2.76a.78.78 0 0 0 .39-.68v-6.74l2.02 1.17a.07.07 0 0 1 .04.05v5.58a4.5 4.5 0 0 1-4.49 4.5Zm-9.66-4.13a4.47 4.47 0 0 1-.54-3.01l.14.09 4.78 2.76a.77.77 0 0 0 .78 0l5.84-3.37v2.33a.08.08 0 0 1-.03.06L9.74 19.95a4.5 4.5 0 0 1-6.16-1.66ZM2.34 7.9a4.48 4.48 0 0 1 2.36-1.97V11.6a.77.77 0 0 0 .39.68l5.81 3.35-2.02 1.17a.08.08 0 0 1-.07 0L4.02 14.04A4.5 4.5 0 0 1 2.34 7.9Zm16.6 3.86-5.83-3.37 2.02-1.16a.08.08 0 0 1 .07 0l4.83 2.79a4.5 4.5 0 0 1-.69 8.11V12.44a.77.77 0 0 0-.4-.68Zm2.01-3.02-.14-.09-4.77-2.78a.78.78 0 0 0-.78 0L9.41 9.23V6.9a.07.07 0 0 1 .03-.06l4.83-2.79a4.5 4.5 0 0 1 6.68 4.66ZM8.31 12.86l-2.02-1.17a.08.08 0 0 1-.04-.05V6.07a4.5 4.5 0 0 1 7.38-3.45l-.14.08-4.78 2.76a.78.78 0 0 0-.39.68l-.01 6.72Zm1.1-2.37 2.6-1.5 2.6 1.5v3l-2.6 1.5-2.6-1.5v-3Z" />
        </svg>
      );

    case 'gemini':
      return (
        <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
          <path d="M12 2c.42 5.14 4.86 9.58 10 10-5.14.42-9.58 4.86-10 10-.42-5.14-4.86-9.58-10-10 5.14-.42 9.58-4.86 10-10Z" />
        </svg>
      );

    case 'anthropic':
      return (
        <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
          <path d="M13.83 4h2.98L22 20h-2.93l-1.16-3.45h-4.78L12 20H9.07L13.83 4Zm.2 9.95h3.04L15.55 8.8l-1.52 5.15ZM7.32 4h2.98l4.76 16h-2.93L7.32 4Zm-2.1 6.4L2 20h2.88l1.77-5.6L5.22 10.4Z" />
        </svg>
      );

    case 'openrouter':
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
          <circle cx="4.5" cy="12" r="1.75" fill="currentColor" stroke="none" />
          <path d="M6.2 12h2.3c1.6 0 2.7-.8 3.7-2.5l1.3-2.2c.8-1.3 1.7-1.8 3.2-1.8H19.5" />
          <path d="M8.5 12c1.6 0 2.7.8 3.7 2.5l1.3 2.2c.8 1.3 1.7 1.8 3.2 1.8H19.5" />
          <path d="M17.2 3.2L19.8 5.5l-2.6 2.3" />
          <path d="M17.2 16.2l2.6 2.3-2.6 2.3" />
        </svg>
      );

    case 'groq':
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
          <circle cx="11.5" cy="11.5" r="7" />
          <path d="M16.5 16.5L21 21" />
          <path d="M11.5 8.5v3l2 1.5" />
        </svg>
      );

    case 'deepseek':
      return (
        <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
          <path d="M3.5 13.5c0-4.4 3.8-8 8.7-8 4.4 0 7.8 2.8 8.3 6.8.2 1.8-.6 3.5-2.1 4.6-1.7 1.2-4.1 1.6-6.7 1.6-3.7 0-6.5-1.2-7.6-3.2a4.6 4.6 0 0 1-.6-1.8Zm6.1-2.3a1.25 1.25 0 1 0 0 2.5 1.25 1.25 0 0 0 0-2.5Zm4.8.4c1.2 0 2.3.5 3.1 1.3.4-.9.3-2-.3-2.9-.8-1.1-2.2-1.7-3.8-1.7-1.9 0-3.5.9-4.1 2.2 1.3-.3 2.7-.2 3.8.5.4.3.9.6 1.3.6Z" />
        </svg>
      );

    case 'mistral':
      return (
        <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
          <rect x="3" y="4" width="3.5" height="3.5" rx="0.5" />
          <rect x="17.5" y="4" width="3.5" height="3.5" rx="0.5" />
          <rect x="3" y="8.2" width="7" height="3.5" rx="0.5" />
          <rect x="14" y="8.2" width="7" height="3.5" rx="0.5" />
          <rect x="3" y="12.4" width="18" height="3.5" rx="0.5" />
          <rect x="3" y="16.6" width="3.5" height="3.5" rx="0.5" />
          <rect x="10.25" y="16.6" width="3.5" height="3.5" rx="0.5" />
          <rect x="17.5" y="16.6" width="3.5" height="3.5" rx="0.5" />
        </svg>
      );

    case 'together':
      return (
        <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
          <circle cx="8.5" cy="8.5" r="4" opacity="0.85" />
          <circle cx="15.5" cy="8.5" r="4" opacity="0.6" />
          <circle cx="8.5" cy="15.5" r="4" opacity="0.6" />
          <circle cx="15.5" cy="15.5" r="4" opacity="0.95" />
        </svg>
      );

    case 'huggingface':
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
          <circle cx="12" cy="12" r="8.5" />
          <circle cx="9" cy="10" r="1" fill="currentColor" />
          <circle cx="15" cy="10" r="1" fill="currentColor" />
          <path d="M8.5 14c1 1.6 2.2 2.2 3.5 2.2s2.5-.6 3.5-2.2" />
        </svg>
      );

    case 'xai':
      return (
        <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
          <path d="M4.2 3.5h3.5l4.4 6.2 4.7-6.2h3.1l-6.2 8.2 6.6 8.8h-3.5l-4.8-6.6-5.1 6.6H3.8l6.6-8.6L4.2 3.5Z" />
        </svg>
      );

    case 'ollama':
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
          <path d="M7 18.5v-5.8c0-2.6 2.1-4.7 5-4.7s5 2.1 5 4.7v5.8" />
          <path d="M8.5 8.5L7.5 4.5l3 2" />
          <path d="M15.5 8.5l1-4-3 2" />
          <circle cx="10" cy="12.5" r="0.9" fill="currentColor" />
          <circle cx="14" cy="12.5" r="0.9" fill="currentColor" />
          <path d="M11 15.2h2" />
        </svg>
      );

    default:
      return <Cpu className={className} />;
  }
}

interface ProviderBadgeProps {
  provider: string;
  size?: 'xs' | 'sm' | 'md' | 'lg';
}

export function ProviderBadge({ provider, size = 'md' }: ProviderBadgeProps) {
  const accent = getProviderAccent(provider);
  const boxSizes = {
    xs: 'h-5.5 w-5.5 rounded-md',
    sm: 'h-8 w-8 rounded-lg',
    md: 'h-9 w-9 rounded-lg',
    lg: 'h-11 w-11 rounded-xl',
  }[size];
  const iconSizes = {
    xs: 'h-3 w-3',
    sm: 'h-4 w-4',
    md: 'h-4.5 w-4.5',
    lg: 'h-5.5 w-5.5',
  }[size];

  return (
    <div
      className={`flex shrink-0 items-center justify-center border ${boxSizes}`}
      style={{
        backgroundColor: `${accent}14`,
        borderColor: `${accent}2b`,
        color: accent,
      }}
    >
      <ProviderIcon provider={provider} className={iconSizes} />
    </div>
  );
}
