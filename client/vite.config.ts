
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  plugins: [
    react(),

    VitePWA({
      registerType: 'autoUpdate',

      includeAssets: [
        'aeroopt-logo.webp',
        'fighter-jet-bg.jpg',
        'pwa-192x192.png',
        'pwa-512x512.png',
      ],

      manifest: {
        id: '/',
        name: 'AeroOpt AI',
        short_name: 'AeroOpt',
        description:
          'Aviation Resource Intelligence and Governance Platform',

        theme_color: '#081321',
        background_color: '#081321',

        display: 'standalone',
        orientation: 'any',
        start_url: '/',

        icons: [
          {
            src: '/pwa-192x192.png',
            sizes: '192x192',
            type: 'image/png',
            purpose: 'any',
          },
          {
            src: '/pwa-512x512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'any',
          },
        ],
      },

      workbox: {
        navigateFallback: 'index.html',
        globPatterns: [
          '**/*.{js,css,html,ico,png,svg,webp,jpg,woff2}',
        ],
      },
    }),
  ],

  server: {
    host: '0.0.0.0',
    port: 5173,
    strictPort: true,
  },
});
