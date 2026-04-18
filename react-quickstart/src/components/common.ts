import type { CSSProperties } from 'react';

export type Status = 'idle' | 'loading' | 'ok' | 'error';

// --- per-slot uploaded URL cache ---
// Persists across page refreshes so a half-finished submit doesn't lose
// already-uploaded photos. Cleared on successful check-in.

const URL_CACHE_PREFIX = 'ownli-quickstart:url:';

export function readCachedUrl(key: string): string | null {
  try {
    return localStorage.getItem(URL_CACHE_PREFIX + key);
  } catch {
    return null;
  }
}

export function writeCachedUrl(key: string, url: string): void {
  try {
    localStorage.setItem(URL_CACHE_PREFIX + key, url);
  } catch {
    /* quota / private mode */
  }
}

export function clearCachedUrl(key: string): void {
  try {
    localStorage.removeItem(URL_CACHE_PREFIX + key);
  } catch {
    /* ignore */
  }
}

export function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = reader.result as string;
      const comma = result.indexOf(',');
      resolve(comma >= 0 ? result.slice(comma + 1) : result);
    };
    reader.onerror = () => reject(reader.error ?? new Error('file read failed'));
    reader.readAsDataURL(file);
  });
}

export const sharedStyles: Record<string, CSSProperties> = {
  card: {
    background: '#fff',
    border: '1px solid #e5e7eb',
    borderRadius: 12,
    padding: 18,
    marginBottom: 16,
  },
  cardTitle: { margin: '0 0 12px 0', fontSize: 15, fontWeight: 600, color: '#111827' },
  note: { color: '#6b7280', fontSize: 13, margin: '10px 0 0', lineHeight: 1.5 },
  hint: { color: '#9ca3af', fontSize: 12, marginTop: 10, lineHeight: 1.5 },
  button: {
    padding: '10px 16px',
    borderRadius: 8,
    background: '#4f46e5',
    color: '#fff',
    border: 'none',
    fontSize: 14,
    fontWeight: 600,
    cursor: 'pointer',
  },
  error: { color: '#b91c1c', fontSize: 13, marginTop: 10 },
  success: { color: '#15803d', fontSize: 13, marginTop: 10 },
  balance: { fontSize: 15, margin: '4px 0 12px' },
  input: {
    padding: '10px 12px',
    borderRadius: 8,
    border: '1px solid #d1d5db',
    fontSize: 14,
    outline: 'none',
    background: '#fff',
    width: '100%',
  },
  label: {
    display: 'block',
    fontSize: 12,
    fontWeight: 600,
    color: '#374151',
    marginBottom: 4,
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
};
