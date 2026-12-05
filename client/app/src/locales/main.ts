import i18next, { type TFunction } from "i18next";
import enUS from "./lang/en-US";
import ptBR from "./lang/pt-BR";

const supportedLanguages = ["pt-BR", "en-US"] as const;

export type Language = (typeof supportedLanguages)[number];

const isLanguage = (value: string | null): value is Language =>
  value !== null && (supportedLanguages as readonly string[]).includes(value);

const getInitialLanguage = (): Language => {
  const saved = window.localStorage.getItem("language");
  if (isLanguage(saved)) {
    return saved;
  }

  return window.navigator.language.toLowerCase().startsWith("pt") ? "pt-BR" : "en-US";
};

await i18next.init({
  lng: getInitialLanguage(),
  fallbackLng: "pt-BR",
  debug: false,
  resources: {
    "en-US": {
      translation: enUS,
    },
    "pt-BR": {
      translation: ptBR,
    },
  },
  interpolation: {
    escapeValue: false,
    useRawValueToEscape: true,
  },
  load: "all",
});

let lang: TFunction = i18next.getFixedT(i18next.resolvedLanguage);

const render = (): void => {
  lang = i18next.getFixedT(i18next.resolvedLanguage);

  document.querySelectorAll<HTMLElement>("[i18next-id]").forEach((element) => {
    const id = element.getAttribute("i18next-id");

    if (id) {
      element.innerHTML = lang(id);
    }
  });
};

const setLanguage = (language: Language): void => {
  window.localStorage.setItem("language", language);
  void i18next.changeLanguage(language).then(render);
};

const getLanguage = (): Language => {
  const current = i18next.resolvedLanguage;
  return isLanguage(current) ? current : "pt-BR";
};

const translate = (key: string): string => lang(key);

render();

export { getLanguage, setLanguage, translate };