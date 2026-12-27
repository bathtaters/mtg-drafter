import io, { ManagerOptions, Socket, SocketOptions } from "socket.io-client";
import {
  useState,
  useEffect,
  useRef,
  useCallback,
  EffectCallback,
} from "react";
import { debugSockets, SOCKET_PATH } from "assets/constants";
import { appendIfNotInList } from "../services/common.services";

const options: Partial<SocketOptions & ManagerOptions> = {
  // transports: ["websocket", "polling"], // Causes handleUpgrade error
  reconnectionDelayMax: 10 * 1000,
  reconnectionAttempts: 10,
};

export default function useSocket<S extends Socket = Socket>(
  path: string,
  endpoint: string,
  attach: (socket: S) => ReturnType<EffectCallback>,
  onFail?: (error: { message: string; code?: number }) => void,
) {
  const [socket, setSocket] = useState<S | null>(null);
  const socketRef = useRef<S | null>(null); // Same socket, for emit/flush
  const emitQueue = useRef([] as Parameters<S["emit"]>[]);
  const [isConnected, setConnected] = useState<boolean>(false);
  const [connectionId, setConnectionId] = useState(0);

  const updateIsConnected = useCallback(async () => {
    const current = socketRef.current;
    setConnected((c) => {
      if (debugSockets && c === !current?.connected)
        console.debug(`Socket connected at ${path} ${current?.id || ""}`);
      return !!current?.connected;
    });

    if (current?.connected) {
      if (debugSockets && emitQueue.current.length)
        console.debug(
          `Emptying emitter queue of ${emitQueue.current.length} items.`,
        );
      while (emitQueue.current.length && socketRef.current === current) {
        const args = emitQueue.current.shift();
        args && current.emit.apply(current, args as any);
        await new Promise((res) => setTimeout(res, Math.random() * 100)); // avoid overloading server after crash
      }
    }
  }, [path]);

  const disconnectFromSocket = useCallback(() => {
    const current = socketRef.current;
    if (!current) return setConnected(false);

    current.disconnect();
    current.io.off();
    current.off();
    socketRef.current = null;
    setSocket(null);
  }, []);

  const connectToSocket = useCallback(async () => {
    const res = await fetch(endpoint).catch((err) => {
      debugSockets && console.error("Error connecting sockets", err);
      return null;
    });
    disconnectFromSocket();

    if (res?.status !== 200) {
      debugSockets &&
        res &&
        console.error("Error connecting sockets", res.statusText, res.status);
      onFail &&
        onFail({
          message: "Unable to establish connection to server",
          code: res?.status,
        });
      return;
    }

    // `path` is the per-game namespace (e.g. /game/abc)
    // SOCKET_PATH is the shared engine.io transport endpoint
    const newSocket = io(path, { path: SOCKET_PATH, ...options }) as S;
    newSocket
      .on("connect", () => {
        setConnectionId((id) => id + 1);
        updateIsConnected();
      })
      .on("disconnect", updateIsConnected);

    onFail &&
      newSocket.io.on("reconnect_failed", () =>
        onFail({ message: "Unable to re-establish connection to server" }),
      );

    newSocket.on("error", (error) => {
      debugSockets && console.error("Sockets error:", error);
      disconnectFromSocket();
      onFail &&
        onFail({ message: "Connection interrupted, please refresh the page" });
      updateIsConnected();
    });

    newSocket.on("errorMsg", (message) => {
      if (!onFail || debugSockets) console.error("Sockets errorMsg:", message);
      onFail && onFail({ message });
    });

    socketRef.current = newSocket;
    setSocket(newSocket);
    updateIsConnected();
  }, [endpoint, path, disconnectFromSocket, updateIsConnected, onFail]);

  const emitOrQueue = useCallback((...args: Parameters<S["emit"]>) => {
    const current = socketRef.current;
    if (current?.connected) {
      current.emit.apply(current, args as any);
      return;
    }
    if (appendIfNotInList(emitQueue.current, args) === -1 && debugSockets)
      console.debug(
        `Cancelled duplicate emit: ${args.filter((a) => typeof a !== "function").join(", ")}`,
      );
  }, []);

  useEffect(() => {
    if (typeof window !== "undefined") connectToSocket();
    return disconnectFromSocket;
  }, [connectToSocket, disconnectFromSocket]);

  // Reattach to the live socket whenever it changes
  useEffect(() => {
    if (!socket) return;
    return attach(socket);
  }, [socket, attach]);

  return {
    isConnected,
    connectionId,
    socket,
    emit: emitOrQueue,
    reconnect: connectToSocket,
  };
}

export type SocketHook<S extends Socket = Socket> = ReturnType<
  typeof useSocket<S>
>;
