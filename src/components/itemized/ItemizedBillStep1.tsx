import { Plus, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { ItemizedBillItem, TaxConfig, Currency } from '@/types/expense';
import { v4 as uuidv4 } from 'uuid';

interface ItemizedBillStep1Props {
  items: ItemizedBillItem[];
  setItems: (items: ItemizedBillItem[]) => void;
  taxConfig: TaxConfig;
  setTaxConfig: (config: TaxConfig) => void;
  currency: Currency;
}

export function ItemizedBillStep1({
  items,
  setItems,
  taxConfig,
  setTaxConfig,
  currency,
}: ItemizedBillStep1Props) {
  const currencySymbol = currency === 'SGD' ? 'S$' : '\u20AC';

  const addItem = () => {
    setItems([
      ...items,
      { id: uuidv4(), name: '', price: 0, assignedTo: null },
    ]);
  };

  const updateItem = (id: string, field: keyof ItemizedBillItem, value: string | number) => {
    setItems(
      items.map(item =>
        item.id === id ? { ...item, [field]: value } : item
      )
    );
  };

  const removeItem = (id: string) => {
    setItems(items.filter(item => item.id !== id));
  };

  const subtotal = items.reduce((sum, item) => sum + (item.price || 0), 0);
  const taxAmount = taxConfig.mode === 'exclusive'
    ? taxConfig.rate
      ? subtotal * (taxConfig.rate / 100)
      : taxConfig.fixedAmount || 0
    : 0;
  const total = subtotal + taxAmount;

  return (
    <div className="space-y-6">
      {/* Items List */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <Label className="text-base font-medium">Bill Items</Label>
          <Button type="button" variant="outline" size="sm" onClick={addItem}>
            <Plus className="h-4 w-4 mr-1" />
            Add Item
          </Button>
        </div>

        {items.length === 0 ? (
          <div className="text-center py-8 text-muted-foreground border border-dashed rounded-lg">
            <p>No items yet. Add your first item.</p>
          </div>
        ) : (
          <div className="space-y-2">
            {items.map((item, index) => (
              <div
                key={item.id}
                className="flex items-center gap-2 p-3 bg-muted/50 rounded-lg"
              >
                <span className="text-xs text-muted-foreground w-6">{index + 1}.</span>
                <Input
                  placeholder="Item name"
                  value={item.name}
                  onChange={(e) => updateItem(item.id, 'name', e.target.value)}
                  className="flex-1"
                />
                <div className="relative w-28">
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground text-sm">
                    {currencySymbol}
                  </span>
                  <Input
                    type="number"
                    step="0.01"
                    min="0"
                    placeholder="0.00"
                    value={item.price || ''}
                    onChange={(e) => updateItem(item.id, 'price', parseFloat(e.target.value) || 0)}
                    className="pl-8"
                  />
                </div>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  onClick={() => removeItem(item.id)}
                  className="h-8 w-8 text-muted-foreground hover:text-destructive"
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Tax Configuration */}
      <div className="space-y-4 p-4 bg-muted/30 rounded-lg">
        <div className="flex items-center justify-between">
          <div>
            <Label className="text-base font-medium">Tax Handling</Label>
            <p className="text-sm text-muted-foreground">
              {taxConfig.mode === 'inclusive'
                ? 'Prices already include tax'
                : 'Add tax to subtotal'}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <span className={`text-sm ${taxConfig.mode === 'inclusive' ? 'font-medium' : 'text-muted-foreground'}`}>
              Inclusive
            </span>
            <Switch
              checked={taxConfig.mode === 'exclusive'}
              onCheckedChange={(checked) =>
                setTaxConfig({ ...taxConfig, mode: checked ? 'exclusive' : 'inclusive' })
              }
            />
            <span className={`text-sm ${taxConfig.mode === 'exclusive' ? 'font-medium' : 'text-muted-foreground'}`}>
              Exclusive
            </span>
          </div>
        </div>

        {taxConfig.mode === 'exclusive' && (
          <div className="flex items-center gap-4">
            <div className="flex-1">
              <Label className="text-sm">Tax Rate (%)</Label>
              <Input
                type="number"
                step="0.1"
                min="0"
                max="100"
                placeholder="e.g., 10"
                value={taxConfig.rate || ''}
                onChange={(e) =>
                  setTaxConfig({
                    ...taxConfig,
                    rate: parseFloat(e.target.value) || undefined,
                    fixedAmount: undefined,
                  })
                }
              />
            </div>
            <div className="text-muted-foreground">or</div>
            <div className="flex-1">
              <Label className="text-sm">Fixed Amount ({currencySymbol})</Label>
              <Input
                type="number"
                step="0.01"
                min="0"
                placeholder="0.00"
                value={taxConfig.fixedAmount || ''}
                onChange={(e) =>
                  setTaxConfig({
                    ...taxConfig,
                    fixedAmount: parseFloat(e.target.value) || undefined,
                    rate: undefined,
                  })
                }
              />
            </div>
          </div>
        )}
      </div>

      {/* Running Totals */}
      <div className="border-t pt-4 space-y-2">
        <div className="flex justify-between text-sm">
          <span className="text-muted-foreground">Subtotal</span>
          <span>{currencySymbol}{subtotal.toFixed(2)}</span>
        </div>
        {taxConfig.mode === 'exclusive' && (
          <div className="flex justify-between text-sm">
            <span className="text-muted-foreground">
              Tax {taxConfig.rate ? `(${taxConfig.rate}%)` : ''}
            </span>
            <span>{currencySymbol}{taxAmount.toFixed(2)}</span>
          </div>
        )}
        <div className="flex justify-between font-semibold text-lg pt-2 border-t">
          <span>Total</span>
          <span>{currencySymbol}{total.toFixed(2)}</span>
        </div>
      </div>
    </div>
  );
}
