/**
 * Lobby (sala de espera): lista de jogadores, contador, barra de lotação,
 * botão de iniciar (só o dono), sumiço em 3s de quem saiu e avisos
 * com som de entrou/saiu/virou dono.
 */

import { playClick, playJoin, playNotify } from "../sounds";
import { showToast } from "../toast";
import { translate } from "../../locales/main";
import { getNickname } from "../avatar";
import { HIDE_AFTER_MS, session, getSavedRoom, type RoomPlayer, type RoomSnapshot } from "./state";

/** Timers do sumiço (id do player -> timer). */
const pendingHide = new Map<string, number>();

/** Ids já escondidos da lista. */
const hiddenIds = new Set<string>();

/**
 * Cancela o sumiço de um jogador (voltou antes dos 3s).
 * @param id Id de conexão do jogador.
 */
export const cancelHide = (id: string): void => {
  const timer = pendingHide.get(id);
  if (timer !== undefined) {
    window.clearTimeout(timer);
    pendingHide.delete(id);
  }
  hiddenIds.delete(id);
};

/** Cancela todos os sumiços (troca de sala/tela). */
export const clearHideAll = (): void => {
  for (const timer of pendingHide.values()) window.clearTimeout(timer);
  pendingHide.clear();
  hiddenIds.clear();
};

/**
 * Agenda o sumiço do card em 3s (quem saiu sem voltar).
 * @param id Id de conexão do jogador.
 * @param rerender Chamado ao esconder para redesenhar a lista.
 */
export const scheduleHide = (id: string, rerender: () => void): void => {
  if (hiddenIds.has(id) || pendingHide.has(id)) return;
  pendingHide.set(
    id,
    window.setTimeout(() => {
      pendingHide.delete(id);
      hiddenIds.add(id);
      rerender();
    }, HIDE_AFTER_MS),
  );
};

/** Monta a URL do avatar (DiceBear) com fallback local se quebrar. */
const avatarImg = (nick: string, avatar: string | undefined): HTMLImageElement => {
  const img = document.createElement("img");
  img.alt = nick;
  img.src = `https://api.dicebear.com/10.x/moods/svg?seed=${encodeURIComponent(avatar || nick)}&size=64`;
  img.className =
    "h-9 w-9 shrink-0 rounded-full border-2 border-[var(--text-color-dark)] bg-[var(--layout-dark)]";
  img.draggable = false;
  img.onerror = (): void => {
    img.onerror = null;
    img.src = "./favicon.ico";
  };
  return img;
};

/**
 * Monta a linha de um jogador: avatar, nick, coroa do dono.
 * Offline fica apagado; quem saiu some em 3s (fora daqui).
 */
const renderPlayerRow = (
  id: string,
  player: RoomPlayer,
  isHost: boolean,
): HTMLLIElement => {
  const li = document.createElement("li");
  li.className =
    "flex items-center gap-3 rounded-xl border-2 border-[var(--text-color-dark)] bg-[var(--layout)] px-3 py-2" +
    (player.offline ? " opacity-50 saturate-50" : "");
  const name = document.createElement("span");
  name.className =
    "min-w-0 flex-1 truncate text-[0.55rem] font-bold text-[var(--text-color-dark)]";
  name.textContent = player.nick + (id === session.myId ? " (você)" : "");
  li.append(avatarImg(player.nick, player.avatar), name);
  if (isHost) {
    const crown = document.createElement("i");
    crown.className = "fas fa-crown shrink-0 text-sm text-[var(--btn-primary-bg)]";
    li.append(crown);
  }
  return li;
};

/**
 * Atualiza o lobby: código, online/limite, barra, lista e botão do dono.
 * Quem saiu some em 3s; a lista desliza com vários players.
 * @param room Foto da sala (null esconde o botão de iniciar).
 */
export const updateLobbyUI = (room: RoomSnapshot | null): void => {
  const lobbyCodeEl = document.getElementById("lobby_code");
  const onlineEl = document.getElementById("online");
  const maxEl = document.getElementById("max");
  const fillEl = document.getElementById("lobby_fill");
  const listEl = document.getElementById("lobby_players");
  const hostBadge = document.getElementById("lobby_host_badge");
  const startButton = document.getElementById("start_game") as HTMLButtonElement | null;

  if (!room) {
    startButton?.classList.add("hidden");
    return;
  }
  if (lobbyCodeEl) lobbyCodeEl.textContent = room.code;
  const players = Object.entries(room.players ?? {}).sort((a, b) =>
    a[1].nick.localeCompare(b[1].nick),
  );
  const online = players.filter(([, p]) => !p.offline).length;
  if (onlineEl) onlineEl.textContent = String(online);
  if (maxEl) maxEl.textContent = String(room.limit);
  if (fillEl) fillEl.style.width = `${Math.min(100, (online / Math.max(1, room.limit)) * 100)}%`;

  // Só o dono inicia; os outros esperam.
  const isHost = session.myId !== "" && room.hostId === session.myId && room.state === "waiting";
  startButton?.classList.toggle("hidden", !isHost);
  hostBadge?.classList.toggle("hidden", !isHost);

  if (listEl) {
    listEl.innerHTML = "";
    for (const [id, p] of players) {
      if (hiddenIds.has(id)) continue;
      listEl.append(renderPlayerRow(id, p, id === room.hostId));
    }
  }
};

/**
 * Compara sala anterior x nova: toast + som de entrou/saiu/virou dono.
 * Ignora a si mesmo e a primeira carga (sem anterior).
 * @param prev Foto anterior (null = primeira vez, sem aviso).
 * @param next Foto nova.
 */
export const announceRoomChanges = (prev: RoomSnapshot | null, next: RoomSnapshot): void => {
  if (!prev) return;
  const myNick = getNickname().trim().toLowerCase();
  const prevPlayers = prev.players ?? {};
  const nextPlayers = next.players ?? {};
  const msg = (key: string, nick: string): string =>
    translate(key).replace("{{room_player}}", nick);

  for (const [id, p] of Object.entries(nextPlayers)) {
    if (p.nick.toLowerCase() === myNick) continue;
    const before = prevPlayers[id];
    if (!before) {
      showToast(msg("room.message.join", p.nick), "info", 3000);
      playJoin();
    } else if (before.offline && !p.offline) {
      showToast(msg("room.message.rejoin", p.nick), "info", 3000);
      playJoin();
    }
  }

  for (const [id, p] of Object.entries(prevPlayers)) {
    if (p.nick.toLowerCase() === myNick) continue;
    const after = nextPlayers[id];
    if (!after || (!p.offline && after.offline)) {
      showToast(msg("room.message.leave", p.nick), "info", 3000);
      playNotify();
    }
  }

  if (prev.hostId !== next.hostId) {
    const host = nextPlayers[next.hostId];
    if (host && host.nick.toLowerCase() !== myNick) {
      showToast(msg("room.message.newHost", host.nick), "info", 3000);
      playNotify();
    }
  }
};

/** Liga o botão de copiar o código da sala (uma vez). */
export const initCopyButton = (): void => {
  document.getElementById("copy_code")?.addEventListener("click", () => {
    playClick();
    const code = session.currentRoom?.code ?? getSavedRoom();
    if (!code) return;
    void navigator.clipboard?.writeText(code).then(
      () => showToast(translate("room.codeCopied"), "success", 2000),
      () => showToast(code, "info", 2500),
    );
  });
};
