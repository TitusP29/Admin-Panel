import { useCallback, useEffect, useRef, useState } from 'react';

export interface RealtimeMessage {
  type:
    | 'presence:update'
    | 'company:created'
    | 'company:updated'
    | 'company:status_changed'
    | 'company:deleted'
    | 'ticket:created'
    | 'ticket:updated'
    | 'ticket:email_sent'
    | 'webhook:delivered'
    | 'audit:created'
    | 'notification:created';
  payload: Record<string, unknown>;
  timestamp: string;
}

export type RealtimeConnectionState = 'connected' | 'reconnecting' | 'offline';

export function useRealtime(onEvent: (event: RealtimeMessage) => void) {
  const [connectionState, setConnectionState] =
    useState<RealtimeConnectionState>('reconnecting');
  const [activeClients, setActiveClients] = useState<number>(1);
  const [smtpConfigured, setSmtpConfigured] = useState<boolean>(false);
  const callbackRef = useRef(onEvent);

  useEffect(() => {
    callbackRef.current = onEvent;
  }, [onEvent]);

  useEffect(() => {
    let active = true;
    fetch('/api/realtime/status')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (active && data) {
          if (typeof data.activeClients === 'number') setActiveClients(data.activeClients);
          if (typeof data.smtpConfigured === 'boolean') setSmtpConfigured(data.smtpConfigured);
        }
      })
      .catch(() => {
        // Ignore initial status failure
      });

    let ws: WebSocket | null = null;
    let reconnectTimer: number | null = null;
    let attempts = 0;

    const connect = () => {
      if (!active) return;
      const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const url = `${protocol}//${window.location.host}/ws/realtime`;

      try {
        ws = new WebSocket(url);
      } catch {
        setConnectionState('offline');
        return;
      }

      ws.onopen = () => {
        if (!active) return;
        attempts = 0;
        setConnectionState('connected');
      };

      ws.onmessage = (evt) => {
        if (!active) return;
        try {
          const parsed = JSON.parse(String(evt.data)) as RealtimeMessage;
          if (parsed.type === 'presence:update') {
            const count = Number(parsed.payload?.activeClients);
            if (!Number.isNaN(count) && count > 0) setActiveClients(count);
            return;
          }
          callbackRef.current(parsed);
        } catch {
          // Ignore invalid payloads
        }
      };

      ws.onclose = () => {
        if (!active) return;
        setConnectionState('reconnecting');
        const delay = Math.min(8000, 1000 * Math.pow(1.6, attempts++));
        reconnectTimer = window.setTimeout(connect, delay);
      };

      ws.onerror = () => {
        if (!active) return;
        setConnectionState('offline');
      };
    };

    connect();

    return () => {
      active = false;
      if (reconnectTimer !== null) window.clearTimeout(reconnectTimer);
      if (ws) ws.close();
    };
  }, []);

  const broadcast = useCallback(
    async (type: Exclude<RealtimeMessage['type'], 'presence:update'>, payload: Record<string, unknown>) => {
      try {
        await fetch('/api/realtime/events', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ type, payload }),
        });
      } catch {
        // Real-time broadcast failure leaves local update intact
      }
    },
    []
  );

  return { connectionState, activeClients, smtpConfigured, broadcast };
}
