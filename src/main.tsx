import { createRoot } from "react-dom/client";
import { registerSW } from "virtual:pwa-register";
import App from "./App.tsx";
import "./index.css";

// Register service worker with update handling
const updateSW = registerSW({
  onNeedRefresh() {
    // Delay the prompt to avoid interfering with initial UI (like identity modal)
    setTimeout(() => {
      if (confirm("New version available. Reload to update?")) {
        updateSW(true);
      }
    }, 2000);
  },
  onOfflineReady() {
    console.log("App ready for offline use");
  },
  onRegistered(registration) {
    console.log("Service worker registered:", registration);
  },
  onRegisterError(error) {
    console.error("Service worker registration error:", error);
  },
});

createRoot(document.getElementById("root")!).render(<App />);
