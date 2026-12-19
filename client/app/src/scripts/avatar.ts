import { playClick } from "./sounds";
import { showToast } from "./toast";
import { translate, getLanguage } from "../locales/main";

const style = "moods";
const api = (seed: string, size: number): string =>
  `https://api.dicebear.com/10.x/${style}/svg?seed=${encodeURIComponent(seed)}&size=${size}`;

const baseSeeds = [
  "Cookie",
  "Biscoito",
  "Chocolate",
  "Morango",
  "Muffin",
  "Nave",
  "Pixel",
  "Docinho",
  "Cacau",
];

const seeds = [...baseSeeds];

type ThemeNames = Record<string, string>;

const themeNamesPt: ThemeNames = {
  Cookie: "Cookie",
  Biscoito: "Biscoito",
  Chocolate: "Chocolate",
  Morango: "Morango",
  Muffin: "Muffin",
  Nave: "Nave",
  Pixel: "Pixel",
  Docinho: "Biscoitinho",
  Cacau: "Cacau",
  Baunilha: "Baunilha",
  Turbo: "Turbo",
  Bolacha: "Bolacha",
};

const themeNamesEn: ThemeNames = {
  Cookie: "Cookie",
  Biscoito: "Biscuit",
  Chocolate: "Chocolate",
  Morango: "Strawberry",
  Muffin: "Muffin",
  Nave: "Spaceship",
  Pixel: "Pixel",
  Docinho: "Coddler",
  Cacau: "Cocoa",
  Baunilha: "Vanilla",
  Turbo: "Turbo",
  Bolacha: "Cracker",
};

const prefixesPt = ["Mestre", "Rei", "Rainha", "Sr", "Sra", "Ninja", "Doutor", "Capitao", "Encarregado", "Pequeno", "Grande"];
const prefixesEn = ["Master", "King", "Queen", "Mr", "Mrs", "Ninja", "Dr", "Captain", "Boss", "Little", "Big"];
const suffixesPt = ["Fofo", "Crocrante", "Manteigoso", "Recheado", "Salgado", "Pirado", "Sortudo", "Guloso", "Veloz", "Brincalhao", "Noob", "Pro"];
const suffixesEn = ["Cute", "Crunchy", "Buttery", "Stuffed", "Salty", "Crazed", "Lucky", "Hungry", "Fast", "Playful", "Noob", "Pro"];
const numbers = ["", "", "", "007", "42", "98", "2x", "3000", "1", "314"];

const pick = <T,>(list: T[]): T => list[Math.floor(Math.random() * list.length)];

const isEmoji = (character: string): boolean =>
  /\p{Extended_Pictographic}|\p{Emoji_Presentation}/u.test(character);

const allowedNickname = /^[A-Za-z0-9]+$/u;

const generateSmartName = (seed: string): string => {
  const isPt = getLanguage() === "pt-BR";

  for (let attempt = 0; attempt < 20; attempt += 1) {
    const base = isPt ? themeNamesPt[seed] ?? seed : themeNamesEn[seed] ?? seed;
    const prefix = isPt ? pick(prefixesPt) : pick(prefixesEn);
    const suffix = isPt ? pick(suffixesPt) : pick(suffixesEn);
    const number = pick(numbers);

    const name = `${prefix}${base}${suffix}${number}`.slice(0, 13);
    if (allowedNickname.test(name) && name.length >= 3) {
      return name;
    }
  }

  return `${seed}${Math.floor(Math.random() * 1000)}`;
};

const sanitizeNickname = (value: string): string =>
  Array.from(value)
    .filter((character) => /[A-Za-z0-9]/.test(character))
    .join("")
    .slice(0, 13);

const isValidNickname = (value: string): boolean =>
  value.length >= 3 && value.length <= 13 && allowedNickname.test(value);

const avatarKey = "avatar";
const nicknameKey = "nickname";

const getAvatarSeed = (): string => window.localStorage.getItem(avatarKey) || seeds[0];
const getNickname = (): string => window.localStorage.getItem(nicknameKey) || "";

const getProfileReady = (): boolean =>
  getNickname().trim().length > 0 && window.localStorage.getItem(avatarKey) !== null;

const applyRoomProfile = (): void => {
  const roomAvatar = document.getElementById("room-avatar-preview") as HTMLImageElement | null;
  const roomNickname = document.getElementById("room-nickname-display") as HTMLSpanElement | null;

  if (roomAvatar) roomAvatar.src = api(getAvatarSeed(), 128);
  if (roomNickname) roomNickname.textContent = getNickname() || "—";
};

const preview = document.getElementById("avatar-preview") as HTMLImageElement | null;
const settingsPreview = document.getElementById("settings-avatar-preview") as HTMLImageElement | null;
const nicknameInput = document.getElementById("nickname-input") as HTMLInputElement | null;
const settingsNickname = document.getElementById("settings-nickname-display") as HTMLSpanElement | null;
const grid = document.getElementById("avatar-grid") as HTMLDivElement | null;
const saveButton = document.getElementById("avatar-save") as HTMLButtonElement | null;
const randomButton = document.getElementById("avatar-random") as HTMLButtonElement | null;
const nicknameRandomButton = document.getElementById("nickname-random") as HTMLButtonElement | null;

