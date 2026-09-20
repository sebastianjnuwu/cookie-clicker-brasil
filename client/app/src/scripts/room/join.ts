/**
 * Entrada na sala: valida o form (com shake no erro), envia `room:join`
 * com trava de clique único, `room:start` (só dono) e `room:leave`.
 */

import { playClick } from "../sounds";
import { showToast } from "../toast";
import { translate } from "../../locales/main";
import { getNickname, getAvatarSeed } from "../avatar";
import socket from "../socket";
import {
  MAX_PLAYERS,
  MAX_TIME,
  MIN_PLAYERS,
  MIN_TIME,
  SERVER_TIMEOUT_MS,
  getSavedRoom,
  session,
} from "./state";
import {
  confirmButton,
  markInvalid,
  openModal,
  shake,
  showRoomSkeleton,
  finishRoomLoading,
} from "./feedback";
import { goToStartScreen } from "./screens";
import { updateLobbyUI } from "./lobby";

const codeContainer = document.getElementById("code_container") as HTMLDivElement | null;
const gameContainer = document.getElementById("game_container") as HTMLDivElement | null;
const optionInputs = Array.from(
  document.querySelectorAll<HTMLInputElement>('input[name="option_game"]'),
);
const publicRoomInput = document.getElementById("room_public") as HTMLInputElement | null;
const roomCodeInput = document.getElementById("room_code") as HTMLInputElement | null;
const roomTimeInput = document.getElementById("room_time") as HTMLInputElement | null;
const playerLimitInput = document.getElementById("player_limit") as HTMLInputElement | null;

/** Alterna os campos do form conforme a opção (entrar/criar/aleatória). */
const updateRoomOptions = (): void => {
  const selected = optionInputs.find((input) => input.checked)?.value;
  if (codeContainer) codeContainer.classList.toggle("hidden", selected !== "join");
  if (gameContainer) gameContainer.classList.toggle("hidden", selected !== "create");
};

/**
 * Valida o código de 6 letras/números para entrar em sala.
 * @returns `true` se pode enviar ao servidor.
 */
const validateJoinCode = (): boolean => {
  const code = (roomCodeInput?.value ?? "").trim();
  if (code.length === 6) return true;
  markInvalid(roomCodeInput);
  shake(confirmButton);
  showToast(translate("room.no_room_code"), "error", 3500);
  return false;
};

/**
 * Valida tempo (10s–600s) e limite (2–50) para criar sala.
 * @returns `true` se pode enviar ao servidor.
 */
const validateCreateFields = (): boolean => {
  const time = Number(roomTimeInput?.value);
  if (!roomTimeInput?.value || Number.isNaN(time)) {
    markInvalid(roomTimeInput);
    shake(confirmButton);
    showToast(translate("room.no_room_time"), "error", 3500);
    return false;
  }
  if (time < MIN_TIME || time > MAX_TIME) {
    markInvalid(roomTimeInput);
    shake(confirmButton);
    showToast(translate("room.time_check"), "error", 3500);
    return false;
  }

  const limit = Number(playerLimitInput?.value);
  if (!playerLimitInput?.value || Number.isNaN(limit)) {
    markInvalid(playerLimitInput);
    shake(confirmButton);
    showToast(translate("room.room_limit_min"), "error", 3500);
    return false;
  }
  if (limit < MIN_PLAYERS) {
    markInvalid(playerLimitInput);
    shake(confirmButton);
    showToast(translate("room.room_limit_min"), "error", 3500);
    return false;
  }
  if (limit > MAX_PLAYERS) {
    markInvalid(playerLimitInput);
    shake(confirmButton);
    showToast(translate("room.room_limit_max"), "error", 3500);
    return false;
  }
  return true;
};

/**
 * Valida conforme a opção marcada. Treme botão + input errado.
 * @returns `true` se pode enviar ao servidor.
 */
const validateRoomForm = (): boolean => {
  const selected = optionInputs.find((input) => input.checked)?.value ?? "create";
  if (selected === "join") return validateJoinCode();
  if (selected === "create") return validateCreateFields();
  // room_random: sem campos para validar.
  return true;
};

/**
 * Monta o payload do `room:join` conforme a opção marcada.
 * @returns campos do modo + nick/avatar do perfil.
 */
const buildJoinPayload = (): Record<string, unknown> => {
  const selected = optionInputs.find((input) => input.checked)?.value ?? "create";
  const base = { nick: getNickname().trim(), avatar: getAvatarSeed() };
  if (selected === "join") {
    return { ...base, mode: selected, code: (roomCodeInput?.value ?? "").trim() };
  }
  if (selected === "create") {
    return {
      ...base,
      mode: selected,
      time: Number(roomTimeInput?.value),
      limit: Number(playerLimitInput?.value),
      public: publicRoomInput?.checked ?? false,
    };
  }
  return { ...base, mode: selected };
};
/** Arma o timeout de segurança da espera (volta ao início se o servidor calar). */
const armServerTimeout = (fallback: () => void): void => {
  window.clearTimeout(session.serverTimer);
  session.serverTimer = window.setTimeout(() => {
    if (!session.waitingServer) return;
    finishRoomLoading();
    showToast(translate("socket.offlineCannotPlay"), "error", 3500);
    fallback();
  }, SERVER_TIMEOUT_MS);
};

