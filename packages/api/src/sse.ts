import { useCallback, useEffect, useRef, useState } from 'react';
import { api } from './client';

export interface RunboxEvent { seq: number; channel: 'chat' | 'activity' | 'env'; type: string; version: number; createdAt: string; payload: any }
export type Connection = 'connecting' | 'open' | 'reconnecting' | 'closed';

/**
 * Subscribes to a Runbox session's ordered events. On reconnect it resumes after the last seen seq
 * (Last-Event-ID / ?after=) and drops duplicates, so the three streams stay complete and ordered.
 */
export function useRunboxEvents(sessionId: string | undefined, enabled = true) {
  const [events, setEvents] = useState<RunboxEvent[]>([]);
  const [connection, setConnection] = useState<Connection>('connecting');
  const last = useRef(0);
  const session = useRef<string | undefined>(undefined);
  const syncCurrent = useRef<(() => Promise<void>) | undefined>(undefined);
  const seen = useRef(new Set<number>());
  const [lostAt, setLostAt] = useState<number | null>(null);
  const catchUp = useCallback((serverSeq: number) => {
    if (serverSeq > last.current) void syncCurrent.current?.();
  }, []);

  useEffect(() => {
    if (!sessionId) return;
    if (session.current !== sessionId) {
      session.current = sessionId;
      last.current = 0;
      seen.current.clear();
      setEvents([]);
      setLostAt(null);
    }
    let es: EventSource | null = null;
    let retry: ReturnType<typeof setTimeout> | undefined;
    let poll: ReturnType<typeof setTimeout> | undefined;
    let disposed = false;
    let ended = !enabled;
    let connected = false;
    let syncing = false;
    const abort = new AbortController();
    const add = (batch: RunboxEvent[]) => {
      const fresh = batch.filter((event) => {
        if (seen.current.has(event.seq)) return false;
        seen.current.add(event.seq);
        last.current = Math.max(last.current, event.seq);
        return true;
      });
      if (fresh.length) setEvents((prev) => [...prev, ...fresh].sort((a, b) => a.seq - b.seq));
      if (fresh.some((event) => event.type === 'session.ended')) {
        ended = true;
        es?.close();
        setConnection('closed');
        setLostAt(null);
      }
    };
    const sync = async () => {
      if (syncing || disposed) return;
      syncing = true;
      if (poll) clearTimeout(poll);
      try {
        let batch: RunboxEvent[];
        do {
          batch = await api.get<RunboxEvent[]>(`/v1/runbox/${sessionId}/events/history?after=${last.current}`, abort.signal);
          if (disposed) return;
          add(batch.map((event) => ({ ...event, payload: typeof event.payload === 'string' ? JSON.parse(event.payload) : event.payload })));
        } while (batch.length === 1000);
      } catch { /* Try again while disconnected. */ }
      finally {
        syncing = false;
        if (!disposed && !ended && !connected && !document.hidden) poll = setTimeout(sync, 3000);
      }
    };
    const open = () => {
      if (ended || disposed || es || document.hidden) return;
      const stream = new EventSource(api.url(`/v1/runbox/${sessionId}/events?after=${last.current}`), { withCredentials: true });
      es = stream;
      stream.onopen = () => { connected = true; setConnection('open'); setLostAt(null); };
      const onEvent = (event: MessageEvent) => add([JSON.parse(event.data) as RunboxEvent]);
      ['chat', 'activity', 'env'].forEach((ch) => stream.addEventListener(ch, onEvent as EventListener));
      stream.onerror = () => {
        stream.close();
        es = null;
        connected = false;
        if (ended || disposed) return;
        setConnection('reconnecting');
        setLostAt((v) => v ?? Date.now());
        if (!poll) void sync();
        retry = setTimeout(open, 5000);
      };
    };
    // A hidden tab keeps no stream open (the server would keep reading the database for it); coming back catches up
    // from the last seen event and reopens the stream.
    const refresh = () => {
      if (document.hidden) {
        es?.close();
        es = null;
        connected = false;
        if (retry) clearTimeout(retry);
        if (poll) clearTimeout(poll);
        poll = undefined;
        return;
      }
      void sync();
      open();
    };
    document.addEventListener('visibilitychange', refresh);
    syncCurrent.current = sync;
    setConnection(enabled ? 'connecting' : 'closed');
    void sync();
    open();
    return () => {
      disposed = true;
      syncCurrent.current = undefined;
      abort.abort();
      es?.close();
      if (retry) clearTimeout(retry);
      if (poll) clearTimeout(poll);
      document.removeEventListener('visibilitychange', refresh);
    };
  }, [sessionId, enabled]);

  return { events, connection, lastSeq: last.current, lostAt, catchUp };
}
