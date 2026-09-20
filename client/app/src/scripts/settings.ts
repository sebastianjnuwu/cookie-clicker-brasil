import { stopMusic, playMusic, applyVolume } from "./sounds";
import { getLanguage, setLanguage } from "../locales/main";

const localStorage_ = window.localStorage;

const volumeInput = document.getElementById("volume") as HTMLInputElement | null;
const volumeValue = document.getElementById("volume-value") as HTMLSpanElement | null;
const musicVolumeInput = document.getElementById("music-volume") as HTMLInputElement | null;
const musicVolumeValue = document.getElementById("music-volume-value") as HTMLSpanElement | null;
const languageSelect = document.getElementById("language-select") as HTMLSelectElement | null;

if (volumeInput) {
  const stored = Number(localStorage_.getItem("volume"));
  volumeInput.value = String(Number.isFinite(stored) ? Math.min(100, Math.max(0, stored)) : 100);
}

if (musicVolumeInput) {
  const stored = Number(localStorage_.getItem("musicVolume"));
  musicVolumeInput.value = String(Number.isFinite(stored) ? Math.min(100, Math.max(0, stored)) : 100);
}

function updateVolumeUi(input: HTMLInputElement | null, valueEl: HTMLElement | null, value: string): void {
  input?.style.setProperty("--volume-fill", `${value}%`);
  if (valueEl) valueEl.textContent = `${value}%`;
}

if (volumeInput) updateVolumeUi(volumeInput, volumeValue, volumeInput.value);
if (musicVolumeInput) updateVolumeUi(musicVolumeInput, musicVolumeValue, musicVolumeInput.value);

volumeInput?.addEventListener("input", () => {
  localStorage_.setItem("volume", volumeInput.value);
  applyVolume();
  updateVolumeUi(volumeInput, volumeValue, volumeInput.value);
});

musicVolumeInput?.addEventListener("input", () => {
  localStorage_.setItem("musicVolume", musicVolumeInput.value);
  applyVolume();
  updateVolumeUi(musicVolumeInput, musicVolumeValue, musicVolumeInput.value);
  if (Number(musicVolumeInput.value) > 0) {
    playMusic();
  } else {
    stopMusic();
  }
});

if (languageSelect) {
  languageSelect.value = getLanguage();
}

languageSelect?.addEventListener("change", () => {
  const value = languageSelect.value;

  if (value === "pt-BR" || value === "en-US") {
    setLanguage(value);
  }
});