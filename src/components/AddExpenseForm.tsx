import { useState, useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Plus, DollarSign, Calendar, Tag, Users, FileText, Receipt } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { ItemizedBillWizard } from '@/components/itemized';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Checkbox } from '@/components/ui/checkbox';
import { Switch } from '@/components/ui/switch';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  Participant,
  Currency,
  Category,
  SplitType,
  PARTICIPANTS,
  CATEGORIES,
  Transaction,
  Split,
  CURRENCY_SYMBOLS,
  convertToSGD,
  ItemizedSplitData,
} from '@/types/expense';

const formSchema = z.object({
  sender: z.enum(['Sai', 'Kyusik', 'Ric'] as const),
  amountPaid: z.coerce.number().positive('Amount must be positive'),
  currency: z.enum(['SGD', 'USD', 'KRW'] as const),
  category: z.enum(['Accommodation', 'Transport', 'Food & Drink', 'Activities', 'Shopping', 'Other'] as const),
  description: z.string().min(1, 'Description is required').max(200),
  date: z.string(),
  isPreTrip: z.boolean(),
});

type FormValues = z.infer<typeof formSchema>;

interface AddExpenseFormProps {
  onAddTransaction: (transaction: Omit<Transaction, 'id' | 'createdAt' | 'amountInSGD'>) => void;
  onUpdateTransaction?: (id: string, transaction: Omit<Transaction, 'id' | 'createdAt' | 'amountInSGD'>) => void;
  editTransaction?: Transaction | null;
  onEditComplete?: () => void;
  currentUser?: Participant | null;
}

