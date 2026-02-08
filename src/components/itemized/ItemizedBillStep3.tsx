import { Check } from 'lucide-react';
import { ItemizedBillItem, TaxConfig, Participant, Currency, getParticipantInitials, getParticipantHexColor } from '@/types/expense';
import { useItemizedCalculations } from '@/hooks/useItemizedCalculations';

interface ItemizedBillStep3Props {
  items: ItemizedBillItem[];
  taxConfig: TaxConfig;
  receivers: Participant[];
  currency: Currency;
}

export function ItemizedBillStep3({
  items,
  taxConfig,
  receivers,
  currency,
}: ItemizedBillStep3Props) {
  const { calculateSplits } = useItemizedCalculations();
  const currencySymbol = currency === 'SGD' ? 'S$' : '\u20AC';

  const result = calculateSplits(items, taxConfig, receivers);

  return (
    <div className="space-y-6">
      {/* Items Summary */}
      <div className="space-y-2">
        <h4 className="text-sm font-medium text-muted-foreground">Items Summary</h4>
        <div className="border rounded-lg divide-y max-h-[200px] overflow-y-auto">
          {items.map(item => (
            <div key={item.id} className="flex items-center justify-between p-3">
              <div className="flex items-center gap-3">
                <span className="font-medium">{item.name || '(Unnamed)'}</span>
                {item.assignedTo && item.assignedTo.length > 0 ? (
                  <div className="flex -space-x-1">
                    {item.assignedTo.slice(0, 3).map(p => (
                      <div
                        key={p}
                        className="w-5 h-5 rounded-full flex items-center justify-center text-white text-[10px] font-medium border border-background"
                        style={{ backgroundColor: getParticipantHexColor(p) }}
                        title={p}
                      >
                        {getParticipantInitials(p)}
                      </div>
                    ))}
                    {item.assignedTo.length > 3 && (
                      <div className="w-5 h-5 rounded-full flex items-center justify-center bg-muted text-[10px] font-medium border border-background">
                        +{item.assignedTo.length - 3}
                      </div>
                    )}
                  </div>
                ) : (
                  <span className="text-xs text-muted-foreground bg-muted px-2 py-0.5 rounded">
                    Shared
                  </span>
                )}
              </div>
              <span className="font-medium">{currencySymbol}{item.price.toFixed(2)}</span>
            </div>
          ))}
        </div>
      </div>

      {/* Totals */}
      <div className="bg-muted/50 rounded-lg p-4 space-y-2">
        <div className="flex justify-between text-sm">
          <span>Subtotal</span>
          <span>{currencySymbol}{result.subtotal.toFixed(2)}</span>
        </div>
        {result.taxAmount > 0 && (
          <div className="flex justify-between text-sm">
            <span>Tax {taxConfig.rate ? `(${taxConfig.rate}%)` : ''}</span>
            <span>{currencySymbol}{result.taxAmount.toFixed(2)}</span>
          </div>
        )}
        <div className="flex justify-between font-semibold text-lg pt-2 border-t border-border">
          <span>Total</span>
          <span>{currencySymbol}{result.total.toFixed(2)}</span>
        </div>
      </div>

      {/* Per-Person Breakdown */}
      <div className="space-y-3">
        <h4 className="text-sm font-medium text-muted-foreground">Per-Person Breakdown</h4>
        <div className="grid gap-3 max-h-[250px] overflow-y-auto">
          {receivers.map(participant => {
            const breakdown = result.personBreakdown[participant];
            const bgColor = getParticipantHexColor(participant);

            return (
              <div
                key={participant}
                className="border rounded-lg p-4"
                style={{ borderLeftColor: bgColor, borderLeftWidth: 4 }}
              >
                <div className="flex items-center justify-between mb-3">
                  <div className="flex items-center gap-3">
                    <div
                      className="w-8 h-8 rounded-full flex items-center justify-center text-white font-medium"
                      style={{ backgroundColor: bgColor }}
                    >
                      {getParticipantInitials(participant)}
                    </div>
                    <span className="font-semibold">{participant}</span>
                  </div>
                  <span className="text-lg font-bold">
                    {currencySymbol}{breakdown?.total.toFixed(2) || '0.00'}
                  </span>
                </div>

                {breakdown && breakdown.items.length > 0 && (
                  <div className="space-y-1 text-sm">
                    {breakdown.items.map((item, idx) => (
                      <div key={idx} className="flex justify-between text-muted-foreground">
                        <span className="flex items-center gap-1">
                          <Check className="h-3 w-3 text-green-600" />
                          {item.name || '(Item)'}
                        </span>
                        <span>{currencySymbol}{item.amount.toFixed(2)}</span>
                      </div>
                    ))}
                    {breakdown.taxShare > 0 && (
                      <div className="flex justify-between text-muted-foreground pt-1 border-t border-dashed">
                        <span>Tax share</span>
                        <span>{currencySymbol}{breakdown.taxShare.toFixed(2)}</span>
                      </div>
                    )}
                  </div>
                )}

                {(!breakdown || breakdown.items.length === 0) && (
                  <p className="text-sm text-muted-foreground">No items assigned</p>
                )}
              </div>
            );
          })}
        </div>
      </div>

      <div className="flex items-center gap-2 p-3 bg-green-50 dark:bg-green-950/20 border border-green-200 dark:border-green-900 rounded-lg">
        <Check className="h-5 w-5 text-green-600" />
        <p className="text-sm text-green-800 dark:text-green-200">
          Ready to save! The splits add up to {currencySymbol}{result.total.toFixed(2)}.
        </p>
      </div>
    </div>
  );
}
