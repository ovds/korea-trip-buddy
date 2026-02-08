import { User } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { getParticipantInitials, getParticipantHexColor } from '@/types/expense';
import { useUserIdentity } from '@/contexts/UserIdentityContext';

export function UserBadge() {
  const { currentUser, openIdentityModal } = useUserIdentity();

  if (!currentUser) {
    return (
      <Button
        variant="ghost"
        size="sm"
        className="gap-1 px-2"
        onClick={openIdentityModal}
      >
        <User className="h-4 w-4" />
        <span className="text-xs">Select</span>
      </Button>
    );
  }

  return (
    <Button
      variant="ghost"
      size="sm"
      className="gap-1.5 px-2 h-8"
      onClick={openIdentityModal}
      title="Click to change user"
    >
      <div
        className="w-5 h-5 rounded-full flex items-center justify-center"
        style={{ backgroundColor: getParticipantHexColor(currentUser) }}
      >
        <span className="text-white text-[10px] font-semibold">
          {getParticipantInitials(currentUser)}
        </span>
      </div>
      <span className="text-xs hidden sm:inline">{currentUser}</span>
    </Button>
  );
}
