import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import { pathToFileURL } from 'url';
import { build as viteBuild, defineConfig } from 'vite';

export default defineConfig(({ isSsrBuild }) => {
  return {
    plugins: [
      react(),
      tailwindcss(),
      // Copies src/assets into dist/ so root-relative URLs like
      // "/src/assets/images/..." (e.g. generate_image output) still resolve
      // in production builds. Do not remove.
      {
        name: 'copy-unbundled-src-assets',
        apply: 'build',
        closeBundle(error?: Error): void {
          if (error || isSsrBuild) {
            return;
          }
          const distDir = path.resolve(__dirname, 'dist');
          const srcAssets = path.resolve(__dirname, 'src/assets');
          const distAssets = path.resolve(distDir, 'src/assets');
          if (fs.existsSync(distDir) && fs.existsSync(srcAssets)) {
            fs.cpSync(srcAssets, distAssets, { recursive: true, force: true });
          }
        },
      },
      // Pre-renders the React app into static HTML inside dist/index.html
      // so search engines and AI crawlers receive complete HTML without JS.
      {
        name: 'prerender-static-html',
        apply: 'build',
        async closeBundle(error?: Error): Promise<void> {
          if (error || isSsrBuild) {
            return;
          }
          const distDir = path.resolve(__dirname, 'dist');
          const indexPath = path.join(distDir, 'index.html');
          const ssrOutDir = path.join(distDir, '.ssr-tmp');
          if (!fs.existsSync(indexPath)) {
            return;
          }

          try {
            await viteBuild({
              configFile: false,
              logLevel: 'silent',
              plugins: [react()],
              resolve: {
                alias: {
                  '@': path.resolve(__dirname, '.'),
                },
              },
              build: {
                ssr: path.resolve(__dirname, 'src/entry-prerender.tsx'),
                outDir: ssrOutDir,
                emptyOutDir: true,
                rollupOptions: {
                  output: {
                    entryFileNames: 'entry-prerender.mjs',
                  },
                },
              },
            });

            const entryUrl = pathToFileURL(path.join(ssrOutDir, 'entry-prerender.mjs')).href;
            const mod = (await import(entryUrl)) as { render: () => string };
            const appHtml = mod.render();
            const template = fs.readFileSync(indexPath, 'utf-8');
            const rendered = template.replace(
              '<div id="root"></div>',
              `<div id="root">${appHtml}</div>`
            );
            fs.writeFileSync(indexPath, rendered, 'utf-8');
          } finally {
            if (fs.existsSync(ssrOutDir)) {
              fs.rmSync(ssrOutDir, { recursive: true, force: true });
            }
          }
        },
      },
    ],
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
