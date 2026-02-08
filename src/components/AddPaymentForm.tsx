import { useState, useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Banknote, DollarSign, Calendar, ArrowRight } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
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
import {
  Participant,
  PARTICIPANTS,
  Transaction,
  CURRENCY_SYMBOLS,
  convertToSGD,
} from '@/types/expense';

const formSchema = z.object({
  from: z.enum(['Sai', 'Kyusik', 'Ric'] as const),
  to: z.enum(['Sai', 'Kyusik', 'Ric'] as const),
  amount: z.coerce.number().positive('Amount must be positive'),
  currency: z.enum(['SGD', 'USD', 'KRW'] as const),
  date: z.string(),
}).refine((data) => data.from !== data.to, {
  message: "Payer and receiver must be different",
  path: ["to"],
});

type FormValues = z.infer<typeof formSchema>;

interface AddPaymentFormProps {
  onAddPayment: (transaction: Omit<Transaction, 'id' | 'createdAt' | 'amountInSGD'>) => void;
  currentUser?: Participant | null;
}

export const AddPaymentForm = ({ onAddPayment, currentUser }: AddPaymentFormProps) => {
  const [isOpen, setIsOpen] = useState(false);

  // Get a default "to" that's different from currentUser
  const getDefaultTo = (): Participant => {
    const others = PARTICIPANTS.filter(p => p !== currentUser);
    return others[0] || 'Kyusik';
  };

  const form = useForm<FormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      from: currentUser || 'Sai',
      to: getDefaultTo(),
      amount: 0,
      currency: 'KRW',
      date: new Date().toISOString().split('T')[0],
    },
  });

  // Update "from" when currentUser changes
  useEffect(() => {
    if (currentUser) {
      form.setValue('from', currentUser);
      // Also update "to" if it's the same as currentUser
      const currentTo = form.getValues('to');
      if (currentTo === currentUser) {
        const others = PARTICIPANTS.filter(p => p !== currentUser);
        if (others.length > 0) {
          form.setValue('to', others[0]);
        }
      }
    }
  }, [currentUser, form]);

  const watchAmount = Number(form.watch('amount')) || 0;
  const watchCurrency = form.watch('currency');
  const watchFrom = form.watch('from');
  const watchTo = form.watch('to');

  const currencySymbol = CURRENCY_SYMBOLS[watchCurrency] || '$';

  const handleSubmit = (values: FormValues) => {
    onAddPayment({
      sender: values.from,
      amountPaid: values.amount,
      currency: values.currency,
      receivers: [values.to],
      splits: [{
        participant: values.to,
        amount: values.amount, // Store in original currency, conversion handled by store
      }],
      splitType: 'equal',
      category: 'Payment',
      description: `Payment from ${values.from} to ${values.to}`,
      date: new Date(values.date),
      isPreTrip: false,
      createdBy: currentUser || values.from,
    });

    form.reset();
    setIsOpen(false);
  };

  return (
    <Dialog open={isOpen} onOpenChange={setIsOpen}>
      <DialogTrigger asChild>
        <Button variant="outline" className="gap-2">
          <Banknote className="h-4 w-4" />
          Record Payment
        </Button>
      </DialogTrigger>
      <DialogContent className="w-[95vw] max-w-md max-h-[85vh] sm:max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="text-xl font-semibold">Record Direct Payment</DialogTitle>
        </DialogHeader>

        <Form {...form}>
          <form onSubmit={form.handleSubmit(handleSubmit)} className="space-y-6">
            {/* From */}
            <FormField
              control={form.control}
              name="from"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Who is paying?</FormLabel>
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

            {/* Arrow indicator */}
            <div className="flex justify-center">
              <ArrowRight className="h-6 w-6 text-muted-foreground rotate-90" />
            </div>

            {/* To */}
            <FormField
              control={form.control}
              name="to"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Who is receiving?</FormLabel>
                  <Select onValueChange={field.onChange} defaultValue={field.value}>
                    <FormControl>
                      <SelectTrigger>
                        <SelectValue placeholder="Select receiver" />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      {PARTICIPANTS.filter(p => p !== watchFrom).map(p => (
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
                name="amount"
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

            {/* Summary */}
            {watchAmount > 0 && watchFrom !== watchTo && (
              <div className="bg-muted/50 p-4 rounded-lg">
                <p className="text-sm text-center">
                  <span className="font-semibold">{watchFrom}</span>
                  {' pays '}
                  <span className="font-semibold">{watchTo}</span>
                  {' '}
                  <span className="font-bold">
                    {currencySymbol}{watchAmount.toFixed(2)}
                  </span>
                </p>
              </div>
            )}

            <Button
              type="submit"
              className="w-full"
              size="lg"
              disabled={watchFrom === watchTo}
            >
              Record Payment
            </Button>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
};
