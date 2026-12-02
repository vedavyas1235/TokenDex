import { findProviderPreset } from '../../vault-core/providers';

export function maskApiKey(key: string): string {
  const trimmed = key.trim();
  if (trimmed.length <= 8) {
    return '•'.repeat(Math.max(12, trimmed.length));
  }
  const prefix = trimmed.slice(0, 4);
  const suffix = trimmed.slice(-4);
  return `${prefix}${'•'.repeat(16)}${suffix}`;
}

export function maskApiKeyLastTwo(key: string): string {
  const trimmed = key.trim();
  if (trimmed.length <= 2) {
    return '•'.repeat(8);
  }
  return `${'•'.repeat(10)}${trimmed.slice(-2)}`;
}

export interface ExpirationInfo {
  label: string;
  tone: 'neutral' | 'active' | 'warning' | 'expired';
  daysRemaining: number | null;
}

export function getExpirationInfo(expirationDate: string | null): ExpirationInfo {
  if (!expirationDate) {
    return {
      label: 'No expiration',
      tone: 'neutral',
      daysRemaining: null,
    };
  }

  const today = new Date();
  const todayUtc = Date.UTC(today.getFullYear(), today.getMonth(), today.getDate());
  const parts = expirationDate.split('-').map(Number);
  if (parts.length !== 3 || parts.some((n) => Number.isNaN(n))) {
    return { label: expirationDate, tone: 'neutral', daysRemaining: null };
  }
  const targetUtc = Date.UTC(parts[0], parts[1] - 1, parts[2]);
  const diffDays = Math.round((targetUtc - todayUtc) / 86_400_000);

  if (diffDays < 0) {
    return {
      label: `Expired (${Math.abs(diffDays)}d ago)`,
      tone: 'expired',
      daysRemaining: diffDays,
    };
  }
  if (diffDays === 0) {
    return {
      label: 'Expires today',
      tone: 'warning',
      daysRemaining: 0,
    };
  }
  if (diffDays <= 14) {
    return {
      label: `Expires in ${diffDays}d`,
      tone: 'warning',
      daysRemaining: diffDays,
    };
  }
  return {
    label: expirationDate,
    tone: 'active',
    daysRemaining: diffDays,
  };
}

export function getProviderAccent(provider: string): string {
  const preset = findProviderPreset(provider);
  if (preset) return preset.accentColor;

  // Deterministic pleasant accent for custom providers
  const palette = [
    '#6366f1',
    '#10b981',
    '#f59e0b',
    '#ec4899',
    '#06b6d4',
    '#8b5cf6',
  ];
  let hash = 0;
  for (let i = 0; i < provider.length; i++) {
    hash = (hash * 31 + provider.charCodeAt(i)) >>> 0;
  }
  return palette[hash % palette.length];
}

export function formatShortDateTime(iso: string): string {
  try {
    const d = new Date(iso);
    return d.toLocaleString(undefined, {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return iso;
  }
}
