import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./App.tsx";
import { ConfirmProvider, ThemeProvider, ToastProvider, TooltipProvider } from "@kujoforall/paper-ui";
import "./styles.css";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    {/* The key this app has always used, so a saved choice carries over. */}
    <ThemeProvider storageKey="triptrack-theme">
      <TooltipProvider delayDuration={400}>
        <ToastProvider>
          <ConfirmProvider>
            <App />
          </ConfirmProvider>
        </ToastProvider>
      </TooltipProvider>
    </ThemeProvider>
  </StrictMode>,
);
