import { useState, useCallback, useEffect, useRef } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { v4 as uuidv4 } from 'uuid';
import {
  db,
  OfflineTransaction,
  initializeDatabase,
  offlineToTransaction,
  offlineToAuditLog,
} from '@/lib/db';
import { enqueueMutation } from '@/lib/syncQueue';
import {
  syncToRemote,
  syncFromRemote,
  subscribeSyncState,
  SyncState,
  fullSync,
} from '@/lib/syncManager';
import {
  Transaction,
  NetBalance,
  Settlement,
  AuditLogEntry,
  Participant,
  PARTICIPANTS,
  isParticipant,
  shareInSGD,
  convertToSGD,
  DisplayCurrency,
  formatDisplayCurrency,
} from '@/types/expense';
import { useToast } from '@/hooks/use-toast';
import { supabase } from '@/integrations/supabase/client';
import { loadExchangeRates } from '@/lib/exchangeRates';

export function useOfflineStore() {
  const [isInitialized, setIsInitialized] = useState(false);
  const [syncState, setSyncState] = useState<SyncState>('idle');
  const [pendingCount, setPendingCount] = useState(0);
  const { toast } = useToast();
  const hasShownOfflineToast = useRef(false);
  const hasShownOnlineToast = useRef(false);

  // Initialize database and sync
  useEffect(() => {
    async function init() {
      try {
        await initializeDatabase();
        setIsInitialized(true);
        loadExchangeRates().catch((err) => console.error('Exchange rate load failed:', err));

        // Initial sync from remote if online
        if (navigator.onLine) {
          await syncFromRemote();
        }
      } catch (error) {
        console.error('Failed to initialize offline store:', error);
        // Still mark as initialized to show UI (will work in degraded mode)
        setIsInitialized(true);
        toast({
          title: 'Initialization error',
          description: 'Some features may be limited. Please refresh the page.',
          variant: 'destructive',
        });
      }
    }
    init();

    const unsubscribe = subscribeSyncState((state, count) => {
      setSyncState(state);
      setPendingCount(count);
    });

    return unsubscribe;
  }, [toast]);

  // Live updates: pull from Supabase whenever anyone changes data
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const schedulePull = () => {
      clearTimeout(timer);
      timer = setTimeout(() => {
        syncFromRemote().catch((err) => console.error('Realtime pull failed:', err));
      }, 300);
    };

    const channel = supabase
      .channel('offline-store-changes')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'transactions' }, schedulePull)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'audit_log' }, schedulePull)
      .subscribe();

    return () => {
      clearTimeout(timer);
      supabase.removeChannel(channel);
    };
  }, []);

  // Online/offline event handlers
  useEffect(() => {
    const handleOnline = async () => {
      if (!hasShownOnlineToast.current) {
        toast({ title: 'Back online', description: 'Syncing changes...' });
        hasShownOnlineToast.current = true;
        hasShownOfflineToast.current = false;
      }
      await fullSync();
    };

    const handleOffline = () => {
      if (!hasShownOfflineToast.current) {
        toast({
          title: 'You are offline',
          description: 'Changes will sync when back online.',
        });
        hasShownOfflineToast.current = true;
        hasShownOnlineToast.current = false;
      }
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, [toast]);

  // Live query for transactions from IndexedDB
  const offlineTransactions = useLiveQuery(
    () => db.transactions.orderBy('createdAt').reverse().toArray(),
    [],
    []
  );

  const offlineAuditLog = useLiveQuery(
    () => db.auditLog.orderBy('timestamp').reverse().toArray(),
    [],
    []
  );

  // Convert to UI-friendly format
  const transactions: Transaction[] = (offlineTransactions || []).map(offlineToTransaction);
  const auditLog: AuditLogEntry[] = (offlineAuditLog || []).map(offlineToAuditLog);

  const addAuditEntry = useCallback(
    async (
      action: 'create' | 'edit' | 'delete',
      transactionId: string,
      performedBy: Participant,
      details: string
    ) => {
      const auditId = uuidv4();
      const timestamp = new Date().toISOString();

      // Add to local DB
      await db.auditLog.add({
        id: auditId,
        action,
        transactionId,
        performedBy,
        details,
        timestamp,
        _syncStatus: 'pending',
      });

      // Queue for remote sync
      await enqueueMutation({
        type: 'create',
        table: 'audit_log',
        payload: {
          id: auditId,
          action,
          transaction_id: transactionId,
          performed_by: performedBy,
          details,
        },
      });
    },
    []
  );

  const addTransaction = useCallback(
    async (transaction: Omit<Transaction, 'id' | 'createdAt' | 'amountInSGD'>) => {
      const amountInSGD = convertToSGD(transaction.amountPaid, transaction.currency);
      const tempId = uuidv4();
      const now = new Date();

      const offlineTransaction: OfflineTransaction = {
        id: tempId,
        sender: transaction.sender,
        amountPaid: transaction.amountPaid,
        currency: transaction.currency,
        amountInSGD,
        receivers: transaction.receivers,
        splits: transaction.splits,
        splitType: transaction.splitType,
        category: transaction.category,
        description: transaction.description,
        date: transaction.date.toISOString(),
        isPreTrip: transaction.isPreTrip,
        createdAt: now.toISOString(),
        createdBy: transaction.createdBy,
        _syncStatus: 'pending',
        _localUpdatedAt: now.getTime(),
        _tempId: tempId,
        ...(transaction.itemizedData ? { itemizedData: transaction.itemizedData } : {}),
      };

      // Optimistic local update
      await db.transactions.add(offlineTransaction);

      // Add audit entry
      await addAuditEntry(
        'create',
        tempId,
        transaction.createdBy,
        `Added expense: ${transaction.description} - S$${amountInSGD.toFixed(2)}`
      );

      // Queue for remote sync
      await enqueueMutation({
        type: 'create',
        table: 'transactions',
        payload: {
          id: tempId,
          sender: transaction.sender,
          amount_paid: transaction.amountPaid,
          currency: transaction.currency,
          amount_in_sgd: amountInSGD,
          receivers: transaction.receivers,
          splits: transaction.splits,
          split_type: transaction.splitType,
          category: transaction.category,
          description: transaction.description,
          date: transaction.date.toISOString().split('T')[0],
          is_pre_trip: transaction.isPreTrip,
          created_by: transaction.createdBy,
          _tempId: tempId,
          ...(transaction.itemizedData ? { itemized_data: transaction.itemizedData } : {}),
        },
      });

      toast({
        title: 'Expense added',
        description: navigator.onLine ? 'Syncing...' : 'Will sync when online',
      });

      // Trigger sync if online (fire-and-forget but catch errors)
      if (navigator.onLine) {
        syncToRemote().catch((err) => console.error('Sync failed:', err));
      }

      return offlineToTransaction(offlineTransaction);
    },
    [toast, addAuditEntry]
  );

  const updateTransaction = useCallback(
    async (
      id: string,
      updates: Partial<Omit<Transaction, 'id' | 'createdAt' | 'amountInSGD'>>,
      performedBy: Participant
    ) => {
      const existing = await db.transactions.get(id);
      if (!existing) return null;

      const amountPaid = updates.amountPaid ?? existing.amountPaid;
      const currency = updates.currency ?? existing.currency;
      // Keep the SGD value locked at the rate used when the expense was added,
      // unless the amount or currency actually changed.
      const amountInSGD =
        amountPaid === existing.amountPaid && currency === existing.currency
          ? existing.amountInSGD
          : convertToSGD(amountPaid, currency);
      const splitType = updates.splitType ?? existing.splitType;
      const itemizedData =
        splitType === 'itemized' ? updates.itemizedData ?? existing.itemizedData : undefined;
      const now = Date.now();

      // Build changes for audit log
      const changes: string[] = [];
      if (updates.description && updates.description !== existing.description) {
        changes.push(`description: "${existing.description}" → "${updates.description}"`);
      }
      if (updates.amountPaid && updates.amountPaid !== existing.amountPaid) {
        changes.push(`amount: S$${existing.amountInSGD.toFixed(2)} → S$${amountInSGD.toFixed(2)}`);
      }
      if (updates.category && updates.category !== existing.category) {
        changes.push(`category: ${existing.category} → ${updates.category}`);
      }
      if (updates.sender && updates.sender !== existing.sender) {
        changes.push(`payer: ${existing.sender} → ${updates.sender}`);
      }

      // Optimistic local update
      await db.transactions.update(id, {
        sender: updates.sender ?? existing.sender,
        amountPaid,
        currency,
        amountInSGD,
        receivers: updates.receivers ?? existing.receivers,
        splits: updates.splits ?? existing.splits,
        splitType,
        itemizedData,
        category: updates.category ?? existing.category,
        description: updates.description ?? existing.description,
        date: updates.date?.toISOString() ?? existing.date,
        isPreTrip: updates.isPreTrip ?? existing.isPreTrip,
        _syncStatus: 'pending',
        _localUpdatedAt: now,
      });

      // Add audit entry
      await addAuditEntry(
        'edit',
        id,
        performedBy,
        `Edited expense: ${updates.description || existing.description}${changes.length > 0 ? ` (${changes.join(', ')})` : ''}`
      );

      // Queue for remote sync
      await enqueueMutation({
        type: 'update',
        table: 'transactions',
        payload: {
          id,
          sender: updates.sender,
          amount_paid: amountPaid,
          currency: currency,
          amount_in_sgd: amountInSGD,
          receivers: updates.receivers,
          splits: updates.splits,
          split_type: updates.splitType,
          category: updates.category,
          description: updates.description,
          date: updates.date?.toISOString().split('T')[0],
          is_pre_trip: updates.isPreTrip,
          // Only touch itemized_data when this expense is or was itemized.
          ...(splitType === 'itemized'
            ? { itemized_data: itemizedData ?? null }
            : existing.itemizedData
              ? { itemized_data: null }
              : {}),
        },
      });

      toast({
        title: 'Expense updated',
        description: navigator.onLine ? 'Syncing...' : 'Will sync when online',
      });

      // Trigger sync if online (fire-and-forget but catch errors)
      if (navigator.onLine) {
        syncToRemote().catch((err) => console.error('Sync failed:', err));
      }

      return db.transactions.get(id).then((t) => (t ? offlineToTransaction(t) : null));
    },
    [toast, addAuditEntry]
  );

  const deleteTransaction = useCallback(
    async (id: string, performedBy: Participant) => {
      const transaction = await db.transactions.get(id);
      if (!transaction) return;

      // Add audit entry before deletion
      await addAuditEntry('delete', id, performedBy, `Deleted expense: ${transaction.description}`);

      // Optimistic local delete
      await db.transactions.delete(id);

      // Queue for remote sync
      await enqueueMutation({
        type: 'delete',
        table: 'transactions',
        payload: { id },
      });

      toast({
        title: 'Expense deleted',
        description: navigator.onLine ? 'Syncing...' : 'Will sync when online',
      });

      // Trigger sync if online (fire-and-forget but catch errors)
      if (navigator.onLine) {
        syncToRemote().catch((err) => console.error('Sync failed:', err));
      }
    },
    [toast, addAuditEntry]
  );

  const calculateNetBalances = useCallback((): NetBalance[] => {
    const balances = Object.fromEntries(PARTICIPANTS.map((p) => [p, 0])) as Record<Participant, number>;
    // Ignore names that aren't on the current trip list (e.g. old data).
    const credit = (p: Participant, amount: number) => {
      if (isParticipant(p)) balances[p] += amount;
    };

    transactions.forEach((transaction) => {
      const { sender, amountInSGD, amountPaid, receivers, splits, splitType } = transaction;

      credit(sender, amountInSGD);

      if (splitType === 'equal') {
        if (receivers.length === 0) return;
        const perPerson = amountInSGD / receivers.length;
        receivers.forEach((receiver) => credit(receiver, -perPerson));
      } else if (splitType === 'percentage') {
        splits.forEach((split) => {
          if (split.percentage !== undefined) {
            credit(split.participant, -(amountInSGD * split.percentage) / 100);
          }
        });
      } else {
        // 'unequal' and 'itemized': splits hold amounts in the original
        // currency. Take each share as a fraction of the stored SGD total so
        // shares add up exactly and don't move with exchange rates.
        splits.forEach((split) => {
          if (split.amount !== undefined) {
            credit(split.participant, -shareInSGD(split.amount, amountPaid, amountInSGD));
          }
        });
      }
    });

    return PARTICIPANTS.map((participant) => ({
      participant,
      balance: Number(balances[participant].toFixed(2)),
    }));
  }, [transactions]);

  const calculateMinimizedSettlements = useCallback((): Settlement[] => {
    const balances = calculateNetBalances();
    const settlements: Settlement[] = [];

    const creditors = balances
      .filter((b) => b.balance > 0.01)
      .map((b) => ({ ...b }))
      .sort((a, b) => b.balance - a.balance);

    const debtors = balances
      .filter((b) => b.balance < -0.01)
      .map((b) => ({ participant: b.participant, balance: Math.abs(b.balance) }))
      .sort((a, b) => b.balance - a.balance);

    let creditorIdx = 0;
    let debtorIdx = 0;

    while (creditorIdx < creditors.length && debtorIdx < debtors.length) {
      const creditor = creditors[creditorIdx];
      const debtor = debtors[debtorIdx];

      const amount = Math.min(creditor.balance, debtor.balance);

      if (amount > 0.01) {
        const relevantTransactions = transactions.filter(
          (t) => t.sender === creditor.participant && t.receivers.includes(debtor.participant)
        );

        let reason = `Settlement for shared expenses`;
        if (relevantTransactions.length > 0) {
          const topExpenses = relevantTransactions
            .sort((a, b) => b.amountInSGD - a.amountInSGD)
            .slice(0, 2)
            .map((t) => t.description)
            .join(', ');
          reason = `For ${topExpenses}${relevantTransactions.length > 2 ? ' and more' : ''}`;
        }

        settlements.push({
          from: debtor.participant,
          to: creditor.participant,
          amount: Number(amount.toFixed(2)),
          reason,
        });
      }

      creditor.balance -= amount;
      debtor.balance -= amount;

      if (creditor.balance < 0.01) creditorIdx++;
      if (debtor.balance < 0.01) debtorIdx++;
    }

    return settlements;
  }, [transactions, calculateNetBalances]);

  const generateSettlementNarrative = useCallback(
    (displayCurrency: DisplayCurrency = 'SGD'): string => {
      const settlements = calculateMinimizedSettlements();

      if (settlements.length === 0) {
        return 'All debts are settled! The group has no outstanding balances.';
      }

      const parts = settlements.map(
        (s) => `${s.from} owes ${s.to} ${formatDisplayCurrency(s.amount, displayCurrency)}`
      );

      if (parts.length === 1) {
        return `The group settlement requires one payment to clear all debts: ${parts[0]}.`;
      }

      const lastPart = parts.pop();
      return `The group settlement requires ${settlements.length} payments to clear all debts: ${parts.join('. ')}. ${lastPart}.`;
    },
    [calculateMinimizedSettlements]
  );

  const getTotalByCategory = useCallback(() => {
    const totals: Record<string, number> = {};
    transactions
      .filter((t) => t.category !== 'Payment')
      .forEach((t) => {
        totals[t.category] = (totals[t.category] || 0) + t.amountInSGD;
      });
    return Object.entries(totals).map(([category, total]) => ({
      category,
      total: Number(total.toFixed(2)),
    }));
  }, [transactions]);

  const getDailyTotals = useCallback(() => {
    const totals: Record<string, number> = {};
    transactions
      .filter((t) => t.category !== 'Payment')
      .forEach((t) => {
        const dateKey = t.date.toISOString().split('T')[0]; // dates are stored as UTC midnight
        totals[dateKey] = (totals[dateKey] || 0) + t.amountInSGD;
      });
    return Object.entries(totals)
      .map(([date, total]) => ({
        date,
        total: Number(total.toFixed(2)),
      }))
      .sort((a, b) => a.date.localeCompare(b.date));
  }, [transactions]);

  const getTotalSpent = useCallback(() => {
    return transactions
      .filter((t) => t.category !== 'Payment')
      .reduce((sum, t) => sum + t.amountInSGD, 0);
  }, [transactions]);

  const getPaymentsByPerson = useCallback(() => {
    const payments = Object.fromEntries(PARTICIPANTS.map((p) => [p, 0])) as Record<Participant, number>;

    transactions
      .filter((t) => t.category !== 'Payment' && isParticipant(t.sender))
      .forEach((t) => {
        payments[t.sender] += t.amountInSGD;
      });

    return PARTICIPANTS.map((participant) => ({
      participant,
      total: Number(payments[participant].toFixed(2)),
    }));
  }, [transactions]);

  const exportToCSV = useCallback(() => {
    const headers = [
      'Date',
      'Sender',
      'Amount (SGD)',
      'Currency',
      'Original Amount',
      'Category',
      'Description',
      'Receivers',
      'Pre-Trip',
    ];
    const rows = transactions.map((t) => [
      t.date.toISOString().split('T')[0],
      t.sender,
      t.amountInSGD.toFixed(2),
      t.currency,
      t.amountPaid.toFixed(2),
      t.category,
      `"${t.description}"`,
      t.receivers.join('; '),
      t.isPreTrip ? 'Yes' : 'No',
    ]);

    const csv = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'korea-trip-expenses.csv';
    a.click();
    URL.revokeObjectURL(url);
  }, [transactions]);

  return {
    transactions,
    auditLog,
    isLoading: !isInitialized,
    syncState,
    pendingCount,
    addTransaction,
    updateTransaction,
    deleteTransaction,
    calculateNetBalances,
    calculateMinimizedSettlements,
    generateSettlementNarrative,
    getTotalByCategory,
    getDailyTotals,
    getTotalSpent,
    getPaymentsByPerson,
    exportToCSV,
    // Expose sync functions for manual control
    triggerSync: fullSync,
  };
}
