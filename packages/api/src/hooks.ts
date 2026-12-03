import { useMutation, useQuery, useQueryClient, type UseQueryOptions } from '@tanstack/react-query';
import { api, ApiError } from './client';

export interface Me {
  id: string; displayName: string; email?: string; timeZone: string; theme: 'light' | 'dark' | 'system'; authKind: 'github' | 'password';
  orgId: string | null; role: string | null; permissions: string[]; gitLinked: boolean; managerUsername?: string | null;
  identities: { id: string; login: string; name?: string; serverId: string; serverName: string; linkedAt: string }[];
  orgs: { id: string; name: string; slug: string; role: string }[];
}

export function useMe() {
  return useQuery<Me, ApiError>({ queryKey: ['me'], queryFn: () => api.get<Me>('/v1/me'), retry: false, staleTime: 30_000 });
}

export function useHas(permission: string) {
  const me = useMe();
  return me.data?.permissions.includes(permission) ?? false;
}

/** GET with react-query; the key is the URL so invalidation by prefix works. */
/** What the runner accepts now; until the API answers (or if it cannot), assume synthetic data only. */
export function useRunnerPolicy(): { configuredAllowed: boolean; message?: string | null } {
  const q = useApi<{ configuredAllowed: boolean; message?: string | null }>('/v1/runbox/policy', { staleTime: 60_000 });
  return q.data ?? { configuredAllowed: false };
}

export function useApi<T = any>(url: string | null, options?: Partial<UseQueryOptions<T, ApiError>>) {
  return useQuery<T, ApiError>({
    queryKey: [url], queryFn: ({ signal }) => api.get<T>(url!, signal), enabled: url !== null && (options?.enabled ?? true),
    retry: (count, err) => err.status === 0 && count < 2, ...options,
  });
}

/** POST/PUT/PATCH and invalidate the given query keys (URL prefixes). */
export function useAction<TBody = any, TResult = any>(method: 'post' | 'put' | 'patch' | 'delete', url: string | ((b: TBody) => string), invalidate: string[] = []) {
  const qc = useQueryClient();
  return useMutation<TResult, ApiError, TBody>({
    mutationFn: (body: TBody) => {
      const u = typeof url === 'function' ? url(body) : url;
      return method === 'delete' ? api.delete<TResult>(u) : (api[method] as any)(u, body);
    },
    onSuccess: () => invalidate.forEach((prefix) => qc.invalidateQueries({ predicate: (q) => typeof q.queryKey[0] === 'string' && (q.queryKey[0] as string).startsWith(prefix) })),
  });
}

/** The signed-in user's time zone (account settings), used to display all times. */
export function useTz() { return useMe().data?.timeZone; }
