import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { getMarketplaceGuideHtml } from './src/components/seo/marketplaceGuideHtml.js';

const configuredPort = Number.parseInt(process.env.VITE_PORT || '5173', 10);
const developmentPort = Number.isInteger(configuredPort) && configuredPort > 0 && configuredPort <= 65535
  ? configuredPort
  : 5173;

const guideMiddleware = (server) => {
  server.middlewares.use((request, response, next) => {
    const path = request.url?.split('?')[0];
    if (request.method !== 'GET' && request.method !== 'HEAD') return next();
    const html = getMarketplaceGuideHtml(path);
    if (!html) return next();
    response.setHeader('Content-Type', 'text/html; charset=utf-8');
    response.end(request.method === 'HEAD' ? undefined : html);
  });
};

const releaseMarker = {
  name: 'rifkando-release-marker',
  apply: 'build',
  transformIndexHtml() {
    const commit = process.env.WORKERS_CI_COMMIT_SHA || '';
    return /^[0-9a-f]{40}$/i.test(commit)
      ? [{ tag: 'meta', attrs: { name: 'rifkando-release', content: commit.toLowerCase() }, injectTo: 'head' }]
      : [];
  },
};

export default defineConfig({
  plugins: [react(), releaseMarker, { name: 'marketplace-guide', configureServer: guideMiddleware, configurePreviewServer: guideMiddleware }],
  server: {
    // Google checks the browser's exact scheme, host, and port.  Do not let
    // Vite silently select a different port when 5173 is unavailable.
    host: 'localhost',
    port: developmentPort,
    strictPort: true,
    open: !process.env.CI
  }
});