/**
 * Envia `room:join` com trava de clique único + skeleton até responder.
 * @param payload Campos conforme o modo (code | time/limit/public).
 */
export const sendJoinRequest = (payload: Record<string, unknown>): void => {
  if (session.waitingServer || !socket.isConnected) return;
  session.waitingServer = true;
  session.waitingKind = "join";
  document.querySelector("#room_modal")?.classList.add("hidden");
  document.body.classList.remove("overflow-hidden");
  showRoomSkeleton(true);

  if (!socket.send("room:join", payload)) {
    finishRoomLoading();
    showToast(translate("socket.offlineCannotPlay"), "error", 3500);
    goToStartScreen();
    return;
  }

  armServerTimeout(goToStartScreen);
};

/**
 * Pede início (`room:start`, lobby) ou continuar (`room:reset`, ranking).
 * Servidor barra quem não é dono.
 */
const requestStart = (button: HTMLButtonElement | null, event: "room:start" | "room:reset"): void => {
  playClick();
  if (session.waitingServer) return;
  const code = session.currentRoom?.code ?? getSavedRoom();
  if (!socket.isConnected || !code) {
    shake(button);
    showToast(translate("socket.offlineCannotPlay"), "error", 3500);
    return;
  }
  session.waitingServer = true;
  session.waitingKind = event === "room:reset" ? "reset" : "start";
  showRoomSkeleton(true);

  if (!socket.send(event, { code })) {
    finishRoomLoading();
    showToast(translate("socket.offlineCannotPlay"), "error", 3500);
    return;
  }

  armServerTimeout(() => undefined);
};

/** Sair da sala: avisa o servidor, limpa a sala salva e volta ao início. */
const leaveRoom = (): void => {
  playClick();
  socket.send("room:leave");
  if (session.waitingServer) finishRoomLoading();
  session.currentRoom = null;
  updateLobbyUI(null);
  goToStartScreen();
};

/** Liga form, botões e travas de digitação (chamar uma vez). */
export const initJoinUI = (): void => {
  optionInputs.forEach((input) => {
    input.addEventListener("change", () => {
      playClick();
      updateRoomOptions();
    });
  });

  publicRoomInput?.addEventListener("change", playClick);

  roomCodeInput?.addEventListener("input", () => {
    if (!roomCodeInput) return;
    roomCodeInput.classList.remove("input-error");
    const sanitized = roomCodeInput.value
      .toUpperCase()
      .replace(/[^A-Z0-9]/g, "")
      .slice(0, 6);
    if (roomCodeInput.value !== sanitized) roomCodeInput.value = sanitized;
  });

  // Tempo: só dígitos, teto 600 (10 min). Limite: só dígitos, teto 50.
  roomTimeInput?.addEventListener("input", () => {
    if (!roomTimeInput) return;
    roomTimeInput.classList.remove("input-error");
    const digits = roomTimeInput.value.replace(/\D/g, "").slice(0, 3);
    const num = digits === "" ? NaN : Number(digits);
    const next = Number.isNaN(num) ? "" : String(Math.min(num, MAX_TIME));
    if (roomTimeInput.value !== next) roomTimeInput.value = next;
  });
  playerLimitInput?.addEventListener("input", () => {
    if (!playerLimitInput) return;
    playerLimitInput.classList.remove("input-error");
    const digits = playerLimitInput.value.replace(/\D/g, "").slice(0, 2);
    const num = digits === "" ? NaN : Number(digits);
    const next = Number.isNaN(num) ? "" : String(Math.min(num, MAX_PLAYERS));
    if (playerLimitInput.value !== next) playerLimitInput.value = next;
  });

  confirmButton?.addEventListener("click", () => {
    playClick();
    if (session.waitingServer) return;
    if (!socket.isConnected) {
      shake(confirmButton);
      showToast(translate("socket.offlineCannotPlay"), "error", 3500);
      return;
    }
    if (!validateRoomForm()) return;

    const nick = getNickname().trim();
    if (!nick) {
      shake(confirmButton);
      showToast(translate("room.needProfile"), "error", 3500);
      openModal("#avatar_modal");
      return;
    }

    // Fecha o modal e mostra o skeleton até o servidor responder (clique único, sem spinner).
    sendJoinRequest(buildJoinPayload());
  });

  const startGameButton = document.getElementById("start_game") as HTMLButtonElement | null;
  const restartButton = document.getElementById("room_restart") as HTMLButtonElement | null;
  startGameButton?.addEventListener("click", () => requestStart(startGameButton, "room:start"));
  restartButton?.addEventListener("click", () => requestStart(restartButton, "room:reset"));

  document.getElementById("leave_room")?.addEventListener("click", leaveRoom);
  document.getElementById("game_exit")?.addEventListener("click", leaveRoom);

  updateRoomOptions();
};
