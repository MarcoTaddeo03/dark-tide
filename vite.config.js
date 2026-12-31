import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// In sviluppo Vite serve l'interfaccia e gira le chiamate di gioco al server Node (porta 3030).
// xfwd: il server deve conoscere il vero indirizzo di chi chiama per capire se è il PC-tavolo.
const api = { target: `http://localhost:${process.env.PORT || 3030}`, changeOrigin: false, xfwd: true };

export default defineConfig({
  plugins: [react()],
  // public/assets contiene poster, font e texture: i file compilati vanno in build/ per non mischiarsi.
  build: { outDir: 'dist', assetsDir: 'build' },
  server: {
    host: true,
    proxy: { '/events': api, '/join': api, '/api': api, '/rooms': api, '/room': api },
  },
});
