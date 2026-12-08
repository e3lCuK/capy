import { createRoot } from "react-dom/client";
import App from "./App";
import "./index.css";

window.__kapitsaStarted = true;
try {
  sessionStorage.removeItem("kapitsa-boot-reloads");
} catch {
  // Private mode can reject storage. The reload cap then stays in memory only.
}

createRoot(document.getElementById("root")!).render(<App />);

declare global {
  interface Window {
    __kapitsaStarted?: boolean;
  }
}
