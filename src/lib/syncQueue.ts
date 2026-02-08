import { db, SyncQueueItem } from './db';
import { v4 as uuidv4 } from 'uuid';

export interface QueuedMutation {
  type: 'create' | 'update' | 'delete';
  table: 'transactions' | 'audit_log';
  payload: Record<string, unknown>;
}

export async function enqueueMutation(mutation: QueuedMutation): Promise<string> {
  const item: SyncQueueItem = {
    id: uuidv4(),
    type: mutation.type,
    table: mutation.table,
    payload: mutation.payload,
    timestamp: Date.now(),
    retryCount: 0,
  };

  await db.syncQueue.add(item);
  return item.id;
}

export async function dequeueMutation(id: string): Promise<void> {
  await db.syncQueue.delete(id);
}

export async function getPendingMutations(): Promise<SyncQueueItem[]> {
  return db.syncQueue.orderBy('timestamp').toArray();
}

export async function incrementRetryCount(id: string): Promise<void> {
  const item = await db.syncQueue.get(id);
  if (item) {
    await db.syncQueue.update(id, { retryCount: item.retryCount + 1 });
  }
}

export async function getQueueLength(): Promise<number> {
  return db.syncQueue.count();
}

export async function clearQueue(): Promise<void> {
  await db.syncQueue.clear();
}
