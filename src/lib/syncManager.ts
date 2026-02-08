import { supabase } from '@/integrations/supabase/client';
import { db, OfflineTransaction, offlineToAuditLog } from './db';
import { getPendingMutations, dequeueMutation, incrementRetryCount, SyncQueueItem } from './syncQueue';
import { Participant, Currency, Split, ItemizedSplitData } from '@/types/expense';
import { Json } from '@/integrations/supabase/types';

const MAX_RETRIES = 5;

export type SyncState = 'idle' | 'syncing' | 'error' | 'offline';

type SyncListener = (state: SyncState, pendingCount: number) => void;
const listeners: Set<SyncListener> = new Set();

let currentState: SyncState = 'idle';
let currentPendingCount = 0;

export function subscribeSyncState(listener: SyncListener): () => void {
  listeners.add(listener);
  // Immediately call with current state
  listener(currentState, currentPendingCount);
  return () => listeners.delete(listener);
}

function notifyListeners(state: SyncState, pendingCount: number): void {
  currentState = state;
  currentPendingCount = pendingCount;
  listeners.forEach((l) => l(state, pendingCount));
}

export function getSyncState(): { state: SyncState; pendingCount: number } {
  return { state: currentState, pendingCount: currentPendingCount };
}

export async function syncToRemote(): Promise<void> {
  if (!navigator.onLine) {
    const count = await db.syncQueue.count();
    notifyListeners('offline', count);
    return;
  }

  const pending = await getPendingMutations();
  if (pending.length === 0) {
    notifyListeners('idle', 0);
    return;
  }

  notifyListeners('syncing', pending.length);

  let successCount = 0;
  for (const item of pending) {
    if (item.retryCount >= MAX_RETRIES) {
      console.error(`Mutation ${item.id} exceeded max retries, removing`);
      await dequeueMutation(item.id);
      continue;
    }

    try {
      await processMutation(item);
      await dequeueMutation(item.id);
      successCount++;
    } catch (error) {
      console.error(`Sync failed for ${item.id}:`, error);
      await incrementRetryCount(item.id);
    }
  }

  const remaining = await db.syncQueue.count();
  notifyListeners(remaining > 0 ? 'error' : 'idle', remaining);
}

async function processMutation(item: SyncQueueItem): Promise<void> {
  switch (item.type) {
    case 'create':
      await handleCreate(item);
      break;
    case 'update':
      await handleUpdate(item);
      break;
    case 'delete':
      await handleDelete(item);
      break;
  }
}

async function handleCreate(item: SyncQueueItem): Promise<void> {
  const payload = item.payload;
  const tempId = payload._tempId as string | undefined;

  // Remove internal fields before sending to Supabase
  const { _tempId, ...dbPayload } = payload;

  const { error, data } = await supabase
    .from(item.table)
    .insert(dbPayload)
    .select()
    .single();

  if (error) throw error;

  // Update local record with server-assigned ID
  if (item.table === 'transactions' && tempId) {
    const localRecord = await db.transactions.get(tempId);
    if (localRecord) {
      // Delete the temp record and add with real ID
      await db.transactions.delete(tempId);
      await db.transactions.put({
        ...localRecord,
        id: data.id,
        _syncStatus: 'synced',
        _tempId: undefined,
      });
    }
  }
}

async function handleUpdate(item: SyncQueueItem): Promise<void> {
  const { id, ...updates } = item.payload as { id: string; [key: string]: unknown };

  // Remove any internal fields
  const cleanUpdates = Object.fromEntries(
    Object.entries(updates).filter(([key]) => !key.startsWith('_'))
  );

  const { error } = await supabase.from(item.table).update(cleanUpdates).eq('id', id);

  if (error) throw error;

  if (item.table === 'transactions') {
    await db.transactions.update(id, { _syncStatus: 'synced' });
  }
}

async function handleDelete(item: SyncQueueItem): Promise<void> {
  const { id } = item.payload as { id: string };

  const { error } = await supabase.from(item.table).delete().eq('id', id);

  // Ignore "not found" errors - record may already be deleted on server
  if (error && error.code !== 'PGRST116') throw error;
}

