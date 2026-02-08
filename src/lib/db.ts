import Dexie, { Table } from 'dexie';
import { Transaction, AuditLogEntry, Participant, Currency, Category, SplitType, Split, ItemizedSplitData } from '@/types/expense';

// Extended types for offline support
export interface OfflineTransaction {
  id: string;
  sender: Participant;
  amountPaid: number;
  currency: Currency;
  amountInSGD: number;
  receivers: Participant[];
  splits: Split[];
  splitType: SplitType;
  category: Category;
  description: string;
  date: string; // ISO date string for IndexedDB compatibility
  isPreTrip: boolean;
  createdAt: string; // ISO string
  createdBy: Participant;
  itemizedData?: ItemizedSplitData; // Only when splitType === 'itemized'
  // Sync metadata
  _syncStatus: 'synced' | 'pending' | 'conflict';
  _localUpdatedAt: number;
  _remoteUpdatedAt?: number;
  _tempId?: string;
}

export interface OfflineAuditLog {
  id: string;
  action: 'create' | 'edit' | 'delete';
  transactionId: string;
  performedBy: Participant;
  details: string;
  timestamp: string; // ISO string
  _syncStatus: 'synced' | 'pending';
}

export interface SyncQueueItem {
  id: string;
  type: 'create' | 'update' | 'delete';
  table: 'transactions' | 'audit_log';
  payload: Record<string, unknown>;
  timestamp: number;
  retryCount: number;
}

export interface SyncMeta {
  key: string;
  value: string | number | boolean;
}

class ExpenseDatabase extends Dexie {
  transactions!: Table<OfflineTransaction, string>;
  auditLog!: Table<OfflineAuditLog, string>;
  syncQueue!: Table<SyncQueueItem, string>;
  syncMeta!: Table<SyncMeta, string>;

  constructor() {
    super('KoreaTripDB');

    // Version 1: Initial schema
    this.version(1).stores({
      transactions: 'id, sender, date, category, _syncStatus, _localUpdatedAt',
      auditLog: 'id, transactionId, timestamp, _syncStatus',
      syncQueue: 'id, type, table, timestamp',
      syncMeta: 'key',
    });

    // Version 2: Add createdAt index for sorting
    this.version(2).stores({
      transactions: 'id, sender, date, category, createdAt, _syncStatus, _localUpdatedAt',
      auditLog: 'id, transactionId, timestamp, _syncStatus',
      syncQueue: 'id, type, table, timestamp',
      syncMeta: 'key',
    });
  }
}

export const db = new ExpenseDatabase();

// Helper to initialize database
export async function initializeDatabase(): Promise<void> {
  await db.open();
}

// Helper to clear database (for debugging)
export async function clearDatabase(): Promise<void> {
  await db.transactions.clear();
  await db.auditLog.clear();
  await db.syncQueue.clear();
  await db.syncMeta.clear();
}

// Convert OfflineTransaction to Transaction for UI
export function offlineToTransaction(offline: OfflineTransaction): Transaction {
  return {
    id: offline.id,
    sender: offline.sender,
    amountPaid: offline.amountPaid,
    currency: offline.currency,
    amountInSGD: offline.amountInSGD,
    receivers: offline.receivers,
    splits: offline.splits,
    splitType: offline.splitType,
    category: offline.category,
    description: offline.description,
    date: new Date(offline.date),
    isPreTrip: offline.isPreTrip,
    createdAt: new Date(offline.createdAt),
    createdBy: offline.createdBy,
    ...(offline.itemizedData ? { itemizedData: offline.itemizedData } : {}),
  };
}

// Convert Transaction to OfflineTransaction for storage
export function transactionToOffline(
  transaction: Transaction,
  syncStatus: 'synced' | 'pending' | 'conflict' = 'synced',
  tempId?: string
): OfflineTransaction {
  return {
    id: transaction.id,
    sender: transaction.sender,
    amountPaid: transaction.amountPaid,
    currency: transaction.currency,
    amountInSGD: transaction.amountInSGD,
    receivers: transaction.receivers,
    splits: transaction.splits,
    splitType: transaction.splitType,
    category: transaction.category,
    description: transaction.description,
    date: transaction.date.toISOString(),
    isPreTrip: transaction.isPreTrip,
    createdAt: transaction.createdAt.toISOString(),
    createdBy: transaction.createdBy,
    _syncStatus: syncStatus,
    _localUpdatedAt: Date.now(),
    _tempId: tempId,
    ...(transaction.itemizedData ? { itemizedData: transaction.itemizedData } : {}),
  };
}

// Convert OfflineAuditLog to AuditLogEntry for UI
export function offlineToAuditLog(offline: OfflineAuditLog): AuditLogEntry {
  return {
    id: offline.id,
    action: offline.action,
    transactionId: offline.transactionId,
    performedBy: offline.performedBy,
    details: offline.details,
    timestamp: new Date(offline.timestamp),
  };
}
