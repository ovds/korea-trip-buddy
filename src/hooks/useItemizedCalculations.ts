import { useMemo, useCallback } from 'react';
import {
  ItemizedBillItem,
  TaxConfig,
  ItemizedSplitData,
  Participant,
  Split,
} from '@/types/expense';

interface PersonBreakdown {
  items: { name: string; amount: number }[];
  subtotal: number;
  taxShare: number;
  total: number;
}

interface CalculationResult {
  subtotal: number;
  taxAmount: number;
  total: number;
  splits: Split[];
  personBreakdown: Record<Participant, PersonBreakdown>;
}

interface ValidationResult {
  valid: boolean;
  errors: string[];
}

export function useItemizedCalculations() {
  const calculateSplits = useCallback(
    (
      items: ItemizedBillItem[],
      taxConfig: TaxConfig,
      receivers: Participant[]
    ): CalculationResult => {
      // 1. Calculate subtotal (sum of all item prices)
      const subtotal = items.reduce((sum, item) => sum + (item.price || 0), 0);

      // 2. Calculate tax (if exclusive mode)
      let taxAmount = 0;
      if (taxConfig.mode === 'exclusive' && subtotal > 0) {
        if (taxConfig.rate) {
          taxAmount = subtotal * (taxConfig.rate / 100);
        } else if (taxConfig.fixedAmount) {
          taxAmount = taxConfig.fixedAmount;
        }
      }

      const total = subtotal + taxAmount;

      // 3. Calculate per-person subtotals
      const personSubtotals: Record<string, number> = {};
      const personItems: Record<string, { name: string; amount: number }[]> = {};

      // Initialize for all receivers
      receivers.forEach((p) => {
        personSubtotals[p] = 0;
        personItems[p] = [];
      });

      items.forEach((item) => {
        if (item.price <= 0) return;

        // null assignedTo means split among all receivers
        const assignees = item.assignedTo && item.assignedTo.length > 0
          ? item.assignedTo.filter((p) => receivers.includes(p))
          : receivers;

        if (assignees.length === 0) return;

        const perPerson = item.price / assignees.length;
        assignees.forEach((p) => {
          personSubtotals[p] = (personSubtotals[p] || 0) + perPerson;
          if (!personItems[p]) personItems[p] = [];
          personItems[p].push({
            name: item.name || '(Item)',
            amount: perPerson,
          });
        });
      });

      // 4. Distribute tax proportionally based on each person's subtotal
      const personBreakdown: Record<Participant, PersonBreakdown> = {} as Record<
        Participant,
        PersonBreakdown
      >;

      const splits: Split[] = receivers.map((p) => {
        const pSubtotal = personSubtotals[p] || 0;
        const taxShare = subtotal > 0 ? (taxAmount * pSubtotal) / subtotal : 0;
        const pTotal = pSubtotal + taxShare;

        personBreakdown[p] = {
          items: personItems[p] || [],
          subtotal: Number(pSubtotal.toFixed(2)),
          taxShare: Number(taxShare.toFixed(2)),
          total: Number(pTotal.toFixed(2)),
        };

        return {
          participant: p,
          amount: Number(pTotal.toFixed(2)),
        };
      });

      return {
        subtotal: Number(subtotal.toFixed(2)),
        taxAmount: Number(taxAmount.toFixed(2)),
        total: Number(total.toFixed(2)),
        splits,
        personBreakdown,
      };
    },
    []
  );

  const validateItems = useCallback(
    (items: ItemizedBillItem[]): ValidationResult => {
      const errors: string[] = [];

      // Check if there are any items
      if (items.length === 0) {
        errors.push('Add at least one item');
      }

      // Check if all items have names
      const unnamedItems = items.filter((i) => !i.name.trim());
      if (unnamedItems.length > 0) {
        errors.push('All items must have names');
      }

      // Check if at least one item has a price > 0
      const hasPositivePrice = items.some((i) => i.price > 0);
      if (items.length > 0 && !hasPositivePrice) {
        errors.push('At least one item must have a price');
      }

      return {
        valid: errors.length === 0,
        errors,
      };
    },
    []
  );

  const createItemizedData = useCallback(
    (
      items: ItemizedBillItem[],
      taxConfig: TaxConfig,
      receivers: Participant[]
    ): { itemizedData: ItemizedSplitData; splits: Split[] } => {
      const result = calculateSplits(items, taxConfig, receivers);

      const itemizedData: ItemizedSplitData = {
        items,
        taxConfig,
        subtotal: result.subtotal,
        taxAmount: result.taxAmount,
        total: result.total,
      };

      return {
        itemizedData,
        splits: result.splits,
      };
    },
    [calculateSplits]
  );

  return {
    calculateSplits,
    validateItems,
    createItemizedData,
  };
}