// Map database row to OfflineTransaction
interface DbTransaction {
  id: string;
  sender: string;
  amount_paid: number;
  currency: string;
  amount_in_sgd: number;
  receivers: string[];
  splits: Json;
  split_type: string;
  category: string;
  description: string;
  date: string;
  is_pre_trip: boolean;
  created_by: string;
  created_at: string;
  updated_at: string;
  itemized_data?: Json;
}

function mapDbToOfflineTransaction(dbRow: DbTransaction): OfflineTransaction {
  return {
    id: dbRow.id,
    sender: dbRow.sender as Participant,
    amountPaid: dbRow.amount_paid,
    currency: dbRow.currency as Currency,
    amountInSGD: dbRow.amount_in_sgd,
    receivers: dbRow.receivers as Participant[],
    splits: (dbRow.splits as unknown as Split[]) || [],
    splitType: dbRow.split_type as 'equal' | 'unequal' | 'percentage' | 'itemized',
    category: dbRow.category as OfflineTransaction['category'],
    description: dbRow.description,
    date: dbRow.date,
    isPreTrip: dbRow.is_pre_trip,
    createdBy: dbRow.created_by as Participant,
    createdAt: dbRow.created_at,
    _syncStatus: 'synced',
    _localUpdatedAt: new Date(dbRow.updated_at).getTime(),
    _remoteUpdatedAt: new Date(dbRow.updated_at).getTime(),
    ...(dbRow.itemized_data ? { itemizedData: dbRow.itemized_data as unknown as ItemizedSplitData } : {}),
  };
}

interface DbAuditLog {
  id: string;
  action: string;
  transaction_id: string | null;
  performed_by: string;
  details: string;
  timestamp: string;
}

function mapDbToOfflineAuditLog(db: DbAuditLog) {
  return {
    id: db.id,
    action: db.action as 'create' | 'edit' | 'delete',
    transactionId: db.transaction_id || '',
    performedBy: db.performed_by as Participant,
    details: db.details,
    timestamp: db.timestamp,
    _syncStatus: 'synced' as const,
  };
}

export async function syncFromRemote(): Promise<void> {
  if (!navigator.onLine) return;

  try {
    const [transactionsRes, auditRes] = await Promise.all([
      supabase.from('transactions').select('*').order('created_at', { ascending: false }),
      supabase
        .from('audit_log')
        .select('*')
        .order('timestamp', { ascending: false })
        .limit(100),
    ]);

    if (transactionsRes.error) throw transactionsRes.error;
    if (auditRes.error) throw auditRes.error;

    if (transactionsRes.data) {
      await mergeRemoteTransactions(transactionsRes.data as DbTransaction[]);
    }

    if (auditRes.data) {
      // Clear and replace audit log (it's append-only on server)
      const mapped = (auditRes.data as DbAuditLog[]).map(mapDbToOfflineAuditLog);
      await db.auditLog.clear();
      await db.auditLog.bulkPut(mapped);
    }
  } catch (error) {
    console.error('Sync from remote failed:', error);
  }
}

async function mergeRemoteTransactions(remote: DbTransaction[]): Promise<void> {
  // Get all pending local transactions (not yet synced)
  const pending = await db.transactions.where('_syncStatus').equals('pending').toArray();
  const pendingIds = new Set(pending.map((t) => t.id));
  const pendingTempIds = new Set(pending.map((t) => t._tempId).filter(Boolean));

  // Upsert remote transactions (except pending ones)
  for (const r of remote) {
    if (!pendingIds.has(r.id)) {
      await db.transactions.put(mapDbToOfflineTransaction(r));
    }
  }

  // Handle deleted records: remove synced records not in remote
  const remoteIds = new Set(remote.map((r) => r.id));
  const local = await db.transactions.toArray();

  for (const l of local) {
    // Only delete if it was synced and no longer exists on server
    // Don't delete pending records or records with temp IDs
    if (l._syncStatus === 'synced' && !remoteIds.has(l.id) && !l._tempId) {
      await db.transactions.delete(l.id);
    }
  }
}

// Manual sync trigger
export async function fullSync(): Promise<void> {
  if (!navigator.onLine) {
    notifyListeners('offline', await db.syncQueue.count());
    return;
  }

  notifyListeners('syncing', await db.syncQueue.count());

  try {
    // First pull from remote
    await syncFromRemote();
    // Then push local changes
    await syncToRemote();
  } catch (error) {
    console.error('Full sync failed:', error);
    notifyListeners('error', await db.syncQueue.count());
  }
}
