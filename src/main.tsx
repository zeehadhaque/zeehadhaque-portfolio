import "./styles/liquid-glass.css";
import "./styles/castle-overlays.css";
import { StrictMode, Suspense, lazy } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./app/App";

const InboxApp = lazy(() =>
  import("./app/InboxApp").then((m) => ({ default: m.InboxApp })),
);

const root = document.getElementById("root");
if (!root) throw new Error("Application root was not found.");

const pathname = window.location.pathname.replace(/\/+$/, "");
const isInboxRoute = pathname === "/inbox";

createRoot(root).render(
  <StrictMode>
    {isInboxRoute ? (
      <Suspense
        fallback={
          <div className="lg-modal-loading" aria-busy="true">
            Opening Private Archive…
          </div>
        }
      >
        <InboxApp />
      </Suspense>
    ) : (
      <App />
    )}
  </StrictMode>,
);
