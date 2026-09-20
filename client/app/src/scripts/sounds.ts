/**
 * Sons do jogo: clique, entrada/saída da sala e música de fundo.
 *
 * Volumes em `localStorage` (`volume`, `musicVolume`, 0–100).
 * Tudo respeita o mudo (volume 0 não toca).
 */

const localStorage_ = window.localStorage;

/** Faixas (caminhos relativos ao `webDir` publicado). */
export const clickSound = new Audio("./sound/click.mp3");
export const joinSound = new Audio("./sound/join.mp3");
export const notifySound = new Audio("./sound/beeps.mp3");
export const musicSong = new Audio("./sound/music.mp3");
musicSong.loop = true;

/** @returns volume dos efeitos (0–100). */
export const getVolume = (): number => {
  const stored = Number(localStorage_.getItem("volume"));
  return Number.isFinite(stored) ? Math.min(100, Math.max(0, stored)) : 100;
};

/** @returns volume da música (0–100). */
export const getMusicVolume = (): number => {
  const stored = Number(localStorage_.getItem("musicVolume"));
  return Number.isFinite(stored) ? Math.min(100, Math.max(0, stored)) : 100;
};

/** Aplica os volumes salvos nas faixas. */
export function applyVolume(): void {
  const volume = getVolume() / 100;
  clickSound.volume = volume;
  joinSound.volume = volume;
  notifySound.volume = volume;
  musicSong.volume = getMusicVolume() / 100;
}

/** Toca um efeito do zero (reinicia se já estava tocando). */
function playEffect(sound: HTMLAudioElement): void {
  if (getVolume() <= 0) return;
  sound.currentTime = 0;
  void sound.play();
}

/** Clique/toque em botão e biscoito. */
export function playClick(): void {
  playEffect(clickSound);
}

/** Quem entrou / voltou pra sala. */
export function playJoin(): void {
  playEffect(joinSound);
}

/** Saiu da sala / trocou o dono / contagem do countdown. */
export function playNotify(): void {
  playEffect(notifySound);
}

/** Começa a música de fundo (loop). */
export function playMusic(): void {
  if (getMusicVolume() <= 0) return;
  void musicSong.play();
}

/** Para a música de fundo. */
export function stopMusic(): void {
  musicSong.pause();
  musicSong.currentTime = 0;
}

applyVolume();
