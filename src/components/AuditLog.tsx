import { format } from 'date-fns';
import { History, Plus, Pencil, Trash2 } from 'lucide-react';
import { AuditLogEntry, getParticipantInitials } from '@/types/expense';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { ScrollArea } from '@/components/ui/scroll-area';

interface AuditLogProps {
  entries: AuditLogEntry[];
}

const getActionIcon = (action: string) => {
  switch (action) {
    case 'create':
      return <Plus className="h-3 w-3" />;
    case 'edit':
      return <Pencil className="h-3 w-3" />;
    case 'delete':
      return <Trash2 className="h-3 w-3" />;
    default:
      return <History className="h-3 w-3" />;
  }
};

const getActionColor = (action: string) => {
  switch (action) {
    case 'create':
      return 'bg-green-600/10 text-green-600';
    case 'edit':
      return 'bg-blue-600/10 text-blue-600';
    case 'delete':
      return 'bg-destructive/10 text-destructive';
    default:
      return 'bg-muted text-muted-foreground';
  }
};

export const AuditLog = ({ entries }: AuditLogProps) => {
  if (entries.length === 0) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="text-lg flex items-center gap-2">
            <History className="h-5 w-5" />
            Activity Log
          </CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-center text-muted-foreground py-8">
            No activity recorded yet.
          </p>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-lg flex items-center gap-2">
          <History className="h-5 w-5" />
          Activity Log
        </CardTitle>
      </CardHeader>
      <CardContent>
        <ScrollArea className="h-60 sm:h-80 max-h-[50vh]">
          <div className="space-y-3">
            {entries.map(entry => (
              <div
                key={entry.id}
                className="flex items-start gap-3 p-3 bg-muted/30 rounded-lg overflow-hidden"
              >
                <div className="w-8 h-8 bg-primary flex items-center justify-center flex-shrink-0 rounded-md">
                  <span className="text-primary-foreground text-xs font-semibold">
                    {getParticipantInitials(entry.performedBy)}
                  </span>
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2 mb-1">
                    <span className="font-medium text-sm">{entry.performedBy}</span>
                    <Badge variant="secondary" className={getActionColor(entry.action)}>
                      {getActionIcon(entry.action)}
                      <span className="ml-1 capitalize">{entry.action}</span>
                    </Badge>
                  </div>
                  <p className="text-sm text-muted-foreground break-words">{entry.details}</p>
                  <p className="text-xs text-muted-foreground mt-1">
                    {format(entry.timestamp, 'MMM d, h:mm a')}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </ScrollArea>
      </CardContent>
    </Card>
  );
};
