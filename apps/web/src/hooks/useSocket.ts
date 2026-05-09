'use client';

import { useEffect, useState } from 'react';
import { io, type Socket } from 'socket.io-client';

const WS_URL =
  (typeof process !== 'undefined' && process.env['NEXT_PUBLIC_WS_URL']) || 'http://localhost:3002';

export function useSocket(token: string | null): { socket: Socket | null; connected: boolean } {
  const [socket, setSocket] = useState<Socket | null>(null);
  const [connected, setConnected] = useState(false);

  useEffect(() => {
    if (!token) return;

    const s = io(WS_URL, {
      auth: { token },
      reconnection: true,
      reconnectionDelay: 1000,
      reconnectionDelayMax: 10_000,
    });

    s.on('connect', () => setConnected(true));
    s.on('disconnect', () => setConnected(false));

    setSocket(s);

    return () => {
      s.disconnect();
      setSocket(null);
      setConnected(false);
    };
  }, [token]);

  return { socket, connected };
}
