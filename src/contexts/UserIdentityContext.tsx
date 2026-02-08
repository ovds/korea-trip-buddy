import { createContext, useContext, useState, ReactNode, useCallback } from 'react';
import { Participant } from '@/types/expense';
import { localStorageService, StorageService } from '@/services/storage';

interface UserIdentityContextValue {
  currentUser: Participant | null;
  setCurrentUser: (user: Participant) => void;
  isIdentitySet: boolean;
  showIdentityModal: boolean;
  openIdentityModal: () => void;
  closeIdentityModal: () => void;
}

const UserIdentityContext = createContext<UserIdentityContextValue | null>(null);

interface UserIdentityProviderProps {
  children: ReactNode;
  storage?: StorageService;
}

export function UserIdentityProvider({
  children,
  storage = localStorageService,
}: UserIdentityProviderProps) {
  // Initialize synchronously from storage to avoid flash
  const [currentUser, setCurrentUserState] = useState<Participant | null>(() => {
    return storage.getCurrentUser();
  });

  // Show modal immediately if no user (synchronous init)
  const [showIdentityModal, setShowIdentityModal] = useState<boolean>(() => {
    return storage.getCurrentUser() === null;
  });

  const setCurrentUser = useCallback(
    (user: Participant) => {
      storage.setCurrentUser(user);
      setCurrentUserState(user);
      setShowIdentityModal(false);
    },
    [storage]
  );

  const openIdentityModal = useCallback(() => {
    setShowIdentityModal(true);
  }, []);

  const closeIdentityModal = useCallback(() => {
    if (currentUser) setShowIdentityModal(false);
  }, [currentUser]);

  return (
    <UserIdentityContext.Provider
      value={{
        currentUser,
        setCurrentUser,
        isIdentitySet: currentUser !== null,
        showIdentityModal,
        openIdentityModal,
        closeIdentityModal,
      }}
    >
      {children}
    </UserIdentityContext.Provider>
  );
}

export function useUserIdentity(): UserIdentityContextValue {
  const context = useContext(UserIdentityContext);
  if (!context) {
    throw new Error('useUserIdentity must be used within UserIdentityProvider');
  }
  return context;
}

// Convenience hook for components that REQUIRE a user
export function useRequiredUser(): Participant {
  const { currentUser } = useUserIdentity();
  if (!currentUser) {
    throw new Error('useRequiredUser called without identity set');
  }
  return currentUser;
}
