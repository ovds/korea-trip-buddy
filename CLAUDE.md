# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Development Commands

```bash
npm run dev      # Start development server (port 8080)
npm run build    # Production build
npm run lint     # Run ESLint
npm run preview  # Preview production build
```

## Tech Stack

- **Frontend**: React 18, TypeScript, Vite
- **Styling**: Tailwind CSS, shadcn-ui (Radix primitives)
- **Backend**: Supabase (PostgreSQL, Realtime)
- **Offline Storage**: Dexie.js (IndexedDB wrapper)
- **PWA**: vite-plugin-pwa with Workbox
- **Forms**: React Hook Form + Zod validation
- **Charts**: Recharts
- **Routing**: React Router DOM
- **SEO**: React Helmet Async

## Architecture Overview

This is an expense tracking app for group trips with real-time collaboration via Supabase. It tracks shared expenses among 7 participants: Sai, Varsaah, Jayden, Naomi, Sayli, Prabha, Daniel (`PARTICIPANTS` in `src/types/expense.ts` is the single source of truth).

### Single-Page Tab Navigation

All functionality lives in `src/pages/Index.tsx` with four tabs:
- **Expenses**: Add/filter/delete transactions with floating action button
- **Settle**: Balance calculations, payment recording, and settlement flows
- **Stats**: Charts and analytics with CSV export
- **History**: Audit log of all changes

### State Management

**Offline-First Architecture**: `src/hooks/useOfflineStore.ts` is the primary state hook:
- Uses Dexie.js for IndexedDB storage (offline-first)
- `useLiveQuery` for reactive data from IndexedDB
- Sync queue for pending mutations when offline
- Automatic sync on reconnection with last-write-wins conflict resolution
- Contains all calculation logic (balances, settlements, aggregations)

**Legacy**: `src/hooks/useExpenseStore.ts` contains the original online-only implementation (kept for reference)

### User Identity System

Users select their identity on first app load:
- `src/contexts/UserIdentityContext.tsx` - React Context for identity management
- `src/services/storage.ts` - localStorage abstraction layer
- `src/components/UserIdentityModal.tsx` - Modal for identity selection (required on first visit)
- `src/components/UserBadge.tsx` - Header badge showing current user (click to change)

Identity is used for:
- `createdBy` field when adding expenses
- `performedBy` field in audit log entries
- Default "Who Paid?" selection in expense forms

### Database Schema

Two Supabase tables with realtime enabled:
- **transactions**: Expense records with multi-participant splits (JSONB), amounts stored in SGD
- **audit_log**: Immutable change history for compliance

RLS policies are permissive (no auth required) - designed for closed group use.

### Offline Database (IndexedDB)

`src/lib/db.ts` defines the local schema with Dexie:
- **transactions**: Mirror of Supabase with sync metadata (`_syncStatus`, `_localUpdatedAt`, `_tempId`)
- **auditLog**: Local audit entries
- **syncQueue**: Pending mutations to sync with remote

Sync status values: `'synced' | 'pending' | 'conflict'`

### Currency System

- **Input currencies**: SGD (Singapore Dollar), USD (US Dollar), KRW (South Korean Won)
- **Base currency**: SGD - all amounts normalized to SGD for storage and calculations
- **Display currencies**: SGD, USD, KRW (user selects via header dropdown)
- **Exchange rates**: Live rates loaded by `src/lib/exchangeRates.ts` (open.er-api.com, cached 12h in localStorage), falling back to `FALLBACK_SGD_TO_CURRENCY` in `src/types/expense.ts`
  - `amountInSGD` is locked at the rate used when the expense was saved; balances derive split shares from it (`shareInSGD`), so they never drift with rates
- **Conversion functions**: `convertToSGD()`, `convertSGDToDisplay()`, `formatDisplayCurrency()`
- Splits are stored in original currency, converted during balance calculations

### Key Type Definitions

`src/types/expense.ts` contains:
- `Participant`: Union type derived from `PARTICIPANTS` (7 trip members)
- `Currency`: Input currencies (SGD, USD, KRW)
- `DisplayCurrency`: View currencies (SGD, USD, KRW)
- `Category`: Expense categories including special 'Payment' type
- `Transaction`, `Settlement`, `AuditLogEntry`, `NetBalance` interfaces
- Currency conversion utilities and participant color mappings

### Expense Categories

Standard categories: Accommodation, Transport, Food & Drink, Activities, Shopping, Other

Special category: **Payment** - for direct settlements between participants (excluded from totals/stats)

### Expense Split Modes

Four split types stored in `splits` JSONB field:
- `equal`: Divide evenly among receivers
- `unequal`: Specific amounts per person
- `percentage`: Percentage-based splits
- `itemized`: Per-item bill splitting with tax handling

### Payment Recording

`src/components/AddPaymentForm.tsx` handles direct payments between participants:
- Creates a special 'Payment' category transaction
- Payer sends money to a single receiver
- Used for settling debts between trip members
- Excluded from spending totals and analytics

### Expense Filtering

`src/components/ExpenseFilters.tsx` provides filtering by:
- Category (all categories or specific)
- Payer (all participants or specific)
- Expense type (Pre-Trip, During Trip, or All)

### Settlement Algorithm

`calculateMinimizedSettlements()` uses a greedy algorithm to minimize payment count by matching largest debts with largest credits. Settlement cards show payment reasons based on top shared expenses.

### Key Components

- `AddExpenseForm.tsx`: Floating button + dialog for creating/editing expenses
- `AddPaymentForm.tsx`: Dialog for recording direct payments
- `TransactionList.tsx`: Displays filtered expenses with edit/delete
- `SettlementView.tsx`: Balances, settlement cards, and narrative
- `AnalyticsDashboard.tsx`: Charts and CSV export
- `AuditLog.tsx`: History of all changes
- `ExpenseFilters.tsx`: Filter popover with badges
- `CurrencySelector.tsx`: Display currency dropdown in header
- `UserBadge.tsx`: Current user indicator with change option
- `UserIdentityModal.tsx`: Identity selection dialog
- `SyncStatusIndicator.tsx`: Sync state and pending count display

## Environment Variables

```
VITE_SUPABASE_URL
VITE_SUPABASE_PUBLISHABLE_KEY
VITE_SUPABASE_PROJECT_ID
```

## File Structure Notes

- `src/components/ui/` - shadcn-ui primitives (don't modify directly)
- `src/integrations/supabase/` - Client setup and generated types
- `src/types/expense.ts` - All type definitions and utilities
- `src/hooks/useOfflineStore.ts` - Offline-first state management (primary)
- `src/hooks/useExpenseStore.ts` - Legacy online-only implementation
- `src/lib/db.ts` - Dexie IndexedDB schema
- `src/lib/syncQueue.ts` - Mutation queue management
- `src/lib/syncManager.ts` - Sync orchestration between local and remote
- `src/contexts/UserIdentityContext.tsx` - User identity state
- `src/services/storage.ts` - localStorage abstraction
- `public/manifest.json` - PWA manifest

### PWA Configuration

- `vite.config.ts` includes VitePWA plugin with Workbox
- Auto-generates service worker with precaching
- Caches Supabase API responses (NetworkFirst strategy)
- App is installable on mobile and desktop
- Automatic update prompts when new version available
