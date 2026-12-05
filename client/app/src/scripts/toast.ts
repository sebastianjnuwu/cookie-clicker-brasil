/**
 * Toasts do jogo: empilhados no topo, com saída animada.
 *
 * Anti-spam: mensagem repetida não empilha (reinicia o tempo)
 * e há teto de visíveis (o mais antigo sai).
 */

/** Máximo de toasts simultâneos. */
const MAX_TOASTS = 3;

let container: HTMLDivElement | null = null;

/** Visíveis por chave (`tipo:mensagem`) para dedupe. */
const active = new Map<string, { element: HTMLDivElement; timer: number }>();

/** Cria (uma vez) o contêiner fixo dos toasts. */
const getContainer = (): HTMLDivElement => {
  if (!container) {
    container = document.createElement("div");
    container.className =
      "pointer-events-none fixed top-4 left-1/2 z-[9999] flex w-[calc(100%-2rem)] max-w-sm -translate-x-1/2 flex-col gap-2";
    document.body.appendChild(container);
  }

  return container;
};

/** Estilos visuais por tipo. */
export type ToastType = "success" | "error" | "info";

const typeStyles: Record<ToastType, string> = {
  success: "border-[var(--btn-primary-bg)] bg-[var(--layout-dark)] text-[var(--text-color-dark)]",
  error: "border-[var(--btn-primary-hover-bg)] bg-[var(--layout-dark)] text-[var(--btn-primary-hover-bg)]",
  info: "border-[var(--text-color-dark)] bg-[var(--layout-dark)] text-[var(--text-color-dark)]",
};

/** Remove o toast mais antigo (teto de visíveis). */
const dropOldest = (): void => {
  const oldest = active.keys().next();
  if (oldest.done) return;
  const entry = active.get(oldest.value);
  if (entry) {
    window.clearTimeout(entry.timer);
    entry.element.remove();
  }
  active.delete(oldest.value);
};

/**
 * Mostra um toast (HTML simples é permitido; nicks são alfanuméricos).
 * @param message Texto (ou HTML simples) da mensagem.
 * @param type Visual: `success`, `error` ou `info`.
 * @param duration Ms visível antes de sair.
 */
const showToast = (message: string, type: ToastType = "info", duration = 3000): void => {
  const parent = getContainer();
  const key = `${type}:${message}`;

  // Repetido ainda visível: derruba o antigo e mostra de novo (reinicia o tempo).
  const existing = active.get(key);
  if (existing) {
    window.clearTimeout(existing.timer);
    existing.element.remove();
    active.delete(key);
  }

  while (active.size >= MAX_TOASTS) dropOldest();

  const toast = document.createElement("div");
  toast.innerHTML = message;
  toast.role = "status";
  toast.className =
    "pointer-events-auto animate-toast-in rounded-2xl border-2 px-4 py-3 text-center font-['Press_Start_2P'] text-[0.55rem] font-bold shadow-[0_8px_20px_rgba(0,0,0,0.3)] backdrop-blur-sm " +
    typeStyles[type];

  parent.appendChild(toast);

  const remove = (): void => {
    active.delete(key);
    toast.classList.add("animate-toast-out");
    window.setTimeout(() => toast.remove(), 250);
  };

  active.set(key, { element: toast, timer: window.setTimeout(remove, duration) });
};

export { showToast };
