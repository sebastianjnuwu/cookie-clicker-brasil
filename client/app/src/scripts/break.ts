const HOLD_MS = 300;
const BREAK_MS = 700;

let activeBreakButton: HTMLElement | null = null;
let holdTimer = 0;
let broken = false;
let suppressNativeClick = false;

const applyBreak = (button: HTMLElement): void => {
  button.classList.add("btn-breaking");

  window.setTimeout(() => {
    button.classList.remove("btn-breaking");
    button.classList.add("btn-shatter");

    window.setTimeout(() => {
      button.classList.remove("btn-shatter");
      broken = false;
      activeBreakButton = null;
      suppressNativeClick = true;
      button.click();
    }, 300);
  }, BREAK_MS);
};

document.addEventListener("pointerdown", (event) => {
  const button = (event.target as HTMLElement).closest<HTMLElement>("button");
  if (!button) return;

  broken = false;
  activeBreakButton = button;
  button.classList.add("btn-pressed");

  holdTimer = window.setTimeout(() => {
    broken = true;
    button.classList.remove("btn-pressed");
    applyBreak(button);
  }, HOLD_MS);
}, true);

const cleanup = (button: HTMLElement | null): void => {
  window.clearTimeout(holdTimer);
  button?.classList.remove("btn-pressed");
  if (button) activeBreakButton = null;
};

document.addEventListener("pointerup", () => {
  cleanup(activeBreakButton);
}, true);

document.addEventListener("pointercancel", () => {
  cleanup(activeBreakButton);
}, true);

document.addEventListener("click", (event) => {
  if (!suppressNativeClick) return;
  suppressNativeClick = false;
  event.preventDefault();
  event.stopPropagation();
}, true);