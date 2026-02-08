import { useState, useMemo } from 'react';
import { Helmet } from 'react-helmet-async';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Receipt, Scale, BarChart3, History, Mountain, Loader2 } from 'lucide-react';
import { useOfflineStore } from '@/hooks/useOfflineStore';
import { useUserIdentity } from '@/contexts/UserIdentityContext';
import { AddExpenseForm } from '@/components/AddExpenseForm';
import { AddPaymentForm } from '@/components/AddPaymentForm';
import { TransactionList } from '@/components/TransactionList';
import { SettlementView } from '@/components/SettlementView';
import { AnalyticsDashboard } from '@/components/AnalyticsDashboard';
import { AuditLog } from '@/components/AuditLog';
import { ExpenseFilters } from '@/components/ExpenseFilters';
import { CurrencySelector } from '@/components/CurrencySelector';
import { UserBadge } from '@/components/UserBadge';
import { SyncStatusIndicator } from '@/components/SyncStatusIndicator';
import {
  DisplayCurrency,
  Participant,
  Category,
  Transaction,
} from '@/types/expense';

const Index = () => {
  const [activeTab, setActiveTab] = useState('expenses');
  const [displayCurrency, setDisplayCurrency] = useState<DisplayCurrency>('SGD');
  const [selectedCategory, setSelectedCategory] = useState<Category | 'all'>('all');
  const [selectedPayer, setSelectedPayer] = useState<Participant | 'all'>('all');
  const [showPreTrip, setShowPreTrip] = useState<boolean | 'all'>('all');
  const [editingTransaction, setEditingTransaction] = useState<Transaction | null>(null);

  const { currentUser } = useUserIdentity();

  const {
    transactions,
    auditLog,
    isLoading,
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
    triggerSync,
  } = useOfflineStore();

  // Filter transactions
  const filteredTransactions = useMemo(() => {
    return transactions.filter(t => {
      if (selectedCategory !== 'all' && t.category !== selectedCategory) return false;
      if (selectedPayer !== 'all' && t.sender !== selectedPayer) return false;
      if (showPreTrip !== 'all' && t.isPreTrip !== showPreTrip) return false;
      return true;
    });
  }, [transactions, selectedCategory, selectedPayer, showPreTrip]);

  const netBalances = calculateNetBalances();
  const settlements = calculateMinimizedSettlements();
  const narrative = generateSettlementNarrative(displayCurrency);
  const categoryTotals = getTotalByCategory();
  const dailyTotals = getDailyTotals();
  const totalSpent = getTotalSpent();
  const paymentsByPerson = getPaymentsByPerson();

  // Calculate total in SGD for display (exclude payments - they're transfers, not expenses)
  const totalInSGD = useMemo(() => {
    return transactions
      .filter(t => t.category !== 'Payment')
      .reduce((sum, t) => sum + t.amountInSGD, 0);
  }, [transactions]);

  if (isLoading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="flex flex-col items-center gap-3">
          <Loader2 className="h-8 w-8 animate-spin text-primary" />
          <p className="text-muted-foreground">Loading expenses...</p>
        </div>
      </div>
    );
  }

  return (
    <>
      <Helmet>
        <title>Korea Trip Expense Tracker</title>
        <meta name="description" content="Track and settle shared expenses for your Korea trip with multi-currency support and smart debt minimization." />
      </Helmet>

      <div className="min-h-screen bg-background">
        {/* Header */}
        <header className="bg-card border-b border-border sticky top-0 z-40">
          <div className="container max-w-lg mx-auto px-3 py-2">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <div className="w-8 h-8 bg-primary flex items-center justify-center rounded-lg shrink-0">
                  <Mountain className="h-4 w-4 text-primary-foreground" />
                </div>
                <div className="min-w-0">
                  <h1 className="text-xs sm:text-sm font-bold truncate">Korea Trip</h1>
                  <p className="text-[10px] text-muted-foreground hidden sm:block">Expense Tracker</p>
                </div>
              </div>
              <div className="flex items-center gap-1 sm:gap-2 shrink-0">
                <SyncStatusIndicator
                  syncState={syncState}
                  pendingCount={pendingCount}
                  onManualSync={triggerSync}
                />
                <UserBadge />
                <CurrencySelector
                  displayCurrency={displayCurrency}
                  setDisplayCurrency={setDisplayCurrency}
                />
              </div>
            </div>
          </div>
        </header>

        {/* Main Content */}
        <main className="container max-w-lg mx-auto px-4 py-6 pb-24">
          <Tabs value={activeTab} onValueChange={setActiveTab}>
            <TabsList className="grid grid-cols-4 w-full mb-6 h-auto p-1">
              <TabsTrigger value="expenses" className="flex flex-col items-center gap-0.5 py-3 px-2 sm:py-2 sm:px-1 text-center min-w-0">
                <Receipt className="h-5 w-5 sm:h-4 sm:w-4 shrink-0" />
                <span className="text-xs sm:text-[10px] leading-tight truncate w-full">Expenses</span>
              </TabsTrigger>
              <TabsTrigger value="settle" className="flex flex-col items-center gap-0.5 py-3 px-2 sm:py-2 sm:px-1 text-center min-w-0">
                <Scale className="h-5 w-5 sm:h-4 sm:w-4 shrink-0" />
                <span className="text-xs sm:text-[10px] leading-tight truncate w-full">Settle</span>
              </TabsTrigger>
              <TabsTrigger value="analytics" className="flex flex-col items-center gap-0.5 py-3 px-2 sm:py-2 sm:px-1 text-center min-w-0">
                <BarChart3 className="h-5 w-5 sm:h-4 sm:w-4 shrink-0" />
                <span className="text-xs sm:text-[10px] leading-tight truncate w-full">Stats</span>
              </TabsTrigger>
              <TabsTrigger value="history" className="flex flex-col items-center gap-0.5 py-3 px-2 sm:py-2 sm:px-1 text-center min-w-0">
                <History className="h-5 w-5 sm:h-4 sm:w-4 shrink-0" />
                <span className="text-xs sm:text-[10px] leading-tight truncate w-full">History</span>
              </TabsTrigger>
            </TabsList>

            <TabsContent value="expenses">
              <ExpenseFilters
                selectedCategory={selectedCategory}
                setSelectedCategory={setSelectedCategory}
                selectedPayer={selectedPayer}
                setSelectedPayer={setSelectedPayer}
                showPreTrip={showPreTrip}
                setShowPreTrip={setShowPreTrip}
              />
              <TransactionList
                transactions={filteredTransactions}
                onDeleteTransaction={(id) => currentUser && deleteTransaction(id, currentUser)}
                onEditTransaction={(transaction) => setEditingTransaction(transaction)}
                displayCurrency={displayCurrency}
              />
            </TabsContent>

            <TabsContent value="settle">
              <div className="mb-4">
                <AddPaymentForm
                  onAddPayment={addTransaction}
                  currentUser={currentUser}
                />
              </div>
              <SettlementView
                settlements={settlements}
                netBalances={netBalances}
                narrative={narrative}
                totalSpent={totalInSGD}
                displayCurrency={displayCurrency}
              />
            </TabsContent>

            <TabsContent value="analytics">
              <AnalyticsDashboard
                categoryTotals={categoryTotals}
                dailyTotals={dailyTotals}
                paymentsByPerson={paymentsByPerson}
                totalSpent={totalInSGD}
                transactionCount={transactions.length}
                onExport={exportToCSV}
                displayCurrency={displayCurrency}
              />
            </TabsContent>

            <TabsContent value="history">
              <AuditLog entries={auditLog} />
            </TabsContent>
          </Tabs>
        </main>

        {/* Floating Add Button */}
        <AddExpenseForm
          onAddTransaction={addTransaction}
          onUpdateTransaction={(id, data) => currentUser && updateTransaction(id, data, currentUser)}
          editTransaction={editingTransaction}
          onEditComplete={() => setEditingTransaction(null)}
          currentUser={currentUser}
        />
      </div>
    </>
  );
};

export default Index;
