import react from '@vitejs/plugin-react';
import { loadEnv, type Plugin } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';
import { defineConfig } from 'vitest/config';

// The browser refuses to load or contact anything not listed here. Build only,
// because the dev server needs inline scripts.
const contentSecurityPolicy = (supabaseUrl: string): Plugin => ({
  name: 'content-security-policy',
  apply: 'build',
  transformIndexHtml: () => [
    {
      tag: 'meta',
      attrs: {
        'http-equiv': 'Content-Security-Policy',
        content: [
          "default-src 'self'",
          `connect-src 'self' ${supabaseUrl}`,
          "style-src 'self' 'unsafe-inline'",
          "img-src 'self' data:",
          "object-src 'none'",
          "base-uri 'none'",
          "form-action 'self'",
        ].join('; '),
      },
      injectTo: 'head-prepend',
    },
  ],
});

export default defineConfig(({ mode, command }) => {
  const env = loadEnv(mode, process.cwd());
  // Stop here instead of publishing a site that cannot start.
  for (const name of ['VITE_SUPABASE_URL', 'VITE_SUPABASE_PUBLISHABLE_KEY']) {
    if (command === 'build' && !env[name]) throw new Error(`${name} is missing. See .env.example.`);
  }

  return {
    // GitHub Pages serves this project from /becoming-juli/, not from the domain root.
    base: '/becoming-juli/',
    // Keep small files as files: inlined data: fonts would break the policy above.
    build: { assetsInlineLimit: 0 },
    plugins: [
      react(),
      contentSecurityPolicy(env.VITE_SUPABASE_URL ?? ''),
      VitePWA({
        // A new version waits until the app is closed, so it never reloads while you are typing.
        registerType: 'prompt',
        injectRegister: 'script-defer',
        workbox: { globPatterns: ['**/*.{js,css,html,woff2,png,webp}'], importScripts: ['push.js'] },
        manifest: {
          name: 'Becoming You',
          short_name: 'Becoming You',
          description: 'Build a life you love more than the screen you scroll.',
          lang: 'en',
          display: 'standalone',
          background_color: '#f5efe2',
          theme_color: '#f5efe2',
          icons: [
            { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
            { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
            { src: 'icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
          ],
        },
      }),
    ],
    test: {
      css: { include: /tokens/ }, // tokens.test.ts reads the real colors; other styles stay empty in tests
      environment: 'jsdom',
      globals: true,
      env: { VITE_SUPABASE_URL: 'http://localhost:1', VITE_SUPABASE_PUBLISHABLE_KEY: 'test', VITE_PUSH_PUBLIC_KEY: 'test' },
      setupFiles: './src/test-setup.ts',
      include: ['src/**/*.test.{ts,tsx}', 'supabase/functions/**/*.test.ts'],
    },
  };
});
