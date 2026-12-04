import { useEffect, useSyncExternalStore } from 'react';
import { useQueryClient, type QueryClient } from '@tanstack/react-query';
import { api } from './client';

/** Lists that show a given kind of record, refreshed when any record of that kind changes. */
const LISTS: Record<string, string[]> = {
  PullRequest: ['/v1/pulls', '/v1/overview', '/v1/search'], PrRevision: ['/v1/pulls'], ReviewRun: ['/v1/pulls', '/v1/overview'],
  Requirement: ['/v1/pulls'], Finding: ['/v1/pulls', '/v1/findings', '/v1/overview', '/v1/search', '/v1/runbox/eligible'], AgentMessage: ['/v1/findings', '/v1/ask'], FindingStatusChange: ['/v1/findings', '/v1/pulls'],
  Run: ['/v1/runs', '/v1/overview', '/v1/pulls'], RunStep: ['/v1/runs'], RunLog: ['/v1/runs'], Artifact: ['/v1/runs', '/v1/pulls'],
  Notification: ['/v1/notifications', '/v1/overview'],
  Repository: ['/v1/projects', '/v1/overview'], Trigger: ['/v1/projects'], CheckScenario: ['/v1/projects'], RuntimeProfile: ['/v1/projects'], ProjectMap: ['/v1/projects'],
  Solution: ['/v1/solutions', '/v1/findings'], Draft: ['/v1/solutions'], ScopeApproval: ['/v1/solutions'], PublishApproval: ['/v1/solutions'], GitOperation: ['/v1/solutions'], SolutionCheck: ['/v1/solutions'],
  Explanation: ['/v1/findings', '/v1/solutions'],
  RunboxSession: ['/v1/runbox', '/v1/runs'], RunboxChange: ['/v1/runbox'],
  Organization: ['/v1/admin', '/v1/me'], Membership: ['/v1/admin', '/v1/me'], Invitation: ['/v1/admin'], ManagerAccount: ['/v1/admin'],
  GitServer: ['/v1/admin', '/v1/auth/servers'], RolePermission: ['/v1/admin', '/v1/me'], AiProvider: ['/v1/admin'], Quota: ['/v1/admin'], RetentionPolicy: ['/v1/admin'],
};

type Change = { entity: string; ids: string[] };

/** Text being written for this user (AI answers), keyed by the reply id; filled from the stream's delta events. */
const liveText = new Map<string, string>();
const listeners = new Set<() => void>();
const appendText = (key: string, text: string) => { liveText.set(key, (liveText.get(key) ?? '') + text); listeners.forEach((l) => l()); };
const subscribe = (l: () => void) => { listeners.add(l); return () => { listeners.delete(l); }; };

/** The part of an answer streamed so far (empty until the first piece arrives). */
export function useLiveText(key: string | null | undefined) {
  return useSyncExternalStore(subscribe, () => (key ? liveText.get(key) ?? '' : ''));
}

function refresh(qc: QueryClient, changes: Change[]) {
  const ids = changes.flatMap((c) => c.ids);
  const prefixes = changes.flatMap((c) => LISTS[c.entity] ?? []);
  qc.invalidateQueries({
    predicate: (q) => {
      const key = q.queryKey[0];
      if (typeof key !== 'string') return false;
      return prefixes.some((p) => key.startsWith(p)) || ids.some((id) => key.includes(id));
    },
  });
}

/**
 * Keeps open pages current without polling: one server-sent event stream per tab announces which records changed and
 * the affected queries refetch. The stream is closed while the tab is hidden; when it comes back, the stream reopens and
 * the visible page refetches, so nothing is missed.
 */
export function useLiveUpdates(enabled: boolean) {
  const qc = useQueryClient();
  useEffect(() => {
    if (!enabled) return;
    let es: EventSource | null = null;
    let retry: ReturnType<typeof setTimeout> | undefined;
    let flush: ReturnType<typeof setTimeout> | undefined;
    let buffered: Change[] = [];
    let opened = false;

    const open = () => {
      if (es || document.hidden) return;
      es = new EventSource(api.url('/v1/stream'), { withCredentials: true });
      es.addEventListener('hello', () => {
        // Reconnected after a gap (hidden tab, network): refresh what is on screen.
        if (opened) qc.invalidateQueries({ refetchType: 'active' });
        opened = true;
      });
      es.addEventListener('delta', (e) => { const d = JSON.parse((e as MessageEvent).data); appendText(d.key, d.text); });
      es.addEventListener('change', (e) => {
        buffered.push(...(JSON.parse((e as MessageEvent).data).changes as Change[]));
        clearTimeout(flush);
        flush = setTimeout(() => { const b = buffered; buffered = []; refresh(qc, b); }, 200);
      });
      es.onerror = () => { close(); retry = setTimeout(open, 3000); };
    };
    const close = () => { es?.close(); es = null; clearTimeout(retry); };
    const onVisibility = () => (document.hidden ? close() : open());

    open();
    document.addEventListener('visibilitychange', onVisibility);
    return () => { document.removeEventListener('visibilitychange', onVisibility); close(); clearTimeout(flush); };
  }, [enabled, qc]);
}
