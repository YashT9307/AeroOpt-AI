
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
            src: '/aeroopt-logo.webp',
            sizes: 'any',
            type: 'image/webp',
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
    port: 5173,
    strictPort: true,
  },
});
