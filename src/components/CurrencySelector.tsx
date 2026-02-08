import { Coins } from 'lucide-react';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { DisplayCurrency, DISPLAY_CURRENCIES, CURRENCY_SYMBOLS } from '@/types/expense';

interface CurrencySelectorProps {
  displayCurrency: DisplayCurrency;
  setDisplayCurrency: (currency: DisplayCurrency) => void;
}

export const CurrencySelector = ({ displayCurrency, setDisplayCurrency }: CurrencySelectorProps) => {
  return (
    <Select value={displayCurrency} onValueChange={(v) => setDisplayCurrency(v as DisplayCurrency)}>
      <SelectTrigger className="w-[76px] h-8 text-xs bg-card border-border px-2">
        <Coins className="h-3 w-3 mr-1 shrink-0" />
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {DISPLAY_CURRENCIES.map(currency => (
          <SelectItem key={currency} value={currency}>
            {CURRENCY_SYMBOLS[currency]} {currency}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
};
