/**
 * WebSocket do jogo: conexão única com reconnect exponencial,
 * heartbeat (`ping`/`pong`) e eventos tipados por `type`.
 *
 * A identidade estável (`player_id` no `localStorage`) vai no `?id=`
 * para o servidor reconhecer a reconexão (mesma sala, mesmo lugar).
 */

/** Atraso base do reconnect (dobra a cada tentativa). */
const RECONNECT_BASE_MS = 1000;
/** Teto do atraso do reconnect. */
const RECONNECT_MAX_MS = 15000;
/** Intervalo do `ping` de heartbeat. */
const HEARTBEAT_MS = 25000;
/** Sem `pong` nesse tempo, derruba e reconecta. */
const PONG_TIMEOUT_MS = 60000;

/** Estado da conexão. */
export type SocketStatus = "connecting" | "connected" | "disconnected";

/** Mensagem do protocolo: `{ type, data? }`. */
export interface SocketMessage {
  type: string;
  data?: unknown;
}

/** Assinatura dos ouvintes de eventos. */
export type SocketHandler = (data?: unknown) => void;

declare const __SOCKET_URL__: string | undefined;

/** Config nativa lida sem depender do tipo global do Capacitor. */
interface NativeBridge {
  getConfig?: () => { socketUrl?: string };
}

/** @returns `socketUrl` da config nativa (APK) ou indefinido. */
const getNativeSocketUrl = (): string | undefined => {
  const bridge = (window as unknown as { Capacitor?: NativeBridge }).Capacitor;
  return bridge?.getConfig?.()?.socketUrl;
};

/**
 * Cria/lê a identidade estável do aparelho.
 * @returns id persistente usado como `?id=` no socket.
 */
const getPlayerId = (): string => {
  let id = window.localStorage.getItem("player_id");
  if (!id) {
    id = `${Math.random().toString(36).slice(2)}${Date.now().toString(36)}`;
    window.localStorage.setItem("player_id", id);
  }
  return id;
};

/**
 * Resolve a URL do socket: config nativa (APK) > build > `.env` > origem atual.
 * Sempre com `?id=` da identidade estável.
 */
const getSocketUrl = (): string => {
  const nativeSocketUrl = getNativeSocketUrl();
  let base: string;
  if (nativeSocketUrl) base = nativeSocketUrl;
  else if (typeof __SOCKET_URL__ !== "undefined" && __SOCKET_URL__) {
    base = __SOCKET_URL__;
  } else if (import.meta.env.VITE_SOCKET_URL) {
    base = import.meta.env.VITE_SOCKET_URL as string;
  } else {
    const protocol = window.location.protocol === "https:" ? "wss:" : "ws:";
    base = `${protocol}//${window.location.host}/ws`;
  }
  const separator = base.includes("?") ? "&" : "?";
  return `${base}${separator}id=${encodeURIComponent(getPlayerId())}`;
};

/** Gerencia UMA conexão com o servidor do jogo. */
class SocketManager {
  private socket: WebSocket | null = null;
  private status: SocketStatus = "disconnected";
  private reconnectAttempt = 0;
  private reconnectTimer = 0;
  private heartbeatTimer = 0;
  private lastPong = 0;
  private manualDisconnect = false;
  private listeners = new Map<string, Set<SocketHandler>>();

  constructor() {
    this.connect();
  }

  /** @returns `true` com socket aberto. */
  get isConnected(): boolean {
    return this.status === "connected";
  }

  /** @returns estado atual da conexão. */
  get connectionStatus(): SocketStatus {
    return this.status;
  }

  /**
   * Assina um evento (`type` da mensagem).
   * @returns função para cancelar a assinatura.
   */
  on(type: string, handler: SocketHandler): () => void {
    if (!this.listeners.has(type)) {
      this.listeners.set(type, new Set());
    }
    this.listeners.get(type)?.add(handler);
    return () => {
      this.listeners.get(type)?.delete(handler);
    };
  }

  /** Abre (ou reabre) a conexão. */
  connect(): void {
    if (this.socket && this.socket.readyState === WebSocket.OPEN) return;
    if (this.manualDisconnect) return;

    this.setStatus("connecting");

    const socket = new WebSocket(getSocketUrl());
    this.socket = socket;

    socket.addEventListener("open", () => {
      this.reconnectAttempt = 0;
      this.lastPong = Date.now();
      this.setStatus("connected");
      this.startHeartbeat();
      this.emit("connect");
    });

    socket.addEventListener("message", (event) => {
      try {
        const message = JSON.parse(event.data as string) as SocketMessage;
        if (message.type === "pong") {
          this.lastPong = Date.now();
          return;
        }
        this.emit(message.type, message.data);
      } catch {
        this.emit("raw", event.data);
      }
    });

    socket.addEventListener("error", () => {
      this.emit("error");
    });

    socket.addEventListener("close", () => {
      this.stopHeartbeat();
      this.socket = null;
      if (this.status === "connected") {
        this.emit("disconnect");
      }

      if (this.manualDisconnect) {
        this.setStatus("disconnected");
        return;
      }

      this.scheduleReconnect();
    });
  }

  /** Fecha e não reconecta sozinho. */
  disconnect(): void {
    this.manualDisconnect = true;
    window.clearTimeout(this.reconnectTimer);
    this.stopHeartbeat();
    if (this.socket) {
      this.socket.close();
      this.socket = null;
    }
    this.setStatus("disconnected");
    this.emit("disconnect");
  }

  /** Libera o reconnect manual e conecta. */
  reconnect(): void {
    this.manualDisconnect = false;
    window.clearTimeout(this.reconnectTimer);
    this.connect();
  }

  /**
   * Envia `{ type, data }` ao servidor.
   * @returns `false` se o socket não está aberto (chamador trata).
   */
  send(type: string, data?: unknown): boolean {
    if (!this.socket || this.socket.readyState !== WebSocket.OPEN) return false;
    this.socket.send(JSON.stringify({ type, data }));
    return true;
  }

  /** Agenda reconnect exponencial com teto. */
  private scheduleReconnect(): void {
    const delay = Math.min(RECONNECT_BASE_MS * 2 ** this.reconnectAttempt, RECONNECT_MAX_MS);
    this.reconnectAttempt += 1;
    this.setStatus("connecting");

    window.clearTimeout(this.reconnectTimer);
    this.reconnectTimer = window.setTimeout(() => {
      this.connect();
    }, delay);
  }

  /** `ping` periódico; sem `pong`, derruba para reconectar. */
  private startHeartbeat(): void {
    this.stopHeartbeat();
    this.heartbeatTimer = window.setInterval(() => {
      this.send("ping");
      if (Date.now() - this.lastPong > PONG_TIMEOUT_MS) {
        this.socket?.close();
      }
    }, HEARTBEAT_MS);
  }

  private stopHeartbeat(): void {
    window.clearInterval(this.heartbeatTimer);
    this.heartbeatTimer = 0;
  }

  private setStatus(status: SocketStatus): void {
    if (this.status === status) return;
    this.status = status;
    this.emit("status", status);
  }

  private emit(type: string, data?: unknown): void {
    this.listeners.get(type)?.forEach((handler) => {
      handler(data);
    });
  }
}

const socket = new SocketManager();

export default socket;
