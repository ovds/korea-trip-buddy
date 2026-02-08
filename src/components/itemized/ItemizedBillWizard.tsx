import { useState, useEffect } from 'react';
import { ChevronLeft, ChevronRight, Receipt } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { ItemizedBillStep1 } from './ItemizedBillStep1';
import { ItemizedBillStep2 } from './ItemizedBillStep2';
import { ItemizedBillStep3 } from './ItemizedBillStep3';
import { useItemizedCalculations } from '@/hooks/useItemizedCalculations';
import {
  ItemizedBillItem,
  TaxConfig,
  ItemizedSplitData,
  Participant,
  Currency,
  Split,
} from '@/types/expense';
import { v4 as uuidv4 } from 'uuid';

interface ItemizedBillWizardProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  receivers: Participant[];
  currency: Currency;
  onComplete: (data: { itemizedData: ItemizedSplitData; splits: Split[]; total: number }) => void;
  initialData?: ItemizedSplitData;
}

const STEPS = [
  { id: 1, title: 'Enter Items', description: 'Add bill items and tax' },
  { id: 2, title: 'Assign Items', description: 'Who pays for what' },
  { id: 3, title: 'Review', description: 'Confirm splits' },
];

export function ItemizedBillWizard({
  open,
  onOpenChange,
  receivers,
  currency,
  onComplete,
  initialData,
}: ItemizedBillWizardProps) {
  const [step, setStep] = useState(1);
  const [items, setItems] = useState<ItemizedBillItem[]>([]);
  const [taxConfig, setTaxConfig] = useState<TaxConfig>({ mode: 'inclusive' });

  const { calculateSplits, validateItems, createItemizedData } = useItemizedCalculations();

  // Initialize from existing data when editing
  useEffect(() => {
    if (open) {
      if (initialData) {
        setItems(initialData.items);
        setTaxConfig(initialData.taxConfig);
      } else {
        // Start with one empty item
        setItems([{ id: uuidv4(), name: '', price: 0, assignedTo: null }]);
        setTaxConfig({ mode: 'inclusive' });
      }
      setStep(1);
    }
  }, [open, initialData]);

  const validation = validateItems(items);
  const result = calculateSplits(items, taxConfig, receivers);

  const canProceed = () => {
    if (step === 1) {
      return validation.valid && result.total > 0;
    }
    return true;
  };

  const handleNext = () => {
    if (step < 3) {
      setStep(step + 1);
    } else {
      handleComplete();
    }
  };

  const handleBack = () => {
    if (step > 1) {
      setStep(step - 1);
    }
  };

  const handleComplete = () => {
    const { itemizedData, splits } = createItemizedData(items, taxConfig, receivers);
    onComplete({
      itemizedData,
      splits,
      total: result.total,
    });
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="w-[95vw] max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Receipt className="h-5 w-5" />
            Itemized Bill Split
          </DialogTitle>
        </DialogHeader>

        {/* Progress Steps */}
        <div className="flex items-center justify-between mb-6">
          {STEPS.map((s, idx) => (
            <div key={s.id} className="flex items-center flex-1">
              <div className="flex flex-col items-center">
                <div
                  className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-medium transition-colors ${
                    step >= s.id
                      ? 'bg-primary text-primary-foreground'
                      : 'bg-muted text-muted-foreground'
                  }`}
                >
                  {s.id}
                </div>
                <div className="mt-1 text-center">
                  <p className={`text-xs font-medium ${step >= s.id ? 'text-foreground' : 'text-muted-foreground'}`}>
                    {s.title}
                  </p>
                </div>
              </div>
              {idx < STEPS.length - 1 && (
                <div
                  className={`flex-1 h-0.5 mx-2 ${
                    step > s.id ? 'bg-primary' : 'bg-muted'
                  }`}
                />
              )}
            </div>
          ))}
        </div>

        {/* Step Content */}
        <div className="min-h-[300px]">
          {step === 1 && (
            <ItemizedBillStep1
              items={items}
              setItems={setItems}
              taxConfig={taxConfig}
              setTaxConfig={setTaxConfig}
              currency={currency}
            />
          )}

          {step === 2 && (
            <ItemizedBillStep2
              items={items}
              setItems={setItems}
              receivers={receivers}
              taxConfig={taxConfig}
              currency={currency}
            />
          )}

          {step === 3 && (
            <ItemizedBillStep3
              items={items}
              taxConfig={taxConfig}
              receivers={receivers}
              currency={currency}
            />
          )}
        </div>

        {/* Validation Errors */}
        {step === 1 && !validation.valid && (
          <div className="text-sm text-destructive">
            {validation.errors.map((error, idx) => (
              <p key={idx}>{error}</p>
            ))}
          </div>
        )}

        {/* Navigation Buttons */}
        <div className="flex items-center justify-between pt-4 border-t">
          <Button
            type="button"
            variant="outline"
            onClick={handleBack}
            disabled={step === 1}
          >
            <ChevronLeft className="h-4 w-4 mr-1" />
            Back
          </Button>

          <div className="text-sm text-muted-foreground">
            Step {step} of {STEPS.length}
          </div>

          <Button
            type="button"
            onClick={handleNext}
            disabled={!canProceed()}
          >
            {step === 3 ? 'Save Split' : 'Next'}
            {step < 3 && <ChevronRight className="h-4 w-4 ml-1" />}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
