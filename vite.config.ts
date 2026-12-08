import { defineConfig, Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import fs from 'node:fs';
import path from 'node:path';

/**
 * Automatically injects all built assets (HTML, JS, CSS, icons, manifest)
 * into dist/sw.js so the app works 100% offline immediately after first load.
 */
function offlinePrecachePlugin(): Plugin {
  return {
    name: 'offline-precache-sw',
    apply: 'build',
    closeBundle() {
      const distDir = path.resolve(__dirname, 'dist');
      const swPath = path.join(distDir, 'sw.js');
      if (!fs.existsSync(swPath)) return;

      const urls: string[] = ['/'];
      const walk = (dir: string, prefix = '') => {
        for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
          const fullPath = path.join(dir, entry.name);
          const relPath = prefix ? `${prefix}/${entry.name}` : entry.name;
          if (entry.isDirectory()) {
            walk(fullPath, relPath);
          } else if (relPath !== 'sw.js') {
            urls.push(`/${relPath}`);
          }
        }
      };
      walk(distDir);

      const version = `v${Date.now()}`;
      let swCode = fs.readFileSync(swPath, 'utf-8');
      swCode = swCode.replace('__CACHE_VERSION__', version);
      swCode = swCode.replace('["__PRECACHE_URLS__"]', JSON.stringify(urls, null, 2));
      fs.writeFileSync(swPath, swCode, 'utf-8');
    },
  };
}

export default defineConfig({
  plugins: [react(), tailwindcss(), offlinePrecachePlugin()],
});
