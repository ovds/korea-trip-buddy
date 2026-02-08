import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Participant, PARTICIPANTS, getParticipantInitials, getParticipantHexColor } from '@/types/expense';
import { useUserIdentity } from '@/contexts/UserIdentityContext';

export function UserIdentityModal() {
  const { showIdentityModal, setCurrentUser, isIdentitySet, closeIdentityModal } =
    useUserIdentity();

  const handleSelect = (participant: Participant) => {
    setCurrentUser(participant);
  };

  return (
    <Dialog
      open={showIdentityModal}
      onOpenChange={(open) => {
        // Only allow closing if identity is already set
        if (!open && isIdentitySet) {
          closeIdentityModal();
        }
      }}
    >
      <DialogContent
        className="w-[95vw] max-w-sm"
        onPointerDownOutside={(e) => {
          if (!isIdentitySet) {
            e.preventDefault();
          }
        }}
        onEscapeKeyDown={(e) => {
          if (!isIdentitySet) {
            e.preventDefault();
          }
        }}
        onInteractOutside={(e) => {
          if (!isIdentitySet) {
            e.preventDefault();
          }
        }}
      >
        <DialogHeader>
          <DialogTitle>Who are you?</DialogTitle>
          <DialogDescription>
            Select your name to track who adds and edits expenses
          </DialogDescription>
        </DialogHeader>
        <div className="grid gap-2 py-4">
          {PARTICIPANTS.map((participant) => (
            <Button
              key={participant}
              variant="outline"
              className="justify-start h-12 text-base"
              onClick={() => handleSelect(participant)}
            >
              <div
                className="w-8 h-8 rounded-full flex items-center justify-center mr-3"
                style={{ backgroundColor: getParticipantHexColor(participant) }}
              >
                <span className="text-white font-semibold">
                  {getParticipantInitials(participant)}
                </span>
              </div>
              {participant}
            </Button>
          ))}
        </div>
      </DialogContent>
    </Dialog>
  );
}