let selectedSeed = getAvatarSeed();

const updatePreviews = (): void => {
  if (preview) preview.src = api(selectedSeed, 96);
  if (settingsPreview) settingsPreview.src = api(selectedSeed, 128);
};

const updateNickname = (): void => {
  if (settingsNickname) settingsNickname.textContent = getNickname() || "—";
  if (nicknameInput) nicknameInput.value = getNickname();
};

const appendAvatarButton = (seed: string, animate: boolean): void => {
  if (!grid) return;

  const button = document.createElement("button");
  button.type = "button";
  button.dataset.seed = seed;
  button.className =
    "mx-auto flex h-14 w-14 cursor-pointer items-center justify-center overflow-hidden rounded-2xl border-2 bg-[var(--layout)] transition-all duration-100 hover:scale-110 hover:border-[var(--btn-primary-bg)] active:scale-95";
  if (animate) button.classList.add("animate-avatar-in");
  button.style.borderColor =
    seed === selectedSeed ? "var(--btn-primary-bg)" : "var(--text-color-dark)";

  const img = document.createElement("img");
  img.alt = seed;
  img.src = api(seed, 48);
  img.className = "h-full w-full object-cover";
  img.draggable = false;

  button.appendChild(img);
  grid.appendChild(button);
};

const updateAvatarGrid = (): void => {
  if (!grid) return;
  grid.innerHTML = "";
  seeds.forEach((seed) => {
    appendAvatarButton(seed, false);
  });
};

grid?.addEventListener("click", (event) => {
  const button = (event.target as HTMLElement).closest<HTMLElement>("[data-seed]");
  if (!button?.dataset.seed) return;

  playClick();
  selectedSeed = button.dataset.seed;
  updatePreviews();
  updateAvatarGrid();
});

const randomSeed = (): string =>
  Math.random().toString(36).slice(2, 10);

const loadMoreButton = document.getElementById("avatar-load-more") as HTMLButtonElement | null;

const generateMoreSeeds = (): void => {
  const existing = new Set(seeds);
  let attempts = 0;
  const newSeeds: string[] = [];

  while (newSeeds.length < 9 && attempts < 50) {
    const generated = randomSeed();
    if (!existing.has(generated)) {
      seeds.push(generated);
      existing.add(generated);
      newSeeds.push(generated);
    }
    attempts += 1;
  }

  newSeeds.forEach((seed, index) => {
    window.setTimeout(() => appendAvatarButton(seed, true), index * 40);
  });
};

loadMoreButton?.addEventListener("click", () => {
  playClick();
  generateMoreSeeds();
});

randomButton?.addEventListener("click", () => {
  playClick();
  selectedSeed = randomSeed();
  updatePreviews();
  updateAvatarGrid();
});

nicknameRandomButton?.addEventListener("click", () => {
  playClick();
  if (!nicknameInput) return;
  nicknameInput.value = sanitizeNickname(generateSmartName(selectedSeed));
  const cleaned = nicknameInput.value.trim();
  nicknameInput.value = cleaned;
  window.localStorage.setItem(nicknameKey, cleaned);
  if (settingsNickname) settingsNickname.textContent = cleaned;
});

nicknameInput?.addEventListener("input", () => {
  const start = nicknameInput.selectionStart;
  const raw = nicknameInput.value;
  const cleaned = sanitizeNickname(raw);
  if (cleaned !== raw) {
    nicknameInput.value = cleaned;
    nicknameInput.setSelectionRange(start, start);
  }
});

saveButton?.addEventListener("click", () => {
  const nickname = (nicknameInput?.value ?? "").trim();

  if (nickname.length < 3) {
    playClick();
    showToast(translate("settings.enterNickname"), "error");
    return;
  }

  if (!isValidNickname(nickname)) {
    playClick();
    showToast(translate("settings.invalidNickname"), "error");
    return;
  }

  playClick();
  window.localStorage.setItem(avatarKey, selectedSeed);
  window.localStorage.setItem(nicknameKey, nickname);
  updatePreviews();
  updateNickname();
  applyRoomProfile();
  showToast(translate("settings.avatarSaved"), "success");

  window.setTimeout(() => {
    document.querySelector("#avatar_modal")?.classList.add("hidden");
    document.querySelector("#avatar_modal")?.classList.remove("flex");
    document.body.classList.remove("overflow-hidden");
  }, 600);
});

if (nicknameInput) {
  nicknameInput.placeholder = translate("settings.nicknamePlaceholder");
}

updatePreviews();
updateNickname();
updateAvatarGrid();
applyRoomProfile();

export { getAvatarSeed, getNickname, getProfileReady, applyRoomProfile };