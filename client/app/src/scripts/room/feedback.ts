/**
 * Primitivos visuais da sala: referências do DOM, modal, shake,
 * input com erro e skeleton de tela cheia.
 *
 * Sem regra de negócio aqui — só mostra/esconde coisa.
 */

import { session } from "./state";

/** Referências do DOM usadas pelo fluxo da sala (nulas se o HTML mudar). */
export const playButton = document.getElementById("start-playing") as HTMLButtonElement | null;
export const confirmButton = document.getElementById("form_button") as HTMLButtonElement | null;
export const roomModal = document.querySelector("#room_modal") as HTMLElement | null;
export const roomSkeleton = document.getElementById("room_skeleton") as HTMLDivElement | null;
export const startScreen = document.getElementById("start-screen") as HTMLElement | null;

/**
 * Abre um modal do jogo (elemento com `data-modal`).
 * @param id Seletor do modal (ex.: `"#room_modal"`).
 */
export const openModal = (id: string): void => {
  const modal = document.querySelector(id) as HTMLElement | null;
  if (!modal?.hasAttribute("data-modal")) return;

  document.body.classList.add("overflow-hidden");
  modal.classList.remove("hidden");
};

/**
 * Liga/desliga o botão Jogar conforme a conexão.
 * @param enabled `true` quando conectado ao servidor.
 */
export const setPlayEnabled = (enabled: boolean): void => {
  if (!playButton) return;
  playButton.disabled = !enabled;
  playButton.classList.toggle("cursor-not-allowed", !enabled);
  playButton.classList.toggle("opacity-50", !enabled);
  playButton.classList.toggle("saturate-50", !enabled);
};

/**
 * Treme o elemento para indicar erro (remove/reaplica a classe).
 * @param element Alvo da animação.
 */
export const shake = (element: HTMLElement | null): void => {
  if (!element) return;
  element.classList.remove("animate-shake");
  void element.offsetWidth;
  element.classList.add("animate-shake");
  window.setTimeout(() => element.classList.remove("animate-shake"), 500);
};

/**
 * Destaca o input inválido + treme + foca. Limpa ao digitar.
 * @param input Campo com dado errado.
 */
export const markInvalid = (input: HTMLInputElement | null): void => {
  if (!input) return;
  input.classList.add("input-error");
  shake(input);
  input.focus({ preventScroll: false });
};

/**
 * Mostra/esconde o skeleton de tela cheia.
 * @param show `true` mostra, `false` esconde.
 */
export const showRoomSkeleton = (show: boolean): void => {
  if (!roomSkeleton) {
    if (confirmButton) confirmButton.disabled = show;
    return;
  }
  if (show) {
    roomSkeleton.classList.remove("hidden");
    roomSkeleton.classList.add("flex");
    document.body.classList.add("overflow-hidden");
  } else {
    roomSkeleton.classList.add("hidden");
    roomSkeleton.classList.remove("flex");
    document.body.classList.remove("overflow-hidden");
  }
  if (confirmButton) confirmButton.disabled = show;
};

/**
 * Encerra a espera: limpa o timer, esconde o skeleton e libera o botão
 * (1 clique por resposta do servidor).
 */
export const finishRoomLoading = (): void => {
  window.clearTimeout(session.serverTimer);
  session.serverTimer = 0;
  session.waitingServer = false;
  showRoomSkeleton(false);
};
