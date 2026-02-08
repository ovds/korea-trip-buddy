import { useState, useEffect } from 'react';
import { subscribeSyncState, SyncState } from '@/lib/syncManager';

export function useSyncStatus(): { syncState: SyncState; pendingCount: number } {
  const [syncState, setSyncState] = useState<SyncState>('idle');
  const [pendingCount, setPendingCount] = useState(0);

  useEffect(() => {
    const unsubscribe = subscribeSyncState((state, count) => {
      setSyncState(state);
      setPendingCount(count);
    });

    return unsubscribe;
  }, []);

  return { syncState, pendingCount };
}
