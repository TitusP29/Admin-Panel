import { Server as HttpServer } from 'http';
import { WebSocketServer, WebSocket } from 'ws';

export interface RealtimeEvent {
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
  payload: unknown;
  timestamp: string;
}

let wss: WebSocketServer | null = null;

function broadcastRaw(event: RealtimeEvent) {
  if (!wss) return;
  const encoded = JSON.stringify(event);
  for (const client of wss.clients) {
    if (client.readyState === WebSocket.OPEN) {
      client.send(encoded);
    }
  }
}

export function broadcastEvent(
  type: RealtimeEvent['type'],
  payload: unknown
): void {
  broadcastRaw({
    type,
    payload,
    timestamp: new Date().toISOString(),
  });
}

export function getActiveClientCount(): number {
  if (!wss) return 0;
  let count = 0;
  for (const client of wss.clients) {
    if (client.readyState === WebSocket.OPEN) count++;
  }
  return count;
}

export function initRealtimeHub(httpServer: HttpServer): WebSocketServer {
  wss = new WebSocketServer({
    noServer: true,
    maxPayload: 64 * 1024,
  });

  httpServer.on('upgrade', (request, socket, head) => {
    try {
      const reqUrl = new URL(request.url || '/', 'http://localhost');
      if (reqUrl.pathname !== '/ws/realtime') {
        return;
      }
      wss?.handleUpgrade(request, socket, head, (ws) => {
        wss?.emit('connection', ws, request);
      });
    } catch {
      // Ignore malformed upgrade URLs
    }
  });

  const emitPresence = () => {
    broadcastEvent('presence:update', { activeClients: getActiveClientCount() });
  };

  wss.on('connection', (socket) => {
    emitPresence();

    socket.on('message', (data) => {
      try {
        const msg = JSON.parse(String(data));
        if (msg?.type === 'ping' && socket.readyState === WebSocket.OPEN) {
          socket.send(
            JSON.stringify({
              type: 'presence:update',
              payload: { activeClients: getActiveClientCount() },
              timestamp: new Date().toISOString(),
            })
          );
        }
      } catch {
        // Ignore malformed client frames
      }
    });

    socket.on('close', emitPresence);
    socket.on('error', emitPresence);
  });

  return wss;
}
