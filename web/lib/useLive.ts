"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { GATEWAY } from "./api";

export type LiveEvent = { type: string; [key: string]: unknown };

/**
 * WebSocket to the gateway. It carries ideas from the JMS topic, notifications from the user's JMS queue
 * and chat lines from the TCP chat server. Reconnects every 3 s if the gateway restarts.
 */
export function useLive(token: string | undefined, onEvent: (e: LiveEvent) => void) {
  const [live, setLive] = useState(false);
  const ws = useRef<WebSocket | null>(null);
  const handler = useRef(onEvent);
  useEffect(() => { handler.current = onEvent; });

  useEffect(() => {
    if (!token) return;
    let stopped = false;
    let retry: ReturnType<typeof setTimeout>;

    const connect = () => {
      const socket = new WebSocket(`${GATEWAY.replace(/^http/, "ws")}/ws?token=${token}`);
      ws.current = socket;
      socket.onmessage = m => {
        const event = JSON.parse(m.data) as LiveEvent;
        if (event.type === "ready") setLive(true);
        handler.current(event);
      };
      socket.onclose = () => {
        setLive(false);
        if (!stopped) retry = setTimeout(connect, 3000);
      };
    };
    connect();
    return () => { stopped = true; clearTimeout(retry); ws.current?.close(); };
  }, [token]);

  const sendChat = useCallback((to: string, text: string) => {
    if (ws.current?.readyState !== WebSocket.OPEN) return false;
    ws.current.send(JSON.stringify({ type: "chat", to, text }));
    return true;
  }, []);

  return { live, sendChat };
}
