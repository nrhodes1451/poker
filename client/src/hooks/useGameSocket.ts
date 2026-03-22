import { useState, useEffect, useRef, useCallback } from "react";
import type { WSMessage } from "../types/game";

interface UseGameSocketOptions {
  gameId: string;
  role: string;
  token?: string;
}

export function useGameSocket<T>({ gameId, role, token }: UseGameSocketOptions) {
  const [state, setState] = useState<T | null>(null);
  const [connected, setConnected] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const wsRef = useRef<WebSocket | null>(null);
  const reconnectTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const fatalRef = useRef(false);

  const connect = useCallback(() => {
    if (wsRef.current?.readyState === WebSocket.OPEN) return;
    if (fatalRef.current) return;

    const protocol = window.location.protocol === "https:" ? "wss:" : "ws:";
    const tokenParam = token ? `?token=${token}` : "";
    const url = `${protocol}//${window.location.host}/ws/games/${gameId}/${role}${tokenParam}`;

    const ws = new WebSocket(url);
    wsRef.current = ws;

    ws.onopen = () => {
      setConnected(true);
      setError(null);
    };

    ws.onmessage = (event) => {
      const msg: WSMessage = JSON.parse(event.data);
      if (msg.type === "state") {
        setState(msg.data as T);
      } else if (msg.type === "error") {
        const errData = msg.data as { message: string; fatal?: boolean };
        setError(errData.message);
        if (errData.fatal) {
          fatalRef.current = true;
        }
      }
    };

    ws.onclose = (event) => {
      setConnected(false);
      wsRef.current = null;
      if (event.code >= 4000 || fatalRef.current) return;
      reconnectTimer.current = setTimeout(connect, 2000);
    };

    ws.onerror = () => {
      ws.close();
    };
  }, [gameId, role, token]);

  useEffect(() => {
    fatalRef.current = false;
    connect();
    return () => {
      clearTimeout(reconnectTimer.current);
      wsRef.current?.close(4000, "navigating");
      wsRef.current = null;
    };
  }, [connect]);

  const sendAction = useCallback((action: string, amount?: number) => {
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(
        JSON.stringify({
          type: "action",
          data: { action, amount: amount ?? 0 },
        })
      );
    }
  }, []);

  const sendNextHand = useCallback(() => {
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({ type: "next_hand" }));
    }
  }, []);

  return { state, connected, error, sendAction, sendNextHand };
}
