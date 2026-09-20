/**
 * Partida: timer regressivo, contador de cookies, CPS ao vivo e envio
 * dos cliques ao servidor em levas.
 *
 * O placar exibido parte da base do servidor (`room.players[eu].score`),
 * então F5 no meio não perde ponto. O CPS é taxa local (último 1s).
 */

import socket from "./socket";
import { playClick } from "./sounds";

/** Janela do CPS em ms. */
const CPS_WINDOW_MS = 1000;
/** Atualização do CPS em ms. */
const CPS_TICK_MS = 250;
/** Envio dos cliques acumulados em ms. */
const SEND_TICK_MS = 2000;
/** Teto por leva (espelha `MaxClicksPerMessage` do servidor). */
const MAX_PER_FLUSH = 50;
/** Duração do "+1" flutuante em ms. */
const FLOATER_TTL_MS = 700;

let running = false;
let clicks = 0;
let clickTimes: number[] = [];
let remaining = 0;
let pendingSend = 0;
let timerHandle = 0;
let cpsHandle = 0;
let sendHandle = 0;

const cookiesEl = (): HTMLElement | null => document.getElementById("click-cookie");
const cpsEl = (): HTMLElement | null => document.getElementById("cps");
const timerEl = (): HTMLElement | null => document.getElementById("timer");

/** @returns segundos como `m:ss`. */
const formatTime = (total: number): string =>
  `${Math.floor(total / 60)}:${String(total % 60).padStart(2, "0")}`;

const renderCounts = (): void => {
  const el = cookiesEl();
  if (el) el.textContent = String(clicks);
};

/** Recalcula o CPS (cliques dentro da janela) e desenha. */
const renderCps = (): void => {
  const now = Date.now();
  clickTimes = clickTimes.filter((t) => now - t < CPS_WINDOW_MS);
  const el = cpsEl();
  if (el) el.textContent = String(clickTimes.length);
};

const renderTimer = (): void => {
  const el = timerEl();
  if (el) el.textContent = formatTime(remaining);
};

/** Envia o acumulado (no máx por leva) para o servidor somar. */
const flushClicks = (): void => {
  if (!running || pendingSend <= 0 || !socket.isConnected) return;
  const count = Math.min(pendingSend, MAX_PER_FLUSH);
  pendingSend -= count;
  socket.send("room:click", { count });
};

/** Para os intervalos da partida (idempotente). */
const clearTimers = (): void => {
  window.clearInterval(timerHandle);
  window.clearInterval(cpsHandle);
  window.clearInterval(sendHandle);
  timerHandle = 0;
  cpsHandle = 0;
  sendHandle = 0;
};

/** Spawna o "+1" flutuante onde o dedo tocou. */
const spawnFloater = (x: number, y: number): void => {
  const floater = document.createElement("span");
  floater.className = "click-floater";
  floater.textContent = "+1";
  floater.style.left = `${x}px`;
  floater.style.top = `${y}px`;
  document.body.appendChild(floater);
  window.setTimeout(() => floater.remove(), FLOATER_TTL_MS);
};

/**
 * Começa a partida: timer regressivo, CPS e envio de cliques.
 * @param seconds Tempo restante (servidor manda o que falta, não o total).
 * @param base Placar já somado no servidor (rejoin não perde ponto).
 */
export const startMatch = (seconds: number, base = 0): void => {
  stopMatch();
  running = true;
  clicks = base;
  clickTimes = [];
  pendingSend = 0;
  remaining = Math.max(1, seconds);
  renderCounts();
  renderCps();
  renderTimer();
  timerHandle = window.setInterval(() => {
    remaining = Math.max(0, remaining - 1);
    renderTimer();
  }, CPS_WINDOW_MS);
  cpsHandle = window.setInterval(renderCps, CPS_TICK_MS);
  sendHandle = window.setInterval(flushClicks, SEND_TICK_MS);
};

/** Para a partida e descarrega os cliques pendentes. */
export const stopMatch = (): void => {
  running = false;
  flushClicks();
  clearTimers();
};

/** @returns `true` com partida rolando (cliques valem). */
export const isMatchRunning = (): boolean => running;

// O banner de consentimento também é <cookie>: mira só o do jogo (#game).
document.querySelector("#game cookie")?.addEventListener("pointerdown", (event) => {
  if (!running) return;
  clicks += 1;
  pendingSend += 1;
  clickTimes.push(Date.now());
  renderCounts();
  renderCps();
  playClick();
  const pointer = event as PointerEvent;
  spawnFloater(pointer.clientX, pointer.clientY);
});
