import { ArrowRight, CheckCircle2, AlertCircle } from 'lucide-react';
import { Settlement, NetBalance, DisplayCurrency, formatDisplayCurrency, getParticipantInitials } from '@/types/expense';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';

interface SettlementViewProps {
  settlements: Settlement[];
  netBalances: NetBalance[];
  narrative: string;
  totalSpent: number;
  displayCurrency: DisplayCurrency;
}

export const SettlementView = ({ settlements, netBalances, narrative, totalSpent, displayCurrency }: SettlementViewProps) => {
  const netCheck = netBalances.reduce((sum, b) => sum + b.balance, 0);
  const isBalanced = Math.abs(netCheck) < 0.01;

  return (
    <div className="space-y-6">
      {/* Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <Card>
          <CardContent className="pt-6">
            <p className="text-sm text-muted-foreground mb-1">Total Trip Spent</p>
            <p className="text-xl sm:text-2xl font-bold">{formatDisplayCurrency(totalSpent, displayCurrency)}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <p className="text-sm text-muted-foreground mb-1">Net Balance Check</p>
            <div className="flex items-center gap-2">
              {isBalanced ? (
                <>
                  <CheckCircle2 className="h-5 w-5 text-green-600" />
                  <span className="text-base sm:text-lg font-semibold text-green-600">Balanced</span>
                </>
              ) : (
                <>
                  <AlertCircle className="h-5 w-5 text-destructive" />
                  <span className="text-base sm:text-lg font-semibold text-destructive">${netCheck.toFixed(2)}</span>
                </>
              )}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Narrative */}
      <Card className="bg-primary/5 border-primary/20">
        <CardContent className="pt-6">
          <p className="text-lg font-medium leading-relaxed">{narrative}</p>
        </CardContent>
      </Card>

      {/* Net Balances */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Individual Balances</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          {netBalances.map(({ participant, balance }) => (
            <div
              key={participant}
              className="flex items-center justify-between p-3 bg-muted/30"
            >
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 bg-primary flex items-center justify-center">
                  <span className="text-primary-foreground font-semibold">
                    {getParticipantInitials(participant)}
                  </span>
                </div>
                <span className="font-medium">{participant}</span>
              </div>
              <div className="flex items-center gap-2">
                <Badge
                  variant={balance > 0 ? 'default' : balance < 0 ? 'destructive' : 'secondary'}
                >
                  {balance > 0 ? 'Gets back' : balance < 0 ? 'Owes' : 'Settled'}
                </Badge>
                <span className={`font-semibold ${
                  balance > 0 ? 'text-green-600' : balance < 0 ? 'text-destructive' : ''
                }`}>
                  {balance !== 0 ? formatDisplayCurrency(Math.abs(balance), displayCurrency) : '-'}
                </span>
              </div>
            </div>
          ))}
        </CardContent>
      </Card>

      {/* Settlement Payments */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Settlement Payments</CardTitle>
        </CardHeader>
        <CardContent>
          {settlements.length === 0 ? (
            <div className="text-center py-8">
              <CheckCircle2 className="h-12 w-12 text-green-600 mx-auto mb-3" />
              <p className="text-lg font-medium">All Settled Up!</p>
              <p className="text-muted-foreground">No payments needed.</p>
            </div>
          ) : (
            <div className="space-y-4">
              {settlements.map((settlement, idx) => (
                <div key={idx} className="border border-border p-4 space-y-3 overflow-hidden">
                  {/* Mobile-friendly stacked layout */}
                  <div className="flex flex-col gap-3">
                    {/* From person */}
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 bg-destructive/10 flex items-center justify-center flex-shrink-0 rounded-lg">
                        <span className="text-destructive font-semibold">
                          {getParticipantInitials(settlement.from)}
                        </span>
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="font-medium truncate">{settlement.from}</p>
                        <p className="text-xs text-muted-foreground">pays</p>
                      </div>
                    </div>

                    {/* Amount */}
                    <div className="flex items-center justify-center gap-2 py-2">
                      <ArrowRight className="h-4 w-4 text-muted-foreground rotate-90" />
                      <span className="text-2xl font-bold">{formatDisplayCurrency(settlement.amount, displayCurrency)}</span>
                      <ArrowRight className="h-4 w-4 text-muted-foreground rotate-90" />
                    </div>

                    {/* To person */}
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 bg-green-600/10 flex items-center justify-center flex-shrink-0 rounded-lg">
                        <span className="text-green-600 font-semibold">
                          {getParticipantInitials(settlement.to)}
                        </span>
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="font-medium truncate">{settlement.to}</p>
                        <p className="text-xs text-muted-foreground">receives</p>
                      </div>
                    </div>
                  </div>

                  <div className="bg-muted/30 p-3 rounded-lg">
                    <p className="text-sm text-muted-foreground break-words">
                      <span className="font-medium">Reason:</span> {settlement.reason}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
};
