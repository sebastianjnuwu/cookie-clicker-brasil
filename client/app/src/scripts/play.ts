/**
 * Orquestra o fluxo da sala: eventos do socket -> telas.
 *
 * Sem DOM direto e sem regra de negócio aqui — isso mora em `room/`:
 * - `room/state.ts`: sessão e constantes
 * - `room/feedback.ts`: shake, modal, skeleton
 * - `room/screens.ts`: lobby, jogo, ranking, countdown
 * - `room/lobby.ts`: lista de jogadores e avisos
 * - `room/join.ts`: form, validações e botões
 */

import { playClick } from "./sounds";
import { showToast } from "./toast";
import { translate } from "../locales/main";
import { getProfileReady, applyRoomProfile, getNickname, getAvatarSeed } from "./avatar";
import { isMatchRunning } from "./game";
import socket from "./socket";
import {
  FATAL_CODES,
  clearRoom,
  getSavedRoom,
  saveRoom,
  session,
  syncClock,
  type RoomSnapshot,
} from "./room/state";
import {
  finishRoomLoading,
  openModal,
  setPlayEnabled,
  shake,
  playButton,
} from "./room/feedback";
import {
  goToStartScreen,
  resetTransientUI,
  runCountdown,
  showGame,
  showLobby,
  showRanking,
} from "./room/screens";
import {
  announceRoomChanges,
  cancelHide,
  clearHideAll,
  initCopyButton,
  scheduleHide,
  updateLobbyUI,
} from "./room/lobby";
import { initJoinUI, sendJoinRequest } from "./room/join";

/** Conectado: id pronto, redesenha dono e reconecta na sala salva. */
socket.on("welcome", (data) => {
  const id = (data as { id?: string } | undefined)?.id;
  if (id) session.myId = id;
  if (session.currentRoom) updateLobbyUI(session.currentRoom);
  else if (!session.waitingServer && getSavedRoom() && getProfileReady()) {
    resetTransientUI();
    sendJoinRequest({
      nick: getNickname().trim(),
      avatar: getAvatarSeed(),
      mode: "join",
      code: getSavedRoom(),
    });
  }
});

/** Entrei: salva a sala e roteia pela situação (espera, jogo, fim). */
socket.on("room:joined", (data) => {
  if (!session.waitingServer) return;
  finishRoomLoading();
  const payload = data as { room?: RoomSnapshot; now?: number } | undefined;
  syncClock(payload?.now);
  const room = payload?.room;
  if (!room) {
    goToStartScreen();
    return;
  }
  session.currentRoom = room;
  saveRoom(room.code);
  clearHideAll();
  updateLobbyUI(room);
  if (room.state === "in_game") showGame();
  else if (room.state === "finished") showRanking(room);
  else showLobby(room);
  showToast(`${translate("ranking.roomCode")} ${room.code}`, "success", 2500);
});

/** A sala mudou: avisos, sumiço em 3s e troca de tela se virou o jogo. */
socket.on("room:update", (data) => {
  const payload = data as { room?: RoomSnapshot; now?: number } | undefined;
  syncClock(payload?.now);
  const room = payload?.room;
  if (!room || room.code !== getSavedRoom()) return;
  if (session.currentRoom && session.currentRoom.code !== room.code) clearHideAll();
  announceRoomChanges(session.currentRoom, room);
  for (const [id, p] of Object.entries(room.players ?? {})) {
    if (!p.offline) cancelHide(id);
    else scheduleHide(id, () => session.currentRoom && updateLobbyUI(session.currentRoom));
  }
  for (const id of Object.keys(session.currentRoom?.players ?? {})) {
    if (!room.players?.[id]) {
      scheduleHide(id, () => session.currentRoom && updateLobbyUI(session.currentRoom));
    }
  }
  const was = session.currentRoom?.state;
  session.currentRoom = room;
  updateLobbyUI(room);
  if (room.state === "in_game") showGame();
  else if (room.state === "finished") showRanking(room);
  else if (was && was !== "waiting") {
    if (session.waitingKind === "reset") finishRoomLoading();
    showLobby(room);
  }
});

