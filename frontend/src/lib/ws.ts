// Realtime WebSocket client hook per project room with auto-reconnect and typed event delivery.
import { useCallback, useEffect, useRef, useState } from "react";

export interface RealtimePacket {
  event: string;
  projectId?: string;
  actorId?: string;
  data?: Record<string, unknown>;
  publishedAt?: string;
}

const API_BASE = (import.meta.env.VITE_API_BASE_URL as string | undefined)?.replace(/\/+$/, "") ?? "";

function buildWsUrl(projectId: string, token: string | null, userId?: string): string {
  const qs = new URLSearchParams();
  if (token) qs.set("token", token);
  if (userId) qs.set("user_id", userId);
  const query = qs.toString() ? `?${qs.toString()}` : "";

  if (API_BASE) {
    const wsBase = API_BASE.replace(/^http:/i, "ws:").replace(/^https:/i, "wss:");
    return `${wsBase}/api/v1/ws/projects/${encodeURIComponent(projectId)}/chat${query}`;
  }
  const protocol = window.location.protocol === "https:" ? "wss:" : "ws:";
  return `${protocol}//${window.location.host}/api/v1/ws/projects/${encodeURIComponent(projectId)}/chat${query}`;
}

// Connects to the project WebSocket room and delivers incoming realtime events to onEvent.
export function useProjectWebSocket(
  projectId: string | undefined,
  token: string | null,
  userId: string | undefined,
  onEvent: (packet: RealtimePacket) => void,
) {
  const [connected, setConnected] = useState(false);
  const socketRef = useRef<WebSocket | null>(null);
  const callbackRef = useRef(onEvent);

  useEffect(() => {
    callbackRef.current = onEvent;
  }, [onEvent]);

  useEffect(() => {
    if (!projectId || !token || import.meta.env.MODE === "test" || typeof WebSocket === "undefined") {
      return;
    }

    let closedByUser = false;
    let reconnectTimer: number | undefined;
    let attempt = 0;

    function connect() {
      if (closedByUser || !projectId) return;
      try {
        const ws = new WebSocket(buildWsUrl(projectId, token, userId));
        socketRef.current = ws;

        ws.onopen = () => {
          attempt = 0;
          setConnected(true);
        };

        ws.onmessage = (evt) => {
          try {
            const packet = JSON.parse(String(evt.data)) as RealtimePacket;
            callbackRef.current(packet);
          } catch {
            // Ignore malformed JSON frames
          }
        };

        ws.onclose = () => {
          setConnected(false);
          if (!closedByUser) {
            const delay = Math.min(1000 * 2 ** attempt, 15000);
            attempt += 1;
            reconnectTimer = window.setTimeout(connect, delay);
          }
        };

        ws.onerror = () => {
          ws.close();
        };
      } catch {
        setConnected(false);
      }
    }

    connect();
    return () => {
      closedByUser = true;
      if (reconnectTimer) window.clearTimeout(reconnectTimer);
      socketRef.current?.close();
      socketRef.current = null;
      setConnected(false);
    };
  }, [projectId, token, userId]);

  const sendPacket = useCallback((packet: Record<string, unknown>) => {
    const ws = socketRef.current;
    if (ws && ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify(packet));
    }
  }, []);

  return { connected, sendPacket };
}
