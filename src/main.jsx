import ReactDOM from "react-dom/client";
import App from "./App";
import AppErrorBoundary from "./components/common/AppErrorBoundary";
import { installClientErrorTracking } from './services/errorTracking';
import "./i18n";
import "./styles/globals.css";
import "./styles/mobileUx.css";
import "./styles/brandPolish.css";
import "./styles/brandWaves.css";
import "./styles/marketplacePolish.css";

const application = (
  <AppErrorBoundary>
    <App />
  </AppErrorBoundary>
);

installClientErrorTracking();

ReactDOM.createRoot(document.getElementById("root")).render(application);

if ('serviceWorker' in navigator && import.meta.env.PROD) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js', { updateViaCache: 'none' }).catch(() => {
      // The marketplace remains fully usable when browser installation support is unavailable.
    });
  });
}
