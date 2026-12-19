import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// GitHub Pages serves project sites from https://<user>.github.io/<repo>/.
// If the public repository gets a different name, update this base path.
export default defineConfig({
  plugins: [react()],
  base: '/lifetime-goals-tracker-basic/',
});
