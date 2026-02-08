# Austria Trip Expense Tracker

A real-time collaborative expense tracking app for group trips. Built for tracking shared expenses among trip participants with multi-currency support and smart debt minimization.

## Features

- **Progressive Web App (PWA)**: Install on mobile or desktop, works offline
- **Offline-First**: Add expenses offline, auto-syncs when back online
- **User Identity**: Select your identity on first visit, tracks who adds/edits expenses
- **Real-time Collaboration**: All changes sync instantly across devices via Supabase Realtime
- **Multi-Currency Support**: Enter expenses in EUR or SGD, view in EUR/SGD/INR
- **Smart Settlements**: Greedy algorithm minimizes the number of payments needed to settle debts
- **Expense Splitting**: Equal, unequal, or percentage-based splits among participants
- **Direct Payments**: Record cash payments between participants to settle debts
- **Filtering**: Filter expenses by category, payer, or pre-trip/during-trip
- **Analytics**: Charts showing spending by category and over time
- **CSV Export**: Download all expense data for offline analysis
- **Audit Log**: Complete history of all changes for accountability
- **Mobile-First Design**: Responsive UI optimized for phones

## Tech Stack

- **Frontend**: React 18, TypeScript, Vite
- **Styling**: Tailwind CSS, shadcn-ui (Radix primitives)
- **Backend**: Supabase (PostgreSQL, Realtime)
- **Offline Storage**: Dexie.js (IndexedDB wrapper)
- **PWA**: vite-plugin-pwa with Workbox
- **Forms**: React Hook Form + Zod validation
- **Charts**: Recharts

## Getting Started

### Prerequisites

- Node.js 18+ and npm
- Supabase project with the required tables

### Installation

```bash
# Clone the repository
git clone <YOUR_GIT_URL>
cd austria-trip-buddy

# Install dependencies
npm install

# Set up environment variables
cp .env.example .env
# Edit .env with your Supabase credentials

# Start the development server
npm run dev
```

### Environment Variables

Create a `.env` file with:

```
VITE_SUPABASE_URL=your_supabase_url
VITE_SUPABASE_PUBLISHABLE_KEY=your_supabase_anon_key
VITE_SUPABASE_PROJECT_ID=your_project_id
```

## Database Setup

The app requires two Supabase tables:

### transactions
```sql
create table transactions (
  id uuid primary key default gen_random_uuid(),
  sender text not null,
  amount_paid numeric not null,
  currency text not null default 'EUR',
  amount_in_eur numeric not null,
  receivers text[] not null,
  splits jsonb not null default '[]',
  split_type text not null default 'equal',
  category text not null,
  description text not null,
  date date not null,
  is_pre_trip boolean not null default false,
  created_by text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
```

### audit_log
```sql
create table audit_log (
  id uuid primary key default gen_random_uuid(),
  action text not null,
  transaction_id uuid references transactions(id),
  performed_by text not null,
  details text not null,
  timestamp timestamptz not null default now()
);
```

Enable Realtime on both tables in Supabase dashboard.

## Available Scripts

```bash
npm run dev      # Start development server
npm run build    # Production build
npm run lint     # Run ESLint
npm run preview  # Preview production build
```

## Project Structure

```
src/
├── components/
│   ├── ui/              # shadcn-ui primitives
│   ├── AddExpenseForm   # Expense creation/editing
│   ├── AddPaymentForm   # Direct payment recording
│   ├── TransactionList  # Expense list with actions
│   ├── SettlementView   # Balances and settlements
│   ├── AnalyticsDashboard # Charts and export
│   ├── AuditLog         # Change history
│   ├── ExpenseFilters   # Filter controls
│   ├── CurrencySelector # Display currency picker
│   ├── UserBadge        # Current user indicator
│   ├── UserIdentityModal # Identity selection
│   └── SyncStatusIndicator # Sync state display
├── contexts/
│   └── UserIdentityContext # User identity state
├── hooks/
│   ├── useOfflineStore  # Offline-first state (primary)
│   └── useExpenseStore  # Legacy online-only state
├── lib/
│   ├── db               # Dexie IndexedDB schema
│   ├── syncQueue        # Mutation queue
│   └── syncManager      # Sync orchestration
├── services/
│   └── storage          # localStorage abstraction
├── integrations/
│   └── supabase/        # Database client
├── pages/
│   └── Index            # Main app page
└── types/
    └── expense          # TypeScript definitions
public/
├── manifest.json        # PWA manifest
└── icons/               # PWA icons (192x192, 512x512)
```

## Currency Handling

- **Input**: EUR (Euro) or SGD (Singapore Dollar)
- **Storage**: All amounts normalized to EUR
- **Display**: Choose EUR, SGD, or INR for viewing
- **Exchange Rate**: 1 SGD = 0.66 EUR (configurable in `src/types/expense.ts`)

## Offline Support

The app works fully offline:
- **IndexedDB Storage**: All data stored locally using Dexie.js
- **Sync Queue**: Mutations are queued when offline
- **Auto-Sync**: Automatically syncs when connection is restored
- **Conflict Resolution**: Last-write-wins strategy for concurrent edits
- **Sync Status**: Visual indicator shows sync state and pending count

## PWA Installation

The app can be installed as a Progressive Web App:
- **Desktop**: Click the install icon in the browser address bar
- **Mobile**: Use "Add to Home Screen" from the browser menu
- **Updates**: Automatic update prompts when new version is available

## License

Private project for personal use.
