import react from '@vitejs/plugin-react';
import type { Plugin } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';
import { defineConfig } from 'vitest/config';

// The browser refuses to load or contact anything not listed here. Build only,
// because the dev server needs inline scripts. Phase 2 adds Supabase to connect-src.
const contentSecurityPolicy = [
  "default-src 'self'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data:",
  "object-src 'none'",
  "base-uri 'none'",
  "form-action 'self'",
].join('; ');

const cspPlugin: Plugin = {
  name: 'content-security-policy',
  apply: 'build',
  transformIndexHtml: () => [
    {
      tag: 'meta',
      attrs: { 'http-equiv': 'Content-Security-Policy', content: contentSecurityPolicy },
      injectTo: 'head-prepend',
    },
  ],
};

export default defineConfig({
  // GitHub Pages serves this project from /becoming-juli/, not from the domain root.
  base: '/becoming-juli/',
  // Keep small files as files: inlined data: fonts would break the policy above.
  build: { assetsInlineLimit: 0 },
  plugins: [
    react(),
    cspPlugin,
    VitePWA({
      // A new version waits until the app is closed, so it never reloads while you are typing.
      registerType: 'prompt',
      injectRegister: 'script-defer',
      workbox: { globPatterns: ['**/*.{js,css,html,woff2,png}'] },
      manifest: {
        name: 'Becoming Juli',
        short_name: 'Becoming Juli',
        description: 'Build a life you love more than the screen you scroll.',
        lang: 'en',
        display: 'standalone',
        background_color: '#f7f1e3',
        theme_color: '#f7f1e3',
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
    }),
  ],
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: './src/test-setup.ts',
    include: ['src/**/*.test.{ts,tsx}'],
  },
});
