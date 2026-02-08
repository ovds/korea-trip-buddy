import { format } from 'date-fns';
import { Trash2, Pencil, Plane, Home, Utensils, MapPin, ShoppingBag, MoreHorizontal, Banknote, Receipt } from 'lucide-react';
import { Transaction, DisplayCurrency, formatDisplayCurrency, getParticipantInitials, CURRENCY_SYMBOLS, Currency } from '@/types/expense';
import { Button } from '@/components/ui/button';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/components/ui/alert-dialog';
import { Badge } from '@/components/ui/badge';

interface TransactionListProps {
  transactions: Transaction[];
  onDeleteTransaction: (id: string) => void;
  onEditTransaction: (transaction: Transaction) => void;
  displayCurrency: DisplayCurrency;
}

const getCategoryIcon = (category: string) => {
  switch (category) {
    case 'Accommodation':
      return <Home className="h-4 w-4" />;
    case 'Transport':
      return <Plane className="h-4 w-4" />;
    case 'Food & Drink':
      return <Utensils className="h-4 w-4" />;
    case 'Activities':
      return <MapPin className="h-4 w-4" />;
    case 'Shopping':
      return <ShoppingBag className="h-4 w-4" />;
    case 'Payment':
      return <Banknote className="h-4 w-4" />;
    default:
      return <MoreHorizontal className="h-4 w-4" />;
  }
};

const getCategoryColor = (category: string) => {
  switch (category) {
    case 'Accommodation':
      return 'bg-chart-1/20 text-foreground border-chart-1/30';
    case 'Transport':
      return 'bg-chart-2/20 text-foreground border-chart-2/30';
    case 'Food & Drink':
      return 'bg-chart-3/20 text-foreground border-chart-3/30';
    case 'Activities':
      return 'bg-chart-4/20 text-foreground border-chart-4/30';
    case 'Shopping':
      return 'bg-chart-5/20 text-foreground border-chart-5/30';
    case 'Payment':
      return 'bg-green-600/20 text-green-700 border-green-600/30';
    default:
      return 'bg-muted text-muted-foreground';
  }
};

export const TransactionList = ({ transactions, onDeleteTransaction, onEditTransaction, displayCurrency }: TransactionListProps) => {
  if (transactions.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-16 text-center">
        <div className="w-16 h-16 bg-muted flex items-center justify-center mb-4">
          <Utensils className="h-8 w-8 text-muted-foreground" />
        </div>
        <h3 className="text-lg font-semibold mb-2">No Expenses Yet</h3>
        <p className="text-muted-foreground max-w-sm">
          Start tracking your trip expenses by tapping the + button below.
        </p>
      </div>
    );
  }

  // Group transactions by date
  const groupedTransactions = transactions.reduce((groups, transaction) => {
    const dateKey = format(transaction.date, 'yyyy-MM-dd');
    if (!groups[dateKey]) {
      groups[dateKey] = [];
    }
    groups[dateKey].push(transaction);
    return groups;
  }, {} as Record<string, Transaction[]>);

  const sortedDates = Object.keys(groupedTransactions).sort((a, b) => b.localeCompare(a));

  return (
    <div className="space-y-6">
      {sortedDates.map(dateKey => {
        const dateTransactions = groupedTransactions[dateKey];
        const dayTotalSGD = dateTransactions.reduce((sum, t) => sum + t.amountInSGD, 0);

        return (
          <div key={dateKey}>
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide">
                {format(new Date(dateKey), 'EEEE, MMM d')}
              </h3>
              <span className="text-sm font-medium">{formatDisplayCurrency(dayTotalSGD, displayCurrency)}</span>
            </div>

            <div className="space-y-2">
              {dateTransactions.map(transaction => (
                <div
                  key={transaction.id}
                  className="bg-card border border-border p-4 transition-all hover:shadow-sm"
                >
                  <div className="flex items-start gap-3">
                    {/* Payer Avatar */}
                    <div className="w-10 h-10 bg-primary flex items-center justify-center flex-shrink-0">
                      <span className="text-primary-foreground font-semibold text-sm">
                        {getParticipantInitials(transaction.sender)}
                      </span>
                    </div>

                    {/* Content */}
                    <div className="flex-1 min-w-0">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <p className="font-medium truncate">{transaction.description}</p>
                          <p className="text-sm text-muted-foreground">
                            {transaction.sender} paid
                          </p>
                        </div>
                        <div className="text-right flex-shrink-0">
                          <p className="font-semibold">{formatDisplayCurrency(transaction.amountInSGD, displayCurrency)}</p>
                          <p className="text-xs text-muted-foreground">
                            {CURRENCY_SYMBOLS[transaction.currency as Currency] || '$'}{transaction.currency === 'KRW' ? Math.round(transaction.amountPaid).toLocaleString() : transaction.amountPaid.toFixed(2)} paid
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center justify-between mt-3">
                        <div className="flex items-center gap-2 flex-wrap">
                          <Badge variant="outline" className={getCategoryColor(transaction.category)}>
                            {getCategoryIcon(transaction.category)}
                            <span className="ml-1">{transaction.category}</span>
                          </Badge>
                          {transaction.isPreTrip && (
                            <Badge variant="secondary">Pre-Trip</Badge>
                          )}
                          {transaction.splitType === 'itemized' && (
                            <Badge variant="outline" className="bg-purple-500/10 text-purple-700 border-purple-500/30">
                              <Receipt className="h-3 w-3 mr-1" />
                              Itemized
                            </Badge>
                          )}
                        </div>

                        <div className="flex items-center gap-1">
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8 text-muted-foreground hover:text-primary"
                            onClick={() => onEditTransaction(transaction)}
                          >
                            <Pencil className="h-4 w-4" />
                          </Button>
                          <AlertDialog>
                            <AlertDialogTrigger asChild>
                              <Button variant="ghost" size="icon" className="h-8 w-8 text-muted-foreground hover:text-destructive">
                                <Trash2 className="h-4 w-4" />
                              </Button>
                            </AlertDialogTrigger>
                            <AlertDialogContent>
                              <AlertDialogHeader>
                                <AlertDialogTitle>Delete Expense</AlertDialogTitle>
                                <AlertDialogDescription>
                                  Are you sure you want to delete "{transaction.description}"? This action cannot be undone.
                                </AlertDialogDescription>
                              </AlertDialogHeader>
                              <AlertDialogFooter>
                                <AlertDialogCancel>Cancel</AlertDialogCancel>
                                <AlertDialogAction
                                  onClick={() => onDeleteTransaction(transaction.id)}
                                  className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                                >
                                  Delete
                                </AlertDialogAction>
                              </AlertDialogFooter>
                            </AlertDialogContent>
                          </AlertDialog>
                        </div>
                      </div>

                      {/* Receivers */}
                      <div className="flex items-center gap-1 mt-2">
                        <span className="text-xs text-muted-foreground">Split with:</span>
                        <div className="flex -space-x-1">
                          {transaction.receivers.slice(0, 5).map(receiver => (
                            <div
                              key={receiver}
                              className="w-6 h-6 bg-secondary border-2 border-card flex items-center justify-center"
                              title={receiver}
                            >
                              <span className="text-[10px] font-medium text-secondary-foreground">
                                {getParticipantInitials(receiver)}
                              </span>
                            </div>
                          ))}
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        );
      })}
    </div>
  );
};
