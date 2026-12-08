import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import App from "./App";
import { AuthProvider } from "@/contexts/AuthContext";
import { PreferencesProvider } from "@/contexts/PreferencesContext";
import { ToastProvider } from "@/contexts/ToastContext";
import { AppInitProvider } from "@/pwa/context/AppInitContext";
import { ReadySignal } from "@/pwa/components/ReadySignal";
import { initGlassPointer } from "@/utils/glassPointer";
import "./index.css";

initGlassPointer();

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <AppInitProvider>
      <BrowserRouter
        future={{ v7_startTransition: true, v7_relativeSplatPath: true }}
      >
        <AuthProvider>
          <ReadySignal />
          <PreferencesProvider>
            <ToastProvider>
              <App />
            </ToastProvider>
          </PreferencesProvider>
        </AuthProvider>
      </BrowserRouter>
    </AppInitProvider>
  </StrictMode>,
);
