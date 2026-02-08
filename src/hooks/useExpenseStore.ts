import { useState, useCallback, useEffect } from 'react';
import { supabase } from '@/integrations/supabase/client';
import {
  Transaction,
  NetBalance,
  Settlement,
  AuditLogEntry,
  Participant,
  PARTICIPANTS,
  convertToSGD,
  Split,
  DisplayCurrency,
  formatDisplayCurrency,
  Currency,
} from '@/types/expense';
import { useToast } from '@/hooks/use-toast';
import { Json } from '@/integrations/supabase/types';

interface DbTransaction {
  id: string;
  sender: string;
  amount_paid: number;
  currency: string;
  amount_in_sgd: number;
  receivers: string[];
  splits: Json;
  split_type: string;
  category: string;
  description: string;
  date: string;
  is_pre_trip: boolean;
  created_by: string;
  created_at: string;
  updated_at: string;
}

interface DbAuditLog {
  id: string;
  action: string;
  transaction_id: string | null;
  performed_by: string;
  details: string;
  timestamp: string;
}

const mapDbToTransaction = (db: DbTransaction): Transaction => {
  const amountInSGD = db.amount_in_sgd;

  return {
    id: db.id,
    sender: db.sender as Participant,
    amountPaid: db.amount_paid,
    currency: db.currency as Currency,
    amountInSGD,
    receivers: db.receivers as Participant[],
    splits: (db.splits as unknown as Split[]) || [],
    splitType: db.split_type as 'equal' | 'unequal' | 'percentage',
    category: db.category as Transaction['category'],
    description: db.description,
    date: new Date(db.date),
    isPreTrip: db.is_pre_trip,
    createdBy: db.created_by as Participant,
    createdAt: new Date(db.created_at),
  };
};

const mapDbToAuditLog = (db: DbAuditLog): AuditLogEntry => ({
  id: db.id,
  action: db.action as 'create' | 'edit' | 'delete',
  transactionId: db.transaction_id || '',
  performedBy: db.performed_by as Participant,
  details: db.details,
  timestamp: new Date(db.timestamp),
});

