import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, PieChart, Pie, Cell, LineChart, Line } from 'recharts';
import { Download, TrendingUp, Calendar, Tag, Users } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { DisplayCurrency, formatDisplayCurrency, Participant, getParticipantHexColor } from '@/types/expense';

interface AnalyticsDashboardProps {
  categoryTotals: { category: string; total: number }[];
  dailyTotals: { date: string; total: number }[];
  paymentsByPerson: { participant: Participant; total: number }[];
  totalSpent: number;
  transactionCount: number;
  onExport: () => void;
  displayCurrency: DisplayCurrency;
}

const COLORS = [
  'hsl(var(--chart-1))',
  'hsl(var(--chart-2))',
  'hsl(var(--chart-3))',
  'hsl(var(--chart-4))',
  'hsl(var(--chart-5))',
  'hsl(var(--muted))',
];

export const AnalyticsDashboard = ({
  categoryTotals,
  dailyTotals,
  paymentsByPerson,
  totalSpent,
  transactionCount,
  onExport,
  displayCurrency,
}: AnalyticsDashboardProps) => {
  const avgPerTransaction = transactionCount > 0 ? totalSpent / transactionCount : 0;
  const avgPerDay = dailyTotals.length > 0 ? totalSpent / dailyTotals.length : 0;

  return (
    <div className="space-y-6">
      {/* Stats Overview */}
      <div className="grid grid-cols-2 gap-3 sm:gap-4">
        <Card>
          <CardContent className="pt-4 sm:pt-6">
            <div className="flex items-center gap-2 text-muted-foreground mb-1">
              <TrendingUp className="h-4 w-4" />
              <span className="text-xs sm:text-sm">Total Spent</span>
            </div>
            <p className="text-lg sm:text-2xl font-bold">{formatDisplayCurrency(totalSpent, displayCurrency)}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4 sm:pt-6">
            <div className="flex items-center gap-2 text-muted-foreground mb-1">
              <Tag className="h-4 w-4" />
              <span className="text-xs sm:text-sm">Transactions</span>
            </div>
            <p className="text-lg sm:text-2xl font-bold">{transactionCount}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4 sm:pt-6">
            <div className="flex items-center gap-2 text-muted-foreground mb-1">
              <Calendar className="h-4 w-4" />
              <span className="text-xs sm:text-sm">Avg/Day</span>
            </div>
            <p className="text-lg sm:text-2xl font-bold">{formatDisplayCurrency(avgPerDay, displayCurrency)}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4 sm:pt-6">
            <div className="flex items-center gap-2 text-muted-foreground mb-1">
              <TrendingUp className="h-4 w-4" />
              <span className="text-xs sm:text-sm">Avg/Transaction</span>
            </div>
            <p className="text-lg sm:text-2xl font-bold">{formatDisplayCurrency(avgPerTransaction, displayCurrency)}</p>
          </CardContent>
        </Card>
      </div>

      {/* Spending by Category */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Spending by Category</CardTitle>
        </CardHeader>
        <CardContent>
          {categoryTotals.length === 0 ? (
            <p className="text-center text-muted-foreground py-8">No data to display</p>
          ) : (
            <div className="h-48 sm:h-64">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={categoryTotals}
                    dataKey="total"
                    nameKey="category"
                    cx="50%"
                    cy="50%"
                    outerRadius={80}
                    label={({ category, percent }) => `${category} ${(percent * 100).toFixed(0)}%`}
                  >
                    {categoryTotals.map((_, index) => (
                      <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip
                    formatter={(value: number) => formatDisplayCurrency(value, displayCurrency)}
                    contentStyle={{
                      backgroundColor: 'hsl(var(--card))',
                      border: '1px solid hsl(var(--border))',
                      borderRadius: '0',
                    }}
                  />
                </PieChart>
              </ResponsiveContainer>
            </div>
          )}

          {/* Category Legend */}
          <div className="grid grid-cols-2 gap-2 mt-4">
            {categoryTotals.map((item, index) => (
              <div key={item.category} className="flex items-center justify-between p-2 bg-muted/30">
                <div className="flex items-center gap-2">
                  <div
                    className="w-3 h-3"
                    style={{ backgroundColor: COLORS[index % COLORS.length] }}
                  />
                  <span className="text-sm">{item.category}</span>
                </div>
                <span className="text-sm font-medium">{formatDisplayCurrency(item.total, displayCurrency)}</span>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Daily Spending */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Daily Spending</CardTitle>
        </CardHeader>
        <CardContent>
          {dailyTotals.length === 0 ? (
            <p className="text-center text-muted-foreground py-8">No data to display</p>
          ) : (
            <div className="h-48 sm:h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={dailyTotals}>
                  <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                  <XAxis
                    dataKey="date"
                    tick={{ fontSize: 12 }}
                    tickFormatter={(value) => {
                      const date = new Date(value);
                      return `${date.getMonth() + 1}/${date.getDate()}`;
                    }}
                  />
                  <YAxis
                    tick={{ fontSize: 12 }}
                    tickFormatter={(value) => `$${value}`}
                  />
                  <Tooltip
                    formatter={(value: number) => [formatDisplayCurrency(value, displayCurrency), 'Spent']}
                    labelFormatter={(label) => new Date(label).toLocaleDateString()}
                    contentStyle={{
                      backgroundColor: 'hsl(var(--card))',
                      border: '1px solid hsl(var(--border))',
                      borderRadius: '0',
                    }}
                  />
                  <Bar dataKey="total" fill="hsl(var(--primary))" />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Payments by Person */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg flex items-center gap-2">
            <Users className="h-5 w-5" />
            Total Paid by Person
          </CardTitle>
        </CardHeader>
        <CardContent>
          {paymentsByPerson.every(p => p.total === 0) ? (
            <p className="text-center text-muted-foreground py-8">No data to display</p>
          ) : (
            <>
              <div className="h-48 sm:h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={paymentsByPerson} layout="vertical">
                    <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                    <XAxis
                      type="number"
                      tick={{ fontSize: 12 }}
                      tickFormatter={(value) => formatDisplayCurrency(value, displayCurrency)}
                    />
                    <YAxis
                      type="category"
                      dataKey="participant"
                      tick={{ fontSize: 12 }}
                      width={70}
                    />
                    <Tooltip
                      formatter={(value: number) => [formatDisplayCurrency(value, displayCurrency), 'Paid']}
                      contentStyle={{
                        backgroundColor: 'hsl(var(--card))',
                        border: '1px solid hsl(var(--border))',
                        borderRadius: '0',
                      }}
                    />
                    <Bar
                      dataKey="total"
                      fill="hsl(var(--primary))"
                      radius={[0, 4, 4, 0]}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>

              {/* Person Legend */}
              <div className="grid grid-cols-1 gap-2 mt-4">
                {paymentsByPerson
                  .slice()
                  .sort((a, b) => b.total - a.total)
                  .map((item) => (
                    <div key={item.participant} className="flex items-center justify-between p-2 bg-muted/30">
                      <div className="flex items-center gap-2">
                        <div
                          className="w-3 h-3 rounded-full"
                          style={{ backgroundColor: getParticipantHexColor(item.participant) }}
                        />
                        <span className="text-sm">{item.participant}</span>
                      </div>
                      <span className="text-sm font-medium">{formatDisplayCurrency(item.total, displayCurrency)}</span>
                    </div>
                  ))}
              </div>
            </>
          )}
        </CardContent>
      </Card>

      {/* Export Button */}
      <Button onClick={onExport} variant="outline" className="w-full" size="lg">
        <Download className="h-4 w-4 mr-2" />
        Export to CSV
      </Button>
    </div>
  );
};
