import { defineConfig } from "vite";
import tailwindcss from "@tailwindcss/vite";
import capacitorConfig from "./capacitor.config.ts";

/** @type {import('vite').UserConfig} */
export default defineConfig(({ mode }) => {
  const socketUrl = capacitorConfig.socketUrl ?? "";

  return {
    root: "./app",
    publicDir: "./public",
    envDir: ".",
    build: {
      outDir: "../build",
    },
    server: {
      proxy: {
        "/ws": {
          target: "ws://localhost:3000",
          ws: true,
        },
      },
    },
    define:
      mode === "production" && socketUrl
        ? { __SOCKET_URL__: JSON.stringify(socketUrl) }
        : {},
    plugins: [tailwindcss()],
    resolve: {
      alias: {
        "@ts": "/src/ts",
        "@lang": "/src/locales/lang",
        "@language": "/src/locales",
        "@plugin": "/src/plugins",
      },
    },
  };
});