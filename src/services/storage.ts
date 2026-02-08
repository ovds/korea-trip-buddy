import { Participant, PARTICIPANTS } from '@/types/expense';

const USER_STORAGE_KEY = 'austria-trip-current-user';

export interface StorageService {
  getCurrentUser: () => Participant | null;
  setCurrentUser: (user: Participant) => void;
  clearCurrentUser: () => void;
}

function isValidParticipant(value: unknown): value is Participant {
  return typeof value === 'string' && PARTICIPANTS.includes(value as Participant);
}

export const localStorageService: StorageService = {
  getCurrentUser: () => {
    try {
      const stored = localStorage.getItem(USER_STORAGE_KEY);
      if (stored && isValidParticipant(stored)) {
        return stored;
      }
      return null;
    } catch {
      return null;
    }
  },

  setCurrentUser: (user: Participant) => {
    try {
      localStorage.setItem(USER_STORAGE_KEY, user);
    } catch (error) {
      console.error('Failed to save user to localStorage:', error);
    }
  },

  clearCurrentUser: () => {
    try {
      localStorage.removeItem(USER_STORAGE_KEY);
    } catch (error) {
      console.error('Failed to clear user from localStorage:', error);
    }
  },
};
