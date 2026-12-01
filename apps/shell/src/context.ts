import { QueryClient } from '@tanstack/react-query';
import { createContext, useContext } from 'react';
import { api } from '@prq/api';
import type { Mode } from '@prq/ui';

export const queryClient = new QueryClient({ defaultOptions: { queries: { refetchOnWindowFocus: true, staleTime: 30_000 } } });
export type Pref = 'light' | 'dark' | 'system';
export const ThemeCtx = createContext<{ pref: Pref; mode: Mode; setPref: (p: Pref) => void }>({ pref: 'system', mode: 'light', setPref: () => {} });
export const useThemePref = () => useContext(ThemeCtx);
export const logout = async () => { try { await api.post('/v1/auth/logout'); } finally { queryClient.clear(); window.location.assign('/login'); } };
