'use client';

import { create } from 'zustand';

interface AuthState {
  token: string | null;
  init: () => void;
  logout: () => void;
}

export const useAuthStore = create<AuthState>((set) => ({
  token: null,

  init: () => {
    if (typeof window === 'undefined') return;
    set({ token: localStorage.getItem('accessToken') });
  },

  logout: () => {
    if (typeof window !== 'undefined') {
      localStorage.removeItem('accessToken');
      localStorage.removeItem('refreshToken');
    }
    set({ token: null });
    window.location.href = '/login';
  },
}));