/** Começou: vale pra TODA a sala; esconde tudo e só mostra o countdown. */
socket.on("room:started", (data) => {
  if (session.waitingServer) finishRoomLoading();
  const payload = data as { room?: RoomSnapshot; now?: number } | undefined;
  syncClock(payload?.now);
  const room = payload?.room;
  if (!room || (room.code !== getSavedRoom() && session.currentRoom?.code !== room.code)) return;
  session.currentRoom = room;
  saveRoom(room.code);
  updateLobbyUI(room);
  showToast(translate("general.start"), "success", 2500);
  document.querySelector("ui")?.setAttribute("style", "display: none;");
  runCountdown(() => {
    document.querySelector("ui")?.setAttribute("style", "display: block;");
    showGame();
  });
});

/** Terminou: ranking com o placar do servidor. */
socket.on("room:finished", (data) => {
  if (session.waitingServer) finishRoomLoading();
  const payload = data as { room?: RoomSnapshot; now?: number } | undefined;
  syncClock(payload?.now);
  const room = payload?.room;
  if (!room || room.code !== getSavedRoom()) return;
  session.currentRoom = room;
  showRanking(room);
  showToast(translate("err_message.ROOM_STATE_ERROR_FINISHED"), "info", 3500);
});

/** Saí: limpa tudo e volta ao início. */
socket.on("room:left", () => {
  if (session.waitingServer) finishRoomLoading();
  session.currentRoom = null;
  clearRoom();
  goToStartScreen();
});

socket.on("status", (status) => {
  setPlayEnabled(status === "connected");
});

/** Placar confirmado pelo servidor (ciclos de `room:click`). */
socket.on("room:score", (data) => {
  const you = (data as { you?: number } | undefined)?.you;
  if (typeof you === "number") session.lastSyncedScore = you;
});

/** Erro: no jogo mostra e segue; na espera, erro ao entrar volta ao início. */
socket.on("room:error", (data) => {
  const code = (data as { code?: string } | undefined)?.code;
  if (!session.waitingServer && isMatchRunning() && code) {
    const now = Date.now();
    if (now - session.lastClickErrorToast > 5000) {
      session.lastClickErrorToast = now;
      showToast(translate(`err_message.${code}`) || code, "error", 3500);
    }
    return;
  }
  if (!session.waitingServer) return;
  const kind = session.waitingKind;
  finishRoomLoading();
  if (code && FATAL_CODES.has(code)) clearRoom();
  const message =
    (code && translate(`err_message.${code}`)) || translate("room.no_connected");
  showToast(message, "error", 3500);
  if (kind === "join") goToStartScreen();
});

socket.on("connect", () => {
  setPlayEnabled(true);
});

/** Caiu: limpa o transitório e congela a partida (reconexão retoma). */
socket.on("disconnect", () => {
  setPlayEnabled(false);
  resetTransientUI();
  if (session.waitingServer) {
    if (session.waitingKind === "start" && session.currentRoom) {
      updateLobbyUI(session.currentRoom);
    } else {
      goToStartScreen();
    }
  }
  showToast(translate("socket.disconnectedToServer"), "error", 3500);
});

/** Botão Jogar: exige conexão + perfil, depois abre as opções da sala. */
playButton?.addEventListener("click", () => {
  playClick();
  if (!socket.isConnected) {
    shake(playButton);
    showToast(translate("socket.offlineCannotPlay"), "error", 3500);
    return;
  }
  if (!getProfileReady()) {
    shake(playButton);
    showToast(translate("room.needProfile"), "error", 3500);
    openModal("#avatar_modal");
    return;
  }
  applyRoomProfile();
  openModal("#room_modal");
});

initCopyButton();
initJoinUI();
