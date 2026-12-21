import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import electron from 'vite-plugin-electron/simple';
import { defineConfig, type Plugin } from 'vite';

/**
 * Injects a restrictive Content-Security-Policy meta tag into the built
 * index.html — build-only (apply: 'build') because Vite's dev server
 * injects an inline <script> for React Fast Refresh with no nonce/src,
 * which a strict script-src would block and crash the dev app.
 *
 * style-src keeps 'unsafe-inline': @tanstack/react-virtual positions list
 * rows via per-element inline `style` (transform/position) set through
 * the DOM style property, which CSP's style-src also governs (not just
 * <style> tags/<link>) — without it the virtualized article list would
 * render with every row collapsed at (0,0).
 *
 * script-src keeps 'wasm-unsafe-eval': the Bergamot offline
 * translator compiles a WebAssembly module inside a dedicated Worker,
 * which inherits this page's CSP — without this keyword WASM
 * instantiation is blocked. Note this is the narrower
 * 'wasm-unsafe-eval', not 'unsafe-eval' (no arbitrary JS eval allowed).
 *
 * connect-src allows bergamot.s3.amazonaws.com: the
 * translation model registry and model files are fetched on-demand
 * from there on first translation use; everything else in the app
 * stays 'self'-only.
 */
function productionCsp(): Plugin {
  const csp = [
    "default-src 'self'",
    "script-src 'self' 'wasm-unsafe-eval'",
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data:",
    "font-src 'self'",
    "connect-src 'self' https://bergamot.s3.amazonaws.com https://translate.googleapis.com",
    "worker-src 'self'",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'none'",
  ].join('; ');

  return {
    name: 'inject-production-csp',
    apply: 'build',
    transformIndexHtml(html) {
      return html.replace(
        '<meta charset="UTF-8" />',
        `<meta charset="UTF-8" />\n    <meta http-equiv="Content-Security-Policy" content="${csp}" />`,
      );
    },
  };
}

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    electron({
      main: {
        entry: 'electron/main.ts',
      },
      preload: {
        input: 'electron/preload.ts',
      },
      renderer: {},
    }),
    productionCsp(),
  ],
  build: {
    outDir: 'dist',
    emptyOutDir: true,
  },
});
