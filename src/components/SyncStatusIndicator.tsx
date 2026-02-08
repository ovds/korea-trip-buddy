import { Cloud, CloudOff, Loader2, AlertCircle, RefreshCw } from 'lucide-react';
import { SyncState } from '@/lib/syncManager';
import { Button } from '@/components/ui/button';
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@/components/ui/tooltip';

interface Props {
  syncState: SyncState;
  pendingCount: number;
  onManualSync?: () => void;
}

export function SyncStatusIndicator({ syncState, pendingCount, onManualSync }: Props) {
  const iconClass = 'h-3.5 w-3.5';

  const getContent = () => {
    switch (syncState) {
      case 'syncing':
        return (
          <div className="flex items-center gap-1.5 text-blue-600">
            <Loader2 className={`${iconClass} animate-spin`} />
            <span className="text-[10px] hidden sm:inline">Syncing</span>
            {pendingCount > 0 && (
              <span className="text-[10px] bg-blue-100 px-1 rounded">{pendingCount}</span>
            )}
          </div>
        );
      case 'offline':
        return (
          <div className="flex items-center gap-1.5 text-amber-600">
            <CloudOff className={iconClass} />
            <span className="text-[10px] hidden sm:inline">Offline</span>
            {pendingCount > 0 && (
              <span className="text-[10px] bg-amber-100 px-1 rounded">{pendingCount}</span>
            )}
          </div>
        );
      case 'error':
        return (
          <div className="flex items-center gap-1.5 text-red-600">
            <AlertCircle className={iconClass} />
            <span className="text-[10px] hidden sm:inline">Error</span>
            {pendingCount > 0 && (
              <span className="text-[10px] bg-red-100 px-1 rounded">{pendingCount}</span>
            )}
          </div>
        );
      default:
        return (
          <div className="flex items-center gap-1.5 text-green-600">
            <Cloud className={iconClass} />
            <span className="text-[10px] hidden sm:inline">Synced</span>
          </div>
        );
    }
  };

  const getTooltipText = () => {
    switch (syncState) {
      case 'syncing':
        return `Syncing ${pendingCount} change${pendingCount !== 1 ? 's' : ''}...`;
      case 'offline':
        return `Offline. ${pendingCount} change${pendingCount !== 1 ? 's' : ''} pending.`;
      case 'error':
        return `Sync error. ${pendingCount} change${pendingCount !== 1 ? 's' : ''} couldn't sync.`;
      default:
        return 'All changes synced';
    }
  };

  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Button
          variant="ghost"
          size="sm"
          className="h-7 px-2 gap-1"
          onClick={onManualSync}
          disabled={syncState === 'syncing'}
        >
          {getContent()}
          {syncState !== 'syncing' && syncState !== 'idle' && onManualSync && (
            <RefreshCw className="h-3 w-3 ml-0.5 opacity-50" />
          )}
        </Button>
      </TooltipTrigger>
      <TooltipContent>
        <p className="text-xs">{getTooltipText()}</p>
        {onManualSync && syncState !== 'syncing' && (
          <p className="text-xs text-muted-foreground">Click to sync manually</p>
        )}
      </TooltipContent>
    </Tooltip>
  );
}