export const useExpenseStore = () => {
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [auditLog, setAuditLog] = useState<AuditLogEntry[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const { toast } = useToast();

  // Fetch initial data
  useEffect(() => {
    const fetchData = async () => {
      try {
        const [transactionsRes, auditRes] = await Promise.all([
          supabase
            .from('transactions')
            .select('*')
            .order('created_at', { ascending: false }),
          supabase
            .from('audit_log')
            .select('*')
            .order('timestamp', { ascending: false })
            .limit(100),
        ]);

        if (transactionsRes.error) throw transactionsRes.error;
        if (auditRes.error) throw auditRes.error;

        setTransactions((transactionsRes.data as DbTransaction[]).map(mapDbToTransaction));
        setAuditLog((auditRes.data as DbAuditLog[]).map(mapDbToAuditLog));
      } catch (error) {
        console.error('Error fetching data:', error);
        toast({
          title: 'Error loading data',
          description: 'Could not load expenses. Please refresh the page.',
          variant: 'destructive',
        });
      } finally {
        setIsLoading(false);
      }
    };

    fetchData();
  }, [toast]);

  // Subscribe to realtime updates
  useEffect(() => {
    const transactionsChannel = supabase
      .channel('transactions-changes')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'transactions' },
        async () => {
          // Refetch all transactions on any change
          const { data, error } = await supabase
            .from('transactions')
            .select('*')
            .order('created_at', { ascending: false });
          
          if (!error && data) {
            setTransactions((data as DbTransaction[]).map(mapDbToTransaction));
          }
        }
      )
      .subscribe();

    const auditChannel = supabase
      .channel('audit-changes')
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'audit_log' },
        async () => {
          const { data, error } = await supabase
            .from('audit_log')
            .select('*')
            .order('timestamp', { ascending: false })
            .limit(100);
          
          if (!error && data) {
            setAuditLog((data as DbAuditLog[]).map(mapDbToAuditLog));
          }
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(transactionsChannel);
      supabase.removeChannel(auditChannel);
    };
  }, []);

  const addAuditEntry = useCallback(async (
    action: 'create' | 'edit' | 'delete',
    transactionId: string,
    performedBy: Participant,
    details: string
  ) => {
    await supabase.from('audit_log').insert({
      action,
      transaction_id: transactionId,
      performed_by: performedBy,
      details,
    });
  }, []);

  const addTransaction = useCallback(async (transaction: Omit<Transaction, 'id' | 'createdAt' | 'amountInSGD'>) => {
    const amountInSGD = convertToSGD(transaction.amountPaid, transaction.currency);
    const { data, error } = await supabase
      .from('transactions')
      .insert([{
        sender: transaction.sender,
        amount_paid: transaction.amountPaid,
        currency: transaction.currency,
        amount_in_sgd: amountInSGD,
        receivers: transaction.receivers,
        splits: transaction.splits as unknown as Json,
        split_type: transaction.splitType,
        category: transaction.category,
        description: transaction.description,
        date: transaction.date.toISOString().split('T')[0],
        is_pre_trip: transaction.isPreTrip,
        created_by: transaction.createdBy,
      }])
      .select()
      .single();

    if (error) {
      console.error('Error adding transaction:', error);
      toast({
        title: 'Error adding expense',
        description: 'Could not save the expense. Please try again.',
        variant: 'destructive',
      });
      return null;
    }

    await addAuditEntry('create', data.id, transaction.createdBy,
      `Added expense: ${transaction.description} - S$${amountInSGD.toFixed(2)}`);

    toast({
      title: 'Expense added',
      description: `${transaction.description} has been saved.`,
    });

    return mapDbToTransaction(data as DbTransaction);
  }, [addAuditEntry, toast]);

  const updateTransaction = useCallback(async (
    id: string,
    updates: Partial<Omit<Transaction, 'id' | 'createdAt' | 'amountInSGD'>>,
    performedBy: Participant
  ) => {
    const existingTransaction = transactions.find(t => t.id === id);
    if (!existingTransaction) return null;

    const amountPaid = updates.amountPaid ?? existingTransaction.amountPaid;
    const currency = updates.currency ?? existingTransaction.currency;
    const amountInSGD = convertToSGD(amountPaid, currency);

    const { data, error } = await supabase
      .from('transactions')
      .update({
        sender: updates.sender,
        amount_paid: amountPaid,
        currency: currency,
        amount_in_sgd: amountInSGD,
        receivers: updates.receivers,
        splits: updates.splits as unknown as Json,
        split_type: updates.splitType,
        category: updates.category,
        description: updates.description,
        date: updates.date?.toISOString().split('T')[0],
        is_pre_trip: updates.isPreTrip,
      })
      .eq('id', id)
      .select()
      .single();

    if (error) {
      console.error('Error updating transaction:', error);
      toast({
        title: 'Error updating expense',
        description: 'Could not update the expense. Please try again.',
        variant: 'destructive',
      });
      return null;
    }

    const changes: string[] = [];
    if (updates.description && updates.description !== existingTransaction.description) {
      changes.push(`description: "${existingTransaction.description}" → "${updates.description}"`);
    }
    if (updates.amountPaid && updates.amountPaid !== existingTransaction.amountPaid) {
      changes.push(`amount: S$${existingTransaction.amountInSGD.toFixed(2)} → S$${amountInSGD.toFixed(2)}`);
    }
    if (updates.category && updates.category !== existingTransaction.category) {
      changes.push(`category: ${existingTransaction.category} → ${updates.category}`);
    }
    if (updates.sender && updates.sender !== existingTransaction.sender) {
      changes.push(`payer: ${existingTransaction.sender} → ${updates.sender}`);
    }

    await addAuditEntry('edit', id, performedBy,
      `Edited expense: ${updates.description || existingTransaction.description}${changes.length > 0 ? ` (${changes.join(', ')})` : ''}`);

    toast({
      title: 'Expense updated',
      description: 'The expense has been updated successfully.',
    });

    return mapDbToTransaction(data as DbTransaction);
  }, [transactions, addAuditEntry, toast]);

  const deleteTransaction = useCallback(async (id: string, performedBy: Participant) => {
    const transaction = transactions.find(t => t.id === id);
    
    const { error } = await supabase
      .from('transactions')
      .delete()
      .eq('id', id);

    if (error) {
      console.error('Error deleting transaction:', error);
      toast({
        title: 'Error deleting expense',
        description: 'Could not delete the expense. Please try again.',
        variant: 'destructive',
      });
      return;
    }

    if (transaction) {
      await addAuditEntry('delete', id, performedBy, 
        `Deleted expense: ${transaction.description}`);
    }

    toast({
      title: 'Expense deleted',
      description: 'The expense has been removed.',
    });
  }, [transactions, addAuditEntry, toast]);

  const calculateNetBalances = useCallback((): NetBalance[] => {
    const balances: Record<Participant, number> = {
      'Sai': 0,
      'Kyusik': 0,
      'Ric': 0,
    };

    transactions.forEach(transaction => {
      const { sender, amountInSGD, receivers, splits, splitType, currency } = transaction;

      balances[sender] += amountInSGD;

      if (splitType === 'equal') {
        const perPerson = amountInSGD / receivers.length;
        receivers.forEach(receiver => {
          balances[receiver] -= perPerson;
        });
      } else if (splitType === 'unequal') {
        splits.forEach(split => {
          if (split.amount !== undefined) {
            // Convert split amount to SGD (splits are stored in original currency)
            const splitAmountInSGD = convertToSGD(split.amount, currency);
            balances[split.participant] -= splitAmountInSGD;
          }
        });
      } else if (splitType === 'percentage') {
        splits.forEach(split => {
          if (split.percentage !== undefined) {
            const amount = (amountInSGD * split.percentage) / 100;
            balances[split.participant] -= amount;
          }
        });
      }
    });

    return PARTICIPANTS.map(participant => ({
      participant,
      balance: Number(balances[participant].toFixed(2)),
    }));
  }, [transactions]);

  const calculateMinimizedSettlements = useCallback((): Settlement[] => {
    const balances = calculateNetBalances();
    const settlements: Settlement[] = [];

    const creditors = balances
      .filter(b => b.balance > 0.01)
      .map(b => ({ ...b }))
      .sort((a, b) => b.balance - a.balance);
    
    const debtors = balances
      .filter(b => b.balance < -0.01)
      .map(b => ({ participant: b.participant, balance: Math.abs(b.balance) }))
      .sort((a, b) => b.balance - a.balance);

    let creditorIdx = 0;
    let debtorIdx = 0;

    while (creditorIdx < creditors.length && debtorIdx < debtors.length) {
      const creditor = creditors[creditorIdx];
      const debtor = debtors[debtorIdx];

      const amount = Math.min(creditor.balance, debtor.balance);
      
      if (amount > 0.01) {
        const relevantTransactions = transactions.filter(t =>
          t.sender === creditor.participant && t.receivers.includes(debtor.participant)
        );

        let reason = `Settlement for shared expenses`;
        if (relevantTransactions.length > 0) {
          const topExpenses = relevantTransactions
            .sort((a, b) => b.amountInSGD - a.amountInSGD)
            .slice(0, 2)
            .map(t => t.description)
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

  const generateSettlementNarrative = useCallback((displayCurrency: DisplayCurrency = 'SGD'): string => {
    const settlements = calculateMinimizedSettlements();

    if (settlements.length === 0) {
      return "All debts are settled! The group has no outstanding balances.";
    }

    const parts = settlements.map(s =>
      `${s.from} owes ${s.to} ${formatDisplayCurrency(s.amount, displayCurrency)}`
    );

    if (parts.length === 1) {
      return `The group settlement requires one payment to clear all debts: ${parts[0]}.`;
    }

    const lastPart = parts.pop();
    return `The group settlement requires ${settlements.length} payments to clear all debts: ${parts.join('. ')}. ${lastPart}.`;
  }, [calculateMinimizedSettlements]);

  const getTotalByCategory = useCallback(() => {
    const totals: Record<string, number> = {};
    transactions
      .filter(t => t.category !== 'Payment') // Exclude payments from category breakdown
      .forEach(t => {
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
      .filter(t => t.category !== 'Payment') // Exclude payments from daily breakdown
      .forEach(t => {
        const dateKey = t.date.toISOString().split('T')[0];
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
    // Exclude payments from total spent (payments are transfers, not expenses)
    return transactions
      .filter(t => t.category !== 'Payment')
      .reduce((sum, t) => sum + t.amountInSGD, 0);
  }, [transactions]);

  const exportToCSV = useCallback(() => {
    const headers = ['Date', 'Sender', 'Amount (SGD)', 'Currency', 'Original Amount', 'Category', 'Description', 'Receivers', 'Pre-Trip'];
    const rows = transactions.map(t => [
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

    const csv = [headers.join(','), ...rows.map(r => r.join(','))].join('\n');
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
    isLoading,
    addTransaction,
    updateTransaction,
    deleteTransaction,
    calculateNetBalances,
    calculateMinimizedSettlements,
    generateSettlementNarrative,
    getTotalByCategory,
    getDailyTotals,
    getTotalSpent,
    exportToCSV,
  };
};
