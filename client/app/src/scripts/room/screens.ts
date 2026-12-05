/**
 * Telas do fluxo da sala: uma por vez (lobby, jogo ou ranking).
 *
 * Toda troca passa por `showUiScreen`, que liga UMA e apaga as outras —
 * isso mata a sobreposição (lobby + ranking + jogo juntos).
 * Inclui countdown 3-2-1 e reset de UI transitória na reconexão.
 */

import { playJoin, playNotify } from "../sounds";
import { translate } from "../../locales/main";
import { startMatch, stopMatch, isMatchRunning } from "../game";
import { session, serverNow, type RoomPlayer, type RoomSnapshot } from "./state";
import { roomModal, startScreen, finishRoomLoading } from "./feedback";
import { updateLobbyUI, clearHideAll } from "./lobby";

/** Telas possíveis dentro do `<ui>`. */
export type UiScreen = "lobby" | "game" | "ranking" | "none";

const uiScreens = { lobby: "lobby_waiting", game: "game", ranking: "ranking" } as const;

/** Geração do countdown: reconexão invalida a contagem antiga. */
let countdownGen = 0;

/** Esconde splash, menu e todos os modais (estado limpo atrás da UI). */
const hideOverlays = (): void => {
  document.getElementById("splash-screen")?.classList.add("hidden");
  const start = document.getElementById("start-screen");
  if (start) {
    start.classList.add("hidden");
    start.style.display = "none";
  }
  for (const modal of document.querySelectorAll("[data-modal]")) {
    modal.classList.add("hidden");
    modal.classList.remove("flex");
  }
  document.body.classList.remove("overflow-hidden");
};

/**
 * Mostra UMA tela e esconde as outras (acaba a sobreposição).
 * Toda tela de jogo esconde splash, menu e modais — nunca empilha.
 * @param name Qual tela acender (`"none"` apaga o `<ui>` todo).
 */
export const showUiScreen = (name: UiScreen): void => {
  if (name === "none") {
    document.querySelector("ui")?.setAttribute("style", "display: none;");
    for (const id of Object.values(uiScreens)) {
      const el = document.getElementById(id);
      if (!el) continue;
      el.classList.add("hidden");
      el.classList.remove("flex");
    }
    return;
  }
  hideOverlays();
  document.querySelector("ui")?.setAttribute("style", "display: block;");
  for (const [key, id] of Object.entries(uiScreens)) {
    const el = document.getElementById(id);
    if (!el) continue;
    const active = key === name;
    el.classList.toggle("hidden", !active);
    el.classList.toggle("flex", active);
  }
};

/**
 * Limpa UI transitória (skeleton, countdown, espera) sem mexer na sala.
 * Usado ao desconectar/reconectar para não empilhar telas.
 */
export const resetTransientUI = (): void => {
  countdownGen += 1;
  const countdown = document.getElementById("countdown-container");
  countdown?.classList.add("hidden");
  countdown?.setAttribute("style", "display: none;");
  finishRoomLoading();
};

/** Volta para a tela inicial (menu com o botão Jogar). */
export const goToStartScreen = (): void => {
  stopMatch();
  matchKey = "";
  resetTransientUI();
  roomModal?.classList.add("hidden");
  showUiScreen("none");
  document.getElementById("splash-screen")?.classList.add("hidden");
  clearHideAll();
  session.currentRoom = null;
  if (startScreen) {
    startScreen.classList.remove("hidden");
    startScreen.style.display = "flex";
  }
  document.body.classList.remove("overflow-hidden");
};

/**
 * Mostra a UI de aguardando partida (lobby).
 * @param room Foto atual da sala.
 */
export const showLobby = (room: RoomSnapshot): void => {
  updateLobbyUI(room);
  stopMatch();
  matchKey = "";
  resetTransientUI();
  roomModal?.classList.add("hidden");
  if (startScreen) {
    startScreen.classList.add("hidden");
    startScreen.style.display = "none";
  }
  document.getElementById("splash-screen")?.classList.add("hidden");
  showUiScreen("lobby");
  document.body.classList.remove("overflow-hidden");
};

/**
 * Mostra a área do jogo e começa a partida.
 * Tempo restante e placar vêm do SERVIDOR: F5 no meio não zera nada.
 * O CPS é taxa ao vivo (recompõe em 1s clicando).
 * Updates repetidos NÃO reiniciam a partida em andamento.
 */
