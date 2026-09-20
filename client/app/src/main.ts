import "@fontsource/press-start-2p";
import "@fontsource/medievalsharp";
import "@fortawesome/fontawesome-free/css/all.min.css";
import "./styles/feedback.css";
import "./locales/main";
import "./scripts/socket";
import "./scripts/splash";
import "./scripts/modal";
import "./scripts/settings";
import "./scripts/avatar";
import "./scripts/play";
import "./scripts/game";
import "./scripts/break";

const params = new URLSearchParams(window.location.search);

if (params.get("debug") === "true") {
  const { default: eruda } = await import("eruda");
  eruda.init();
}