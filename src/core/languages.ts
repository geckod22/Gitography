import { countValue } from './results.ts';
import type { LanguageBytes } from './results.ts';

export interface LanguageShare { name: string; bytes: number; percentage: number }
export function aggregateLanguages(repositories: readonly (readonly LanguageBytes[])[], excluded: readonly string[] = []): LanguageBytes[] {
  const blocked = new Set(excluded.map(name => name.toLowerCase()));
  const totals = new Map<string, { name: string; bytes: number }>();
  for (const languages of repositories) for (const item of languages) {
    if (!item.name.trim() || [...item.name].some(char => char.charCodeAt(0) < 32)) throw new Error('Invalid language name.');
    const bytes = countValue(item.bytes);
    const key = item.name.toLowerCase();
    if (blocked.has(key) || bytes === 0) continue;
    const previous = totals.get(key);
    totals.set(key, { name: previous?.name ?? item.name, bytes: countValue((previous?.bytes ?? 0) + bytes) });
  }
  return [...totals.values()].sort((a, b) => b.bytes - a.bytes || a.name.localeCompare(b.name, 'en'));
}

export function languageShares(languages: readonly LanguageBytes[]): LanguageShare[] {
  const sorted = aggregateLanguages([languages]);
  const total = sorted.reduce((sum, item) => countValue(sum + item.bytes), 0);
  if (!total) return [];
  const display = sorted.length > 6 ? [...sorted.slice(0, 5), { name: 'Other', bytes: sorted.slice(5).reduce((sum, item) => countValue(sum + item.bytes), 0) }] : sorted;
  const units = display.map(item => item.bytes / total * 1000);
  const rounded = units.map(Math.floor);
  const remainder = 1000 - rounded.reduce((sum, value) => sum + value, 0);
  const order = units.map((value, index) => ({ index, fraction: value - Math.floor(value) })).sort((a, b) => b.fraction - a.fraction || a.index - b.index);
  for (const item of order.slice(0, remainder)) rounded[item.index] = (rounded[item.index] ?? 0) + 1;
  return display.map((item, index) => ({ ...item, percentage: (rounded[index] ?? 0) / 10 }));
}
