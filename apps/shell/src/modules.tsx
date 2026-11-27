import { Alert, AlertTitle, Box, Button } from '@mui/material';
import { Component, lazy, Suspense, type ComponentType, type ReactNode } from 'react';
import { LoadingState } from '@prq/ui';

/**
 * Module registry. Each module is a workspace package exposing its own <Routes>; the shell keeps the layout
 * and isolates load/render failures per module (STA-09). VITE_MODULES limits which modules run in a dev session.
 */
type Loader = () => Promise<{ default: ComponentType }>;
export const registry: Record<string, { label: string; load: Loader }> = {
  hub: { label: 'Tổng quan', load: () => import('@prq/hub') },
  projects: { label: 'Dự án', load: () => import('@prq/projects') },
  quality: { label: 'Chất lượng PR', load: () => import('@prq/quality') },
  runs: { label: 'Lượt chạy', load: () => import('@prq/runs') },
  admin: { label: 'Quản trị', load: () => import('@prq/admin') },
};

const enabled = (import.meta.env.VITE_MODULES as string | undefined)?.split(',').map((s) => s.trim()).filter(Boolean);
const cache = new Map<string, ComponentType>();

function lazyModule(id: string) {
  if (!cache.has(id)) cache.set(id, lazy(registry[id].load));
  return cache.get(id)!;
}

class ModuleBoundary extends Component<{ id: string; children: ReactNode }, { error: Error | null; attempt: number }> {
  state = { error: null as Error | null, attempt: 0 };
  static getDerivedStateFromError(error: Error) { return { error }; }
  componentDidCatch(error: Error) { console.error(`Module ${this.props.id} failed`, error); }
  retry = () => { cache.delete(this.props.id); this.setState((s) => ({ error: null, attempt: s.attempt + 1 })); };
  render() {
    if (this.state.error) {
      return (
        <Alert severity="error" data-screen="STA-09" sx={{ borderRadius: 1 }} action={<Button color="inherit" onClick={this.retry}>Tải lại module</Button>}>
          <AlertTitle>Không tải được module {registry[this.props.id]?.label}</AlertTitle>
          Phần còn lại của Portal vẫn hoạt động. Thử tải lại; nếu vẫn lỗi, phiên bản module có thể đang được cập nhật.
        </Alert>
      );
    }
    return <Box key={this.state.attempt}>{this.props.children}</Box>;
  }
}

export function ModuleOutlet({ id }: { id: string }) {
  if (enabled && !enabled.includes(id))
    return <Alert severity="info" sx={{ borderRadius: 1 }}>Module “{registry[id].label}” không chạy trong phiên dev này (VITE_MODULES={enabled.join(',')}).</Alert>;
  const Mod = lazyModule(id);
  return (
    <ModuleBoundary id={id}>
      <Suspense fallback={<LoadingState label={`Đang tải module ${registry[id].label}…`} />}><Mod /></Suspense>
    </ModuleBoundary>
  );
}
