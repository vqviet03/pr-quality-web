import { CssBaseline, ThemeProvider, useMediaQuery } from '@mui/material';
import { QueryClientProvider } from '@tanstack/react-query';
import { useEffect, useMemo, useState } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { createAppTheme, LoadingState, type Mode } from '@prq/ui';
import { useMe } from '@prq/api';
import { I18nProvider, useTranslations } from '@prq/i18n';
import { queryClient, ThemeCtx, useThemePref, type Pref } from './context';
import { Shell } from './Shell';
import { LoginPage } from './Login';
import { ModuleOutlet } from './modules';


function readPref(): Pref { try { return (localStorage.getItem('prq.theme') as Pref) || 'system'; } catch { return 'system'; } }

export function App() {
  const prefersDark = useMediaQuery('(prefers-color-scheme: dark)');
  const [pref, setPrefState] = useState<Pref>(readPref);
  const mode: Mode = pref === 'system' ? (prefersDark ? 'dark' : 'light') : pref;
  const theme = useMemo(() => createAppTheme(mode), [mode]);
  const setPref = (p: Pref) => { setPrefState(p); try { localStorage.setItem('prq.theme', p); } catch { /* storage unavailable */ } };
  useEffect(() => { document.querySelector('meta[name=theme-color]')?.setAttribute('content', theme.palette.prq.bg); }, [theme]);
  return (
    <I18nProvider>
    <QueryClientProvider client={queryClient}>
      <ThemeCtx.Provider value={{ pref, mode, setPref }}>
        <ThemeProvider theme={theme}>
          <CssBaseline />
          <BrowserRouter>
            <Routes>
              <Route path="/login" element={<LoginPage manager={false} />} />
              <Route path="/login/manager" element={<LoginPage manager />} />
              <Route path="/*" element={<RequireSession />} />
            </Routes>
          </BrowserRouter>
        </ThemeProvider>
      </ThemeCtx.Provider>
    </QueryClientProvider>
    </I18nProvider>
  );
}

/** Session gate: unauthenticated deep links go to /login and come back after sign-in (returnUrl). */
function RequireSession() {
  const me = useMe();
  const loc = useLocation();
  const { setPref, pref } = useThemePref();
  const t = useTranslations('shell');
  useEffect(() => { if (me.data && me.data.theme !== 'system' && pref === 'system') setPref(me.data.theme); }, [me.data]); // eslint-disable-line react-hooks/exhaustive-deps
  if (me.isLoading) return <LoadingState label={t('checkingSession')} />;
  if (me.error?.status === 401) return <Navigate to={`/login?returnUrl=${encodeURIComponent(loc.pathname + loc.search)}`} replace />;
  return (
    <Shell>
      <Routes>
        <Route path="/projects/*" element={<ModuleOutlet id="projects" />} />
        <Route path="/quality/*" element={<ModuleOutlet id="quality" />} />
        <Route path="/runs/*" element={<ModuleOutlet id="runs" />} />
        <Route path="/activity/*" element={<ModuleOutlet id="runs" />} />
        <Route path="/admin/*" element={<ModuleOutlet id="admin" />} />
        <Route path="/*" element={<ModuleOutlet id="hub" />} />
      </Routes>
    </Shell>
  );
}
