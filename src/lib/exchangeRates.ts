import { setExchangeRates, DisplayCurrency } from '@/types/expense';

// Free, keyless endpoint. Rates are "1 SGD = X <currency>".
const RATES_URL = 'https://open.er-api.com/v6/latest/SGD';
const CACHE_KEY = 'trip-exchange-rates';
const MAX_AGE_MS = 12 * 60 * 60 * 1000;

interface CachedRates {
  fetchedAt: number;
  rates: Partial<Record<DisplayCurrency, number>>;
}

function readCache(): CachedRates | null {
  try {
    const raw = localStorage.getItem(CACHE_KEY);
    return raw ? (JSON.parse(raw) as CachedRates) : null;
  } catch {
    return null;
  }
}

// Applies cached rates immediately, then refreshes from the network if the
// cache is older than 12 hours. Falls back to the built-in rates on failure.
// New expenses are converted at the current rate; existing expenses keep the
// SGD value they were saved with.
export async function loadExchangeRates(): Promise<void> {
  const cached = readCache();
  if (cached) setExchangeRates(cached.rates);
  if (cached && Date.now() - cached.fetchedAt < MAX_AGE_MS) return;
  if (!navigator.onLine) return;

  const res = await fetch(RATES_URL);
  if (!res.ok) throw new Error(`Rate fetch failed: ${res.status}`);
  const json = (await res.json()) as { result?: string; rates?: Record<string, number> };
  if (json.result !== 'success' || !json.rates) throw new Error('Unexpected rate response');

  const rates = { USD: json.rates.USD, KRW: json.rates.KRW };
  setExchangeRates(rates);
  localStorage.setItem(CACHE_KEY, JSON.stringify({ fetchedAt: Date.now(), rates } satisfies CachedRates));
}