let matchKey = "";
export const showGame = (): void => {
  resetTransientUI();
  showUiScreen("game");
  const room = session.currentRoom;
  if (!room) return;
  const key = `${room.code}:${room.startedAt}`;
  if (isMatchRunning() && key === matchKey) return;
  matchKey = key;
  const total = room.time > 0 ? room.time : 60;
  const elapsed = room.startedAt ? Math.floor((serverNow() - room.startedAt) / 1000) : 0;
  const remaining = Math.min(total, Math.max(1, total - elapsed));
  const base = (session.myId && room.players[session.myId]?.score) || 0;
  startMatch(remaining, base);
};

/**
 * Countdown 3-2-1 com som e depois o jogo.
 * Morre sozinho se reconectar no meio (geração).
 * @param done Chamado ao fim da contagem.
 */
export const runCountdown = (done: () => void): void => {
  const container = document.getElementById("countdown-container");
  const label = document.getElementById("countdown");
  const gen = countdownGen;
  if (!container || !label) {
    done();
    return;
  }
  const alive = (): boolean => gen === countdownGen;
  const steps = ["3", "2", "1"];
  container.classList.remove("hidden");
  container.classList.add("flex");
  container.setAttribute("style", "display: flex;");
  let i = 0;
  const tick = (): void => {
    if (!alive()) return;
    if (i < steps.length) {
      label.textContent = steps[i];
      playNotify();
      i += 1;
      window.setTimeout(tick, 800);
      return;
    }
    label.textContent = translate("general.start");
    playJoin();
    window.setTimeout(() => {
      if (!alive()) return;
      container.classList.add("hidden");
      container.classList.remove("flex");
      container.setAttribute("style", "display: none;");
      done();
    }, 800);
  };
  tick();
};

/**
 * Linha do ranking: posição, avatar, nick e pontos (com fallback de avatar).
 */
const renderRankingRow = (
  id: string,
  player: RoomPlayer,
  position: number,
): HTMLLIElement => {
  const li = document.createElement("li");
  li.className =
    "mb-2 flex items-center gap-3 rounded-xl border-2 border-[var(--text-color-dark)] bg-[var(--layout)] px-3 py-2 text-left";
  const pos = document.createElement("span");
  pos.className =
    "w-8 shrink-0 text-center text-[0.7rem] font-bold text-[var(--text-color-dark)]";
  pos.textContent = `${position}º`;
  const img = document.createElement("img");
  img.alt = player.nick;
  img.src = `https://api.dicebear.com/10.x/moods/svg?seed=${encodeURIComponent(player.avatar || player.nick)}&size=64`;
  img.className =
    "h-9 w-9 shrink-0 rounded-full border-2 border-[var(--text-color-dark)] bg-[var(--layout-dark)]";
  img.draggable = false;
  img.onerror = (): void => {
    img.onerror = null;
    img.src = "./favicon.ico";
  };
  const name = document.createElement("span");
  name.className =
    "min-w-0 flex-1 truncate text-[0.55rem] font-bold text-[var(--text-color-dark)]";
  name.textContent = player.nick + (id === session.myId ? " (você)" : "");
  const score = document.createElement("span");
  score.className = "shrink-0 text-[0.6rem] font-bold text-[var(--btn-primary-bg)]";
  score.textContent = String(player.score);
  li.append(pos, img, name, score);
  return li;
};

/**
 * Fim da partida: ranking ordenado + Revanche só pro dono.
 * @param room Foto final da sala (com placares do servidor).
 */
export const showRanking = (room: RoomSnapshot): void => {
  stopMatch();
  matchKey = "";
  resetTransientUI();
  showUiScreen("ranking");
  // Revanche só pro dono (sem id não mostra pra ninguém).
  const restartButton = document.getElementById("room_restart");
  const isHost = session.myId !== "" && room.hostId === session.myId;
  restartButton?.classList.toggle("hidden", !isHost);
  restartButton?.classList.toggle("flex", isHost);
  const listEl = document.getElementById("ranking-list");
  if (listEl) {
    listEl.innerHTML = "";
    const players = Object.entries(room.players ?? {}).sort((a, b) => b[1].score - a[1].score);
    players.forEach(([id, p], index) => {
      listEl.append(renderRankingRow(id, p, index + 1));
    });
  }
};
