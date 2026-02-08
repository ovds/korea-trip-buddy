import { Filter, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover';
import { Participant, Category, PARTICIPANTS, CATEGORIES } from '@/types/expense';

interface ExpenseFiltersProps {
  selectedCategory: Category | 'all';
  setSelectedCategory: (category: Category | 'all') => void;
  selectedPayer: Participant | 'all';
  setSelectedPayer: (payer: Participant | 'all') => void;
  showPreTrip: boolean | 'all';
  setShowPreTrip: (show: boolean | 'all') => void;
}

export const ExpenseFilters = ({
  selectedCategory,
  setSelectedCategory,
  selectedPayer,
  setSelectedPayer,
  showPreTrip,
  setShowPreTrip,
}: ExpenseFiltersProps) => {
  const activeFilters = [
    selectedCategory !== 'all' ? selectedCategory : null,
    selectedPayer !== 'all' ? selectedPayer : null,
    showPreTrip !== 'all' ? (showPreTrip ? 'Pre-Trip' : 'During Trip') : null,
  ].filter(Boolean);

  const clearFilters = () => {
    setSelectedCategory('all');
    setSelectedPayer('all');
    setShowPreTrip('all');
  };

  return (
    <div className="flex items-center gap-2 mb-4">
      <Popover>
        <PopoverTrigger asChild>
          <Button variant="outline" size="sm" className="gap-2">
            <Filter className="h-4 w-4" />
            Filters
            {activeFilters.length > 0 && (
              <Badge variant="secondary" className="ml-1 px-1.5 py-0.5 text-xs">
                {activeFilters.length}
              </Badge>
            )}
          </Button>
        </PopoverTrigger>
        <PopoverContent className="w-[90vw] sm:w-72 max-w-sm p-4 bg-popover" align="start">
          <div className="space-y-4">
            <h4 className="font-medium text-sm">Filter Expenses</h4>
            
            {/* Category Filter */}
            <div className="space-y-2">
              <label className="text-xs text-muted-foreground">Category</label>
              <Select value={selectedCategory} onValueChange={(v) => setSelectedCategory(v as Category | 'all')}>
                <SelectTrigger className="w-full">
                  <SelectValue placeholder="All categories" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All categories</SelectItem>
                  {CATEGORIES.map(cat => (
                    <SelectItem key={cat} value={cat}>{cat}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {/* Payer Filter */}
            <div className="space-y-2">
              <label className="text-xs text-muted-foreground">Paid by</label>
              <Select value={selectedPayer} onValueChange={(v) => setSelectedPayer(v as Participant | 'all')}>
                <SelectTrigger className="w-full">
                  <SelectValue placeholder="Anyone" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Anyone</SelectItem>
                  {PARTICIPANTS.map(p => (
                    <SelectItem key={p} value={p}>{p}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {/* Pre-Trip Filter */}
            <div className="space-y-2">
              <label className="text-xs text-muted-foreground">Expense Type</label>
              <Select 
                value={showPreTrip === 'all' ? 'all' : showPreTrip ? 'pre' : 'during'} 
                onValueChange={(v) => setShowPreTrip(v === 'all' ? 'all' : v === 'pre')}
              >
                <SelectTrigger className="w-full">
                  <SelectValue placeholder="All expenses" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All expenses</SelectItem>
                  <SelectItem value="pre">Pre-Trip only</SelectItem>
                  <SelectItem value="during">During Trip only</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {activeFilters.length > 0 && (
              <Button variant="ghost" size="sm" className="w-full" onClick={clearFilters}>
                <X className="h-4 w-4 mr-2" />
                Clear all filters
              </Button>
            )}
          </div>
        </PopoverContent>
      </Popover>

      {/* Active filter badges */}
      {activeFilters.length > 0 && (
        <div className="flex flex-wrap gap-1">
          {selectedCategory !== 'all' && (
            <Badge variant="secondary" className="text-xs">
              {selectedCategory}
              <button onClick={() => setSelectedCategory('all')} className="ml-1">
                <X className="h-3 w-3" />
              </button>
            </Badge>
          )}
          {selectedPayer !== 'all' && (
            <Badge variant="secondary" className="text-xs">
              {selectedPayer}
              <button onClick={() => setSelectedPayer('all')} className="ml-1">
                <X className="h-3 w-3" />
              </button>
            </Badge>
          )}
          {showPreTrip !== 'all' && (
            <Badge variant="secondary" className="text-xs">
              {showPreTrip ? 'Pre-Trip' : 'During Trip'}
              <button onClick={() => setShowPreTrip('all')} className="ml-1">
                <X className="h-3 w-3" />
              </button>
            </Badge>
          )}
        </div>
      )}
    </div>
  );
};
