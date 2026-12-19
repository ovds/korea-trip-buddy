export const PARTICIPANTS = ['Sai', 'Varsaah', 'Jayden', 'Naomi', 'Sayli', 'Prabha', 'Daniel'] as const;

export type Participant = (typeof PARTICIPANTS)[number];

export const isParticipant = (value: unknown): value is Participant =>
  typeof value === 'string' && (PARTICIPANTS as readonly string[]).includes(value);

// Input currencies (what users can enter expenses in)
export type Currency = 'SGD' | 'USD' | 'KRW';

// Display currencies for viewing amounts
export type DisplayCurrency = 'SGD' | 'USD' | 'KRW';

export const DISPLAY_CURRENCIES: DisplayCurrency[] = ['SGD', 'USD', 'KRW'];

// Fallback exchange rates FROM SGD (1 SGD = X). Replaced at runtime by live
// rates when available (see src/lib/exchangeRates.ts).
export const FALLBACK_SGD_TO_CURRENCY: Record<DisplayCurrency, number> = {
  'SGD': 1,
  'USD': 0.79,
  'KRW': 1149.60,
};

// Live-updatable rate table. Mutated in place by setExchangeRates() so every
// importer sees current values.
export const SGD_TO_CURRENCY: Record<DisplayCurrency, number> = { ...FALLBACK_SGD_TO_CURRENCY };

export const CURRENCY_TO_SGD: Record<DisplayCurrency, number> = {
  'SGD': 1,
  'USD': 1 / FALLBACK_SGD_TO_CURRENCY.USD,
  'KRW': 1 / FALLBACK_SGD_TO_CURRENCY.KRW,
};

export const setExchangeRates = (rates: Partial<Record<DisplayCurrency, number>>): void => {
  (Object.keys(rates) as DisplayCurrency[]).forEach((c) => {
    const r = rates[c];
    if (c !== 'SGD' && typeof r === 'number' && Number.isFinite(r) && r > 0) {
      SGD_TO_CURRENCY[c] = r;
      CURRENCY_TO_SGD[c] = 1 / r;
    }
  });
};

export const CURRENCY_SYMBOLS: Record<DisplayCurrency, string> = {
  'SGD': 'S$',
  'USD': '$',
  'KRW': '₩',
};

export type Category =
  | 'Accommodation'
  | 'Transport'
  | 'Food & Drink'
  | 'Activities'
  | 'Shopping'
  | 'Other'
  | 'Payment';

export const CATEGORIES: Category[] = [
  'Accommodation',
  'Transport',
  'Food & Drink',
  'Activities',
  'Shopping',
  'Other'
];

// Payment is separate - not included in CATEGORIES for expense forms
export const EXPENSE_CATEGORIES = CATEGORIES;

export type SplitType = 'equal' | 'unequal' | 'percentage' | 'itemized';

// Itemized bill splitting types
export interface ItemizedBillItem {
  id: string;
  name: string;
  price: number;  // In input currency
  assignedTo: Participant[] | null;  // null = shared among all receivers
}

export interface TaxConfig {
  mode: 'inclusive' | 'exclusive';
  rate?: number;        // Percentage (e.g., 10 for 10%)
  fixedAmount?: number; // Alternative to rate
}

export interface ItemizedSplitData {
  items: ItemizedBillItem[];
  taxConfig: TaxConfig;
  subtotal: number;
  taxAmount: number;
  total: number;
}

export interface Split {
  participant: Participant;
  amount?: number;
  percentage?: number;
}

export interface Transaction {
  id: string;
  sender: Participant;
  amountPaid: number;
  currency: Currency;
  amountInSGD: number; // All amounts normalized to SGD for calculations
  receivers: Participant[];
  splits: Split[];
  splitType: SplitType;
  category: Category;
  description: string;
  date: Date;
  isPreTrip: boolean;
  createdAt: Date;
  createdBy: Participant;
  itemizedData?: ItemizedSplitData;  // Only when splitType === 'itemized'
}

export interface NetBalance {
  participant: Participant;
  balance: number; // positive = owed money, negative = owes money (in SGD)
}

export interface Settlement {
  from: Participant;
  to: Participant;
  amount: number; // in SGD
  reason: string;
}

export interface AuditLogEntry {
  id: string;
  action: 'create' | 'edit' | 'delete';
  transactionId: string;
  performedBy: Participant;
  timestamp: Date;
  details: string;
}

// Convert any input currency to SGD (base currency for all calculations)
export const convertToSGD = (amount: number, currency: Currency): number => {
  const rate = CURRENCY_TO_SGD[currency] ?? 1;
  return Number((amount * rate).toFixed(2));
};

export const convertSGDToDisplay = (amountInSGD: number, displayCurrency: DisplayCurrency): number => {
  return Number((amountInSGD * SGD_TO_CURRENCY[displayCurrency]).toFixed(2));
};

export const formatCurrency = (amount: number, currency: Currency = 'SGD'): string => {
  const symbols: Record<Currency, string> = { 'SGD': 'S$', 'USD': '$', 'KRW': '₩' };
  if (currency === 'KRW') {
    return `${symbols[currency]}${Math.round(Math.abs(amount)).toLocaleString()}`;
  }
  return `${symbols[currency]}${Math.abs(amount).toFixed(2)}`;
};

export const formatDisplayCurrency = (amountInSGD: number, displayCurrency: DisplayCurrency): string => {
  const converted = convertSGDToDisplay(amountInSGD, displayCurrency);
  const symbol = CURRENCY_SYMBOLS[displayCurrency];
  if (displayCurrency === 'KRW') {
    return `${symbol}${Math.round(Math.abs(converted)).toLocaleString()}`;
  }
  return `${symbol}${Math.abs(converted).toFixed(2)}`;
};

// Hex colors for participant badges, avatars and charts
export const PARTICIPANT_COLORS: Record<Participant, string> = {
  'Sai': '#8b5cf6',
  'Varsaah': '#3b82f6',
  'Jayden': '#10b981',
  'Naomi': '#f59e0b',
  'Sayli': '#ec4899',
  'Prabha': '#ef4444',
  'Daniel': '#14b8a6',
};

export const getParticipantColor = (participant: Participant): string => {
  return PARTICIPANT_COLORS[participant] || '#6b7280';
};

// Get hex color for use in inline styles
export const getParticipantHexColor = (participant: Participant): string => {
  return PARTICIPANT_COLORS[participant] || '#6b7280';
};

// Local calendar date as YYYY-MM-DD (toISOString() would give the UTC date,
// which is "yesterday" in Korea/Singapore before 8-9am).
export const toLocalDateString = (date: Date = new Date()): string => {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
};

// A transaction participant's share of the payment, in SGD. Derived from the
// stored amountInSGD so shares always add up to the total, whatever the
// exchange rate is today.
export const shareInSGD = (
  splitAmount: number,
  amountPaid: number,
  amountInSGD: number
): number => (amountPaid > 0 ? (splitAmount / amountPaid) * amountInSGD : 0);

export const getParticipantInitials = (participant: Participant): string => {
  return participant.charAt(0).toUpperCase();
};
