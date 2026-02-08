import { Checkbox } from '@/components/ui/checkbox';
import { Badge } from '@/components/ui/badge';
import { ItemizedBillItem, Participant, Currency, TaxConfig, getParticipantInitials, getParticipantHexColor } from '@/types/expense';
import { useItemizedCalculations } from '@/hooks/useItemizedCalculations';

interface ItemizedBillStep2Props {
  items: ItemizedBillItem[];
  setItems: (items: ItemizedBillItem[]) => void;
  receivers: Participant[];
  taxConfig: TaxConfig;
  currency: Currency;
}

export function ItemizedBillStep2({
  items,
  setItems,
  receivers,
  taxConfig,
  currency,
}: ItemizedBillStep2Props) {
  const { calculateSplits } = useItemizedCalculations();
  const currencySymbol = currency === 'SGD' ? 'S$' : '\u20AC';

  // Calculate live preview of splits
  const result = calculateSplits(items, taxConfig, receivers);

  const toggleParticipant = (itemId: string, participant: Participant) => {
    setItems(
      items.map(item => {
        if (item.id !== itemId) return item;

        const currentAssigned = item.assignedTo || [];
        const isCurrentlyAssigned = currentAssigned.includes(participant);

        let newAssigned: Participant[] | null;
        if (isCurrentlyAssigned) {
          // Remove participant
          newAssigned = currentAssigned.filter(p => p !== participant);
          // If empty, set to null (shared among all)
          if (newAssigned.length === 0) {
            newAssigned = null;
          }
        } else {
          // Add participant
          newAssigned = [...currentAssigned, participant];
        }

        return { ...item, assignedTo: newAssigned };
      })
    );
  };

  const isShared = (item: ItemizedBillItem) => {
    return !item.assignedTo || item.assignedTo.length === 0;
  };

  return (
    <div className="space-y-6">
      <div className="flex gap-4">
        {/* Items Assignment */}
        <div className="flex-1 space-y-3">
          <p className="text-sm text-muted-foreground">
            Assign each item to specific people, or leave unassigned to split among all.
          </p>

          <div className="space-y-2 max-h-[350px] overflow-y-auto pr-2">
            {items.map(item => (
              <div
                key={item.id}
                className="p-3 border rounded-lg bg-card"
              >
                <div className="flex items-center justify-between mb-2">
                  <div className="flex items-center gap-2">
                    <span className="font-medium">{item.name || '(Unnamed)'}</span>
                    {isShared(item) && (
                      <Badge variant="secondary" className="text-xs">
                        Shared
                      </Badge>
                    )}
                  </div>
                  <span className="text-sm font-medium">
                    {currencySymbol}{item.price.toFixed(2)}
                  </span>
                </div>

                <div className="flex flex-wrap gap-2">
                  {receivers.map(participant => {
                    const isAssigned = item.assignedTo?.includes(participant);
                    const bgColor = getParticipantHexColor(participant);

                    return (
                      <label
                        key={participant}
                        className={`flex items-center gap-2 px-3 py-1.5 rounded-full cursor-pointer transition-all ${
                          isAssigned
                            ? 'ring-2 ring-offset-1'
                            : 'bg-muted hover:bg-muted/80'
                        }`}
                        style={isAssigned ? {
                          backgroundColor: `${bgColor}20`,
                          ringColor: bgColor,
                        } : undefined}
                      >
                        <Checkbox
                          checked={isAssigned || false}
                          onCheckedChange={() => toggleParticipant(item.id, participant)}
                          className="hidden"
                        />
                        <div
                          className="w-5 h-5 rounded-full flex items-center justify-center text-white text-xs font-medium"
                          style={{ backgroundColor: bgColor }}
                        >
                          {getParticipantInitials(participant)}
                        </div>
                        <span className="text-sm">{participant}</span>
                      </label>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Live Preview Sidebar */}
        <div className="w-48 shrink-0 space-y-3">
          <p className="text-sm font-medium">Per-Person Preview</p>
          <div className="space-y-2">
            {receivers.map(participant => {
              const breakdown = result.personBreakdown[participant];
              const bgColor = getParticipantHexColor(participant);

              return (
                <div
                  key={participant}
                  className="p-2 rounded-lg border"
                  style={{ borderLeftColor: bgColor, borderLeftWidth: 3 }}
                >
                  <div className="flex items-center gap-2">
                    <div
                      className="w-6 h-6 rounded-full flex items-center justify-center text-white text-xs font-medium"
                      style={{ backgroundColor: bgColor }}
                    >
                      {getParticipantInitials(participant)}
                    </div>
                    <span className="text-sm font-medium flex-1">{participant}</span>
                    <span className="text-sm font-semibold">
                      {currencySymbol}{breakdown?.total.toFixed(2) || '0.00'}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="pt-2 border-t text-xs text-muted-foreground">
            <p>Total: {currencySymbol}{result.total.toFixed(2)}</p>
            {result.taxAmount > 0 && (
              <p>Tax included: {currencySymbol}{result.taxAmount.toFixed(2)}</p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
