import type { CapacitorConfig } from "@capacitor/cli";

// https://capacitorjs.com/docs/config
const config: CapacitorConfig & { socketUrl: string } = {
  appId: "sebastianjnuwu.cookie.app",
  appName: "Cookie Clicker Brasil",
  webDir: "build",
  socketUrl: "wss://cookie-clicker-brasil-dev.cabrapi.com.br/ws",
  plugins: {
    AdMob: {
      androidAppId: "ca-app-pub-6690516270288705~6535066913",
      maxAdContentRating: "G",
      tagForChildDirectedTreatment: false,
      tagForUnderAgeOfConsent: false,
    },
  },
};

export default config;