export const AddExpenseForm = ({ onAddTransaction, onUpdateTransaction, editTransaction, onEditComplete, currentUser }: AddExpenseFormProps) => {
  const [isOpen, setIsOpen] = useState(false);
  const [selectedReceivers, setSelectedReceivers] = useState<Participant[]>([...PARTICIPANTS]);
  const [splitType, setSplitType] = useState<SplitType>('equal');
  const [customSplits, setCustomSplits] = useState<Record<Participant, number>>({} as Record<Participant, number>);
  const [itemizedData, setItemizedData] = useState<ItemizedSplitData | null>(null);
  const [showItemizedWizard, setShowItemizedWizard] = useState(false);

  const isEditMode = !!editTransaction;

  const form = useForm<FormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      sender: currentUser || 'Sai',
      amountPaid: 0,
      currency: 'KRW',
      category: 'Food & Drink',
      description: '',
      date: new Date().toISOString().split('T')[0],
      isPreTrip: false,
    },
  });

  // Update sender when currentUser changes (and form is not in edit mode)
  useEffect(() => {
    if (currentUser && !editTransaction) {
      form.setValue('sender', currentUser);
    }
  }, [currentUser, editTransaction, form]);

  // Handle edit mode - populate form when editTransaction changes
  useEffect(() => {
    if (editTransaction) {
      form.reset({
        sender: editTransaction.sender,
        amountPaid: editTransaction.amountPaid,
        currency: editTransaction.currency,
        category: editTransaction.category,
        description: editTransaction.description,
        date: editTransaction.date.toISOString().split('T')[0],
        isPreTrip: editTransaction.isPreTrip,
      });
      setSelectedReceivers(editTransaction.receivers);
      setSplitType(editTransaction.splitType);
      // Load itemized data if this is an itemized transaction
      if (editTransaction.splitType === 'itemized' && editTransaction.itemizedData) {
        setItemizedData(editTransaction.itemizedData);
      } else {
        setItemizedData(null);
      }
      setIsOpen(true);
    }
  }, [editTransaction, form]);

  const watchAmountRaw = form.watch('amountPaid');
  const watchAmount = Number(watchAmountRaw) || 0;
  const watchCurrency = form.watch('currency');

  const toggleReceiver = (participant: Participant) => {
    setSelectedReceivers(prev =>
      prev.includes(participant)
        ? prev.filter(p => p !== participant)
        : [...prev, participant]
    );
  };

  const selectAllReceivers = () => setSelectedReceivers([...PARTICIPANTS]);
  const clearReceivers = () => setSelectedReceivers([]);

  const handleSubmit = (values: FormValues) => {
    if (selectedReceivers.length === 0) {
      return;
    }

    let splits: Split[] = [];
    let finalAmount = values.amountPaid;

    // Store splits in original currency - conversion to USD handled by store
    if (splitType === 'equal') {
      const perPerson = values.amountPaid / selectedReceivers.length;
      splits = selectedReceivers.map(p => ({
        participant: p,
        amount: Number(perPerson.toFixed(2)),
      }));
    } else if (splitType === 'unequal') {
      splits = Object.entries(customSplits)
        .filter(([p]) => selectedReceivers.includes(p as Participant))
        .map(([participant, amount]) => ({
          participant: participant as Participant,
          amount: Number(amount.toFixed(2)),
        }));
    } else if (splitType === 'percentage') {
      splits = Object.entries(customSplits)
        .filter(([p]) => selectedReceivers.includes(p as Participant))
        .map(([participant, percentage]) => ({
          participant: participant as Participant,
          percentage,
          amount: Number((values.amountPaid * percentage / 100).toFixed(2)),
        }));
    } else if (splitType === 'itemized' && itemizedData) {
      // Use pre-calculated splits from wizard
      splits = selectedReceivers.map(p => {
        const personSplit = itemizedData.items.reduce((total, item) => {
          const assignees = item.assignedTo && item.assignedTo.length > 0
            ? item.assignedTo.filter(a => selectedReceivers.includes(a))
            : selectedReceivers;
          if (assignees.includes(p)) {
            return total + item.price / assignees.length;
          }
          return total;
        }, 0);

        // Add proportional tax
        const taxShare = itemizedData.subtotal > 0
          ? (itemizedData.taxAmount * personSplit) / itemizedData.subtotal
          : 0;

        return {
          participant: p,
          amount: Number((personSplit + taxShare).toFixed(2)),
        };
      });
      finalAmount = itemizedData.total;
    }

    const transactionData: Omit<Transaction, 'id' | 'createdAt' | 'amountInSGD'> = {
      sender: values.sender,
      amountPaid: finalAmount,
      currency: values.currency,
      receivers: selectedReceivers,
      splits,
      splitType,
      category: values.category,
      description: values.description,
      date: new Date(values.date),
      isPreTrip: values.isPreTrip,
      createdBy: currentUser || values.sender,
      ...(splitType === 'itemized' && itemizedData ? { itemizedData } : {}),
    };

    if (isEditMode && editTransaction && onUpdateTransaction) {
      onUpdateTransaction(editTransaction.id, transactionData);
    } else {
      onAddTransaction(transactionData);
    }

    handleClose();
  };

  const handleClose = () => {
    form.reset();
    setSelectedReceivers([...PARTICIPANTS]);
    setSplitType('equal');
    setCustomSplits({} as Record<Participant, number>);
    setItemizedData(null);
    setIsOpen(false);
    if (onEditComplete) {
      onEditComplete();
    }
  };

  const handleSplitTypeChange = (value: string) => {
    const newSplitType = value as SplitType;
    setSplitType(newSplitType);
    // Clear itemized data if switching away from itemized
    if (newSplitType !== 'itemized') {
      setItemizedData(null);
    }
  };

  const currencySymbol = CURRENCY_SYMBOLS[watchCurrency] || '$';

  return (
    <Dialog open={isOpen} onOpenChange={(open) => {
      if (!open) {
        handleClose();
      } else {
        setIsOpen(true);
      }
    }}>
      {!isEditMode && (
        <DialogTrigger asChild>
          <Button size="lg" className="fixed bottom-6 right-6 h-14 w-14 rounded-full shadow-lg z-50">
            <Plus className="h-6 w-6" />
          </Button>
        </DialogTrigger>
      )}
      <DialogContent className="w-[95vw] max-w-lg max-h-[85vh] sm:max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="text-xl font-semibold">{isEditMode ? 'Edit Expense' : 'Add Expense'}</DialogTitle>
        </DialogHeader>

        <Form {...form}>
          <form onSubmit={form.handleSubmit(handleSubmit)} className="space-y-6">
            {/* Sender */}
            <FormField
              control={form.control}
              name="sender"
              render={({ field }) => (
                <FormItem>
                  <FormLabel className="flex items-center gap-2">
                    <Users className="h-4 w-4" />
                    Who Paid?
                  </FormLabel>
                  <Select onValueChange={field.onChange} defaultValue={field.value}>
                    <FormControl>
                      <SelectTrigger>
                        <SelectValue placeholder="Select payer" />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      {PARTICIPANTS.map(p => (
                        <SelectItem key={p} value={p}>{p}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )}
            />

            {/* Amount and Currency */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-end">
              <FormField
                control={form.control}
                name="amountPaid"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel className="flex items-center gap-2">
                      <span className="text-sm font-medium">{currencySymbol}</span>
                      Amount
                    </FormLabel>
                    <FormControl>
                      <Input
                        type="number"
                        step="0.01"
                        placeholder="0.00"
                        {...field}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="currency"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Currency</FormLabel>
                    <Select onValueChange={field.onChange} defaultValue={field.value}>
                      <FormControl>
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        <SelectItem value="KRW">KRW (₩)</SelectItem>
                        <SelectItem value="USD">USD ($)</SelectItem>
                        <SelectItem value="SGD">SGD (S$)</SelectItem>
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            {watchAmount > 0 && watchCurrency !== 'SGD' && (
              <p className="text-sm text-muted-foreground">
                ≈ ${convertToSGD(watchAmount, watchCurrency).toFixed(2)} SGD
              </p>
            )}

            {/* Category */}
            <FormField
              control={form.control}
              name="category"
              render={({ field }) => (
                <FormItem>
                  <FormLabel className="flex items-center gap-2">
                    <Tag className="h-4 w-4" />
                    Category
                  </FormLabel>
                  <Select onValueChange={field.onChange} defaultValue={field.value}>
                    <FormControl>
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      {CATEGORIES.map(c => (
                        <SelectItem key={c} value={c}>{c}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )}
            />

            {/* Description */}
            <FormField
              control={form.control}
              name="description"
              render={({ field }) => (
                <FormItem>
                  <FormLabel className="flex items-center gap-2">
                    <FileText className="h-4 w-4" />
                    Description
                  </FormLabel>
                  <FormControl>
                    <Textarea
                      placeholder="What was this expense for?"
                      className="resize-none"
                      {...field}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            {/* Date */}
            <FormField
              control={form.control}
              name="date"
              render={({ field }) => (
                <FormItem>
                  <FormLabel className="flex items-center gap-2">
                    <Calendar className="h-4 w-4" />
                    Date
                  </FormLabel>
                  <FormControl>
                    <Input type="date" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            {/* Pre-Trip Toggle */}
            <FormField
              control={form.control}
              name="isPreTrip"
              render={({ field }) => (
                <FormItem className="flex items-center justify-between">
                  <FormLabel>Pre-Trip Expense</FormLabel>
                  <FormControl>
                    <Switch
                      checked={field.value}
                      onCheckedChange={field.onChange}
                    />
                  </FormControl>
                </FormItem>
              )}
            />

            {/* Receivers */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <Label>Split Between</Label>
                <div className="flex gap-3 sm:gap-2">
                  <Button type="button" variant="ghost" size="sm" onClick={selectAllReceivers}>
                    All
                  </Button>
                  <Button type="button" variant="ghost" size="sm" onClick={clearReceivers}>
                    None
                  </Button>
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {PARTICIPANTS.map(p => (
                  <label
                    key={p}
                    className={`flex items-center gap-3 p-3 min-h-[44px] border cursor-pointer transition-colors ${
                      selectedReceivers.includes(p)
                        ? 'bg-primary/10 border-primary'
                        : 'bg-card border-border hover:bg-muted/50'
                    }`}
                  >
                    <Checkbox
                      checked={selectedReceivers.includes(p)}
                      onCheckedChange={() => toggleReceiver(p)}
                    />
                    <span className="font-medium">{p}</span>
                  </label>
                ))}
              </div>
              {selectedReceivers.length === 0 && (
                <p className="text-sm text-destructive">Select at least one person</p>
              )}
            </div>

            {/* Split Type */}
            <div className="space-y-3">
              <Label>Split Type</Label>
              <Tabs value={splitType} onValueChange={handleSplitTypeChange}>
                <TabsList className="grid grid-cols-4">
                  <TabsTrigger value="equal">Equal</TabsTrigger>
                  <TabsTrigger value="unequal">Unequal</TabsTrigger>
                  <TabsTrigger value="percentage">Percentage</TabsTrigger>
                  <TabsTrigger value="itemized">Itemized</TabsTrigger>
                </TabsList>

                <TabsContent value="equal" className="mt-3">
                  {selectedReceivers.length > 0 && watchAmount > 0 && (
                    <p className="text-sm text-muted-foreground">
                      Each person pays: {currencySymbol}
                      {(watchAmount / selectedReceivers.length).toFixed(2)}
                    </p>
                  )}
                </TabsContent>

                <TabsContent value="unequal" className="mt-3 space-y-2">
                  {selectedReceivers.map(p => (
                    <div key={p} className="flex items-center gap-3">
                      <span className="w-24 font-medium">{p}</span>
                      <Input
                        type="number"
                        step="0.01"
                        placeholder="0.00"
                        value={customSplits[p] || ''}
                        onChange={(e) => setCustomSplits(prev => ({
                          ...prev,
                          [p]: parseFloat(e.target.value) || 0
                        }))}
                        className="flex-1"
                      />
                    </div>
                  ))}
                </TabsContent>

                <TabsContent value="percentage" className="mt-3 space-y-2">
                  {selectedReceivers.map(p => (
                    <div key={p} className="flex items-center gap-3">
                      <span className="w-24 font-medium">{p}</span>
                      <Input
                        type="number"
                        min="0"
                        max="100"
                        placeholder="0"
                        value={customSplits[p] || ''}
                        onChange={(e) => setCustomSplits(prev => ({
                          ...prev,
                          [p]: parseFloat(e.target.value) || 0
                        }))}
                        className="flex-1"
                      />
                      <span className="text-muted-foreground">%</span>
                    </div>
                  ))}
                </TabsContent>

                <TabsContent value="itemized" className="mt-3">
                  <div className="space-y-3">
                    {itemizedData ? (
                      <div className="p-4 border rounded-lg bg-muted/30">
                        <div className="flex items-center justify-between mb-2">
                          <span className="font-medium flex items-center gap-2">
                            <Receipt className="h-4 w-4" />
                            {itemizedData.items.length} items
                          </span>
                          <span className="font-semibold">
                            {currencySymbol}{itemizedData.total.toFixed(2)}
                          </span>
                        </div>
                        <p className="text-sm text-muted-foreground mb-3">
                          {itemizedData.taxConfig.mode === 'exclusive' && itemizedData.taxAmount > 0
                            ? `Includes ${currencySymbol}${itemizedData.taxAmount.toFixed(2)} tax`
                            : 'Tax inclusive'}
                        </p>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => setShowItemizedWizard(true)}
                        >
                          Edit Items
                        </Button>
                      </div>
                    ) : (
                      <div className="text-center py-6 border border-dashed rounded-lg">
                        <Receipt className="h-8 w-8 mx-auto mb-2 text-muted-foreground" />
                        <p className="text-sm text-muted-foreground mb-3">
                          Enter bill items and assign them to people
                        </p>
                        <Button
                          type="button"
                          variant="outline"
                          onClick={() => setShowItemizedWizard(true)}
                          disabled={selectedReceivers.length === 0}
                        >
                          Enter Bill Items
                        </Button>
                      </div>
                    )}
                  </div>
                </TabsContent>
              </Tabs>
            </div>

            <Button
              type="submit"
              className="w-full"
              size="lg"
              disabled={selectedReceivers.length === 0 || (splitType === 'itemized' && !itemizedData)}
            >
              {isEditMode ? 'Save Changes' : 'Add Expense'}
            </Button>
          </form>
        </Form>

        {/* Itemized Bill Wizard */}
        <ItemizedBillWizard
          open={showItemizedWizard}
          onOpenChange={setShowItemizedWizard}
          receivers={selectedReceivers}
          currency={watchCurrency}
          initialData={itemizedData || undefined}
          onComplete={({ itemizedData: data, total }) => {
            setItemizedData(data);
            form.setValue('amountPaid', total);
          }}
        />
      </DialogContent>
    </Dialog>
  );
};
