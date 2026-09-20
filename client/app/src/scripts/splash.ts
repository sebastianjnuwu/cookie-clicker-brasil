import { playClick, playMusic } from "./sounds";

const splashScreen = document.getElementById("splash-screen");
const startScreen = document.getElementById("start-screen");

splashScreen?.addEventListener("click", (event) => {
  if (event.target.closest("a")) return;

  playClick();
  playMusic();

  splashScreen.classList.add("hidden");
  startScreen.classList.remove("hidden");
  startScreen.style.display = "flex";
});