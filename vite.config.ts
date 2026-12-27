import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { readFile, writeFile } from 'node:fs/promises';
import path from 'path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import { defineConfig, type Plugin } from 'vite';
import { constructCadRenderer } from './tools/constructCadRenderer.ts';

// `__dirname` breaks Vite's native config loader (default in a future major);
// the URL equivalent works on every Vite/Node combination this repo uses.
const rootDir = path.dirname(fileURLToPath(import.meta.url));

/** Pages cannot supply custom HTTP headers; apply a production script policy in HTML. */
const productionSecurityPolicy = (): Plugin => ({
  name: 'production-security-policy',
  apply: 'build',
  transformIndexHtml: {
    order: 'post',
    handler(html) {
      const hashes = [...html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/g)]
        .filter((match) => !/\bsrc\s*=/.test(match[1]) && match[2].trim())
        .map((match) => `'sha256-${createHash('sha256').update(match[2]).digest('base64')}'`);
      const policy = [
        "default-src 'self'",
        `script-src 'self' 'wasm-unsafe-eval' https://accounts.google.com ${hashes.join(' ')}`,
        "style-src 'self' 'unsafe-inline'", // React/SVG transforms use inline styles.
        "img-src 'self' data: blob: https:",
        "font-src 'self' data: blob:",
        // User-configurable relays/WebDAV and existing HTTPS fixture/cloud APIs.
        "connect-src 'self' https: wss: http://127.0.0.1:* http://localhost:* ws://127.0.0.1:* ws://localhost:*",
        "worker-src 'self' blob:",
        "frame-src 'self' blob: https://accounts.google.com",
        "object-src 'none'",
        "base-uri 'self'",
        "form-action 'self'",
      ].join('; ');
      return [{ tag: 'meta', attrs: { 'http-equiv': 'Content-Security-Policy', content: policy }, injectTo: 'head-prepend' }];
    },
  },
});

/**
 * Stamp a unique build id into the service worker so each deploy gets its
 * own cache namespace (old caches are purged on activate). Without this the
 * worker bytes never change and browsers keep serving the previous bundle.
 */
const serviceWorkerBuildId = (): Plugin => {
  const buildId = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
  let outDir = 'dist';
  return {
    name: 'service-worker-build-id',
    apply: 'build',
    configResolved(config) {
      outDir = config.build.outDir;
    },
    async closeBundle() {
      const swPath = path.resolve(outDir, 'sw.js');
      try {
        const source = await readFile(swPath, 'utf8');
        await writeFile(swPath, source.replace(/__BUILD_ID__/g, buildId), 'utf8');
      } catch {
        // No service worker in this build — nothing to stamp.
      }
    },
  };
};

export default defineConfig({
  plugins: [react(), tailwindcss(), serviceWorkerBuildId(), productionSecurityPolicy(), constructCadRenderer(rootDir)],
  build: {
    rollupOptions: {
      output: {
        /**
         * React and the icon set change far less often than app code, so
         * giving them their own chunks lets a returning visitor reuse them
         * across deploys instead of re-downloading them inside the entry
         * chunk. `react-dom` is tested first because `node_modules/react`
         * is a prefix of `node_modules/react-dom` and would otherwise
         * swallow it.
         */
        manualChunks(id: string) {
          if (id.includes('node_modules/react-dom')) return 'vendor-react';
          if (id.includes('node_modules/react/')) return 'vendor-react';
          if (id.includes('node_modules/scheduler')) return 'vendor-react';
          if (id.includes('node_modules/lucide-react')) return 'vendor-icons';
          // Keep the inspector and its element editors out of the app entry.
          if (id.includes('src/components/inspector/')) return 'app-inspector';
          // App code splits: entry was ~978 KiB. Canvas + script parser +
          // print stack are the heaviest eager paths — separate files download
          // in parallel and cache independently across deploys. Lazy panels
          // keep their own chunks (return undefined), they just share these.
          if (id.includes('src/components/canvas')) return 'app-canvas';
          if (id.includes('src/domain/script') || id.includes('src/utils/sample')) return 'domain-script';
          if (
            id.includes('src/components/reports') ||
            id.includes('src/components/export') ||
            id.includes('src/domain/reports')
          )
            return 'app-print';
          if (
            id.includes('src/domain/fixtures') ||
            id.includes('src/domain/power') ||
            id.includes('src/domain/rigging') ||
            id.includes('src/domain/cable')
          )
            return 'domain-technical';
          return undefined;
        },
      },
    },
  },
  server: {
    port: 3000,
    host: true,
    strictPort: true,
    hmr: {
      clientPort: 3000,
    },
  },
  resolve: {
    alias: {
      '@': path.resolve(rootDir, '.'),
    },
  },
  // GitHub Pages serves the app from https://koosoli.github.io/OpenShotDesigner/.
  // The deploy workflow sets GH_PAGES=true so built assets get the correct base path.
  // Local development (npm run dev) keeps the default '/' base.
  base: process.env.GH_PAGES === 'true' ? '/OpenShotDesigner/' : '/',
});
