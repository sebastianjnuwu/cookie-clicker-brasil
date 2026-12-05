/**
 * Estado de sessão da sala multiplayer (cliente).
 *
 * Guarda quem sou, onde estou e o que estou aguardando do servidor.
 * A sala atual persiste em `localStorage` para reconectar sozinho (F5/queda).
 */

/** Regras da sala (espelham o servidor): tempo 10s–600s, players 2–50. */
export const MIN_TIME = 10;
export const MAX_TIME = 600;
export const MIN_PLAYERS = 2;
export const MAX_PLAYERS = 50;

/** Chave da sala salva no aparelho. */
export const ROOM_KEY = "room_code";

/** Tempo máximo esperando o servidor antes de voltar ao início. */
export const SERVER_TIMEOUT_MS = 3000;

/** Cards de quem saiu somem da lista após esse tempo (se não voltar). */
export const HIDE_AFTER_MS = 3000;

/**
 * Códigos fatais: a sala não existe mais, não adianta tentar de novo.
 * Nesses casos o código salvo é apagado.
 */
export const FATAL_CODES = new Set([
  "ROOM_NOT_FOUND",
  "ROOM_STATE_ERROR_FINISHED",
  "NICK_REQUIRED",
  "NICK_INVALID",
  "INVALID_ROOM_CODE",
  "INVALID_MODE",
]);

/** Jogador dentro da sala (espelha o snapshot do servidor). */
export interface RoomPlayer {
  nick: string;
  avatar?: string;
  score: number;
  offline?: boolean;
}

/** Foto da sala enviada pelo servidor (`room:joined`, `room:update`, ...). */
export interface RoomSnapshot {
  code: string;
  hostId: string;
  time: number;
  limit: number;
  state: string;
  /** Início da partida em ms (base do tempo restante). */
  startedAt: number;
  players: Record<string, RoomPlayer>;
}

/** O que estou aguardando do servidor (trava de clique único). */
export type WaitingKind = "join" | "start" | "reset" | null;

/**
 * Sessão mutável compartilhada entre os módulos da sala.
 * Um objeto único para não quebrar referência entre módulos.
 */
export const session = {
  /** Meu id de conexão (vem no `welcome`). */
  myId: "",
  /** Sala atual (null = fora de sala). */
  currentRoom: null as RoomSnapshot | null,
  /** Trava de clique único: só libera quando o servidor responder (ou falhar). */
  waitingServer: false,
  /** Qual pedido está pendente. */
  waitingKind: null as WaitingKind,
  /** Timer de segurança da espera. */
  serverTimer: 0,
  /** Último placar confirmado pelo servidor (`room:score`). */
  lastSyncedScore: 0,
  /** Throttle do toast de erro no meio da partida. */
  lastClickErrorToast: 0,
  /** Diferença servidor - aparelho em ms (corrige o timer). */
  timeOffsetMs: 0,
};

/**
 * Sincroniza o relógio com o `now` do servidor.
 * @param serverNow Ms do servidor (vem em toda resposta de sala).
 */
export const syncClock = (serverNow: unknown): void => {
  if (typeof serverNow === "number" && Number.isFinite(serverNow)) {
    session.timeOffsetMs = serverNow - Date.now();
  }
};

/** @returns agora no relógio do servidor (ms). */
export const serverNow = (): number => Date.now() + session.timeOffsetMs;

/** @returns código da sala salva no aparelho (ou ""). */
export const getSavedRoom = (): string => window.localStorage.getItem(ROOM_KEY) ?? "";

/** Salva o código da sala no aparelho. */
export const saveRoom = (code: string): void => window.localStorage.setItem(ROOM_KEY, code);

/** Apaga a sala salva do aparelho. */
export const clearRoom = (): void => window.localStorage.removeItem(ROOM_KEY);
