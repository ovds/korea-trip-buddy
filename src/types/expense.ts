export type Participant = 'Sai' | 'Kyusik' | 'Ric';

export const PARTICIPANTS: Participant[] = ['Sai', 'Kyusik', 'Ric'];

// Input currencies (what users can enter expenses in)
export type Currency = 'SGD' | 'USD' | 'KRW';

// Display currencies for viewing amounts
export type DisplayCurrency = 'SGD' | 'USD' | 'KRW';

export const DISPLAY_CURRENCIES: DisplayCurrency[] = ['SGD', 'USD', 'KRW'];

// Exchange rates TO SGD (base currency)
// 1 SGD = 0.79 USD → 1 USD = 1/0.79 SGD ≈ 1.2658 SGD
// 1 SGD = 1149.60 KRW → 1 KRW = 1/1149.60 SGD ≈ 0.00087 SGD
export const CURRENCY_TO_SGD: Record<DisplayCurrency, number> = {
  'SGD': 1,
  'USD': 1 / 0.79,      // ~1.2658
  'KRW': 1 / 1149.60,   // ~0.00087
};

// Exchange rates FROM SGD
export const SGD_TO_CURRENCY: Record<DisplayCurrency, number> = {
  'SGD': 1,
  'USD': 0.79,
  'KRW': 1149.60,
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

// Exchange rate: 1 USD = 1.2658 SGD (i.e. 1 SGD = 0.79 USD)
export const USD_TO_SGD_RATE = 1 / 0.79;
// Exchange rate: 1 KRW = 0.00087 SGD (i.e. 1 SGD = 1149.60 KRW)
export const KRW_TO_SGD_RATE = 1 / 1149.60;

// Convert any input currency to SGD (base currency for all calculations)
export const convertToSGD = (amount: number, currency: Currency): number => {
  if (currency === 'SGD') return amount;
  if (currency === 'USD') return Number((amount * USD_TO_SGD_RATE).toFixed(2));
  if (currency === 'KRW') return Number((amount * KRW_TO_SGD_RATE).toFixed(2));
  return amount; // Fallback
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

// Hex colors for participant badges and avatars
export const PARTICIPANT_COLORS: Record<Participant, string> = {
  'Sai': '#8b5cf6',
  'Kyusik': '#3b82f6',
  'Ric': '#10b981',
};

export const getParticipantColor = (participant: Participant): string => {
  const colors: Record<Participant, string> = {
    'Sai': 'hsl(var(--chart-1))',
    'Kyusik': 'hsl(var(--chart-2))',
    'Ric': 'hsl(var(--chart-3))',
  };
  return colors[participant];
};

// Get hex color for use in inline styles
export const getParticipantHexColor = (participant: Participant): string => {
  return PARTICIPANT_COLORS[participant] || '#6b7280';
};

export const getParticipantInitials = (participant: Participant): string => {
  return participant.charAt(0).toUpperCase();
};
