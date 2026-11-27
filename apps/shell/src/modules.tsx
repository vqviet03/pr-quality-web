import { Alert, AlertTitle, Box, Button } from '@mui/material';
import { Component, lazy, Suspense, type ComponentType, type ReactNode } from 'react';
import { LoadingState } from '@prq/ui';
import { useTranslations } from '@prq/i18n';

/**
 * Module registry. Each module is a workspace package exposing its own <Routes>; the shell keeps the layout
 * and isolates load/render failures per module (STA-09). VITE_MODULES limits which modules run in a dev session.
 */
type Loader = () => Promise<{ default: ComponentType }>;
export const registry: Record<string, { navKey: string; load: Loader }> = {
  hub: { navKey: 'overview', load: () => import('@prq/hub') },
  projects: { navKey: 'projects', load: () => import('@prq/projects') },
  quality: { navKey: 'quality', load: () => import('@prq/quality') },
  runs: { navKey: 'runs', load: () => import('@prq/runs') },
  admin: { navKey: 'admin', load: () => import('@prq/admin') },
};

const enabled = (import.meta.env.VITE_MODULES as string | undefined)?.split(',').map((s) => s.trim()).filter(Boolean);
const cache = new Map<string, ComponentType>();

function lazyModule(id: string) {
  if (!cache.has(id)) cache.set(id, lazy(registry[id].load));
  return cache.get(id)!;
}

function ModuleError({ name, onRetry }: { name: string; onRetry: () => void }) {
  const t = useTranslations('shell.module');
  return (
    <Alert severity="error" data-screen="STA-09" sx={{ borderRadius: 1 }} action={<Button color="inherit" onClick={onRetry}>{t('reload')}</Button>}>
      <AlertTitle>{t('failedTitle', { name })}</AlertTitle>
      {t('failedBody')}
    </Alert>
  );
}

class ModuleBoundary extends Component<{ id: string; name: string; children: ReactNode }, { error: Error | null; attempt: number }> {
  state = { error: null as Error | null, attempt: 0 };
  static getDerivedStateFromError(error: Error) { return { error }; }
  componentDidCatch(error: Error) { console.error(`Module ${this.props.id} failed`, error); }
  retry = () => { cache.delete(this.props.id); this.setState((s) => ({ error: null, attempt: s.attempt + 1 })); };
  render() {
    if (this.state.error) return <ModuleError name={this.props.name} onRetry={this.retry} />;
    return <Box key={this.state.attempt}>{this.props.children}</Box>;
  }
}

export function ModuleOutlet({ id }: { id: string }) {
  const t = useTranslations('shell');
  const name = t(`nav.${registry[id].navKey}` as any);
  if (enabled && !enabled.includes(id))
    return <Alert severity="info" sx={{ borderRadius: 1 }}>{t('module.disabled', { name, list: enabled.join(',') })}</Alert>;
  const Mod = lazyModule(id);
  return (
    <ModuleBoundary id={id} name={name}>
      <Suspense fallback={<LoadingState label={t('module.loading', { name })} />}><Mod /></Suspense>
    </ModuleBoundary>
  );
}
