import { playClick } from "./sounds";

document.addEventListener("click", (event) => {
  const opener = event.target.closest('[data-bs-toggle="modal"]');
  if (opener) {
    const target = document.querySelector(opener.getAttribute("data-bs-target"));
    if (target?.hasAttribute("data-modal")) {
      playClick();
      document.body.classList.add("overflow-hidden");
      target.classList.remove("hidden");
    }
    return;
  }

  if (event.target.closest('[data-bs-dismiss="modal"]')) {
    playClick();
    const modal = event.target.closest("[data-modal]");
    if (modal) {
      document.body.classList.remove("overflow-hidden");
      modal.classList.add("hidden");
      modal.classList.remove("flex");
    }
  }
});