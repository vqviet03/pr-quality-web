import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api, ApiError, useApi } from '@prq/api';

/** Findings of the pull request that running the app reproduced on screen: the only ones Runbox opens for (with their solutions). */
export function useRunboxEligible(prId: string | undefined) {
  const q = useApi<{ findingIds: string[] }>(prId ? `/v1/runbox/eligible?prId=${prId}` : null);
  return new Set(q.data?.findingIds ?? []);
}

/** Opens Runbox for a reproduced finding or one of its solutions, then goes to the session. */
export function useOpenRunbox() {
  const navigate = useNavigate();
  const [opening, setOpening] = useState<string | null>(null);
  const [error, setError] = useState<ApiError | null>(null);
  const open = async (key: string, body: { prId: string; findingId?: string; solutionId?: string; draftVersion?: number }) => {
    setOpening(key); setError(null);
    try { const r = await api.post<{ id: string }>('/v1/runbox', body); navigate(`/runs/${r.id}/preview?tab=test`); }
    catch (e) { setError(e as ApiError); } finally { setOpening(null); }
  };
  return { open, opening, error };
}
