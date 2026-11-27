import { useEffect, useRef, useState } from 'react';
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
  const seen = useRef(new Set<number>());
  const [lostAt, setLostAt] = useState<number | null>(null);

  useEffect(() => {
    if (!sessionId || !enabled) return;
    let es: EventSource | null = null;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let closed = false;
    const add = (e: MessageEvent) => {
      const data = JSON.parse(e.data) as RunboxEvent;
      if (seen.current.has(data.seq)) return;
      seen.current.add(data.seq);
      last.current = Math.max(last.current, data.seq);
      setEvents((prev) => [...prev, data].sort((a, b) => a.seq - b.seq));
      if (data.type === 'session.ended') { closed = true; es?.close(); setConnection('closed'); }
    };
    const open = () => {
      es = new EventSource(api.url(`/v1/runbox/${sessionId}/events?after=${last.current}`), { withCredentials: true });
      es.onopen = () => { setConnection('open'); setLostAt(null); };
      ['chat', 'activity', 'env'].forEach((ch) => es!.addEventListener(ch, add as EventListener));
      es.onerror = () => {
        es?.close();
        if (closed) return;
        setConnection('reconnecting');
        setLostAt((v) => v ?? Date.now());
        timer = setTimeout(open, 1500);
      };
    };
    open();
    return () => { closed = true; es?.close(); if (timer) clearTimeout(timer); };
  }, [sessionId, enabled]);

  return { events, connection, lastSeq: last.current, lostAt };
}
