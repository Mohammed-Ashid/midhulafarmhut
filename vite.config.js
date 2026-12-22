import { readFileSync } from 'node:fs';
import { defineConfig, transformWithEsbuild } from 'vite';

// Writes the page and its CSS straight into index.html, so the first screen needs one request.
function staticPage() {
  let server;
  return {
    name: 'static-page',
    configureServer(s) { server = s; },
    handleHotUpdate({ file, server: s }) {
      if (/src\/(page|data)\.js$|styles\.css$/.test(file)) s.ws.send({ type: 'full-reload' });
    },
    transformIndexHtml: {
      order: 'pre',
      async handler(html) {
        const page = server ? await server.ssrLoadModule('/src/page.js') : await import('./src/page.js');
        const { missing } = await import('./src/data.js');
        const css = await transformWithEsbuild(readFileSync('src/styles.css', 'utf8'), 'styles.css', { loader: 'css', minify: true });
        if (!server && missing().length) console.warn('\nStill to fill in (src/data.js): ' + missing().join(', ') + '\n');
        const body = page.render().replace(/\n\s*/g, '\n').replace(/>\n+</g, '>\n<');
        return html.replace('<!--css-->', () => `<style>${css.code.trim()}</style>`).replace('<!--page-->', () => body);
      },
    },
  };
}

// Relative paths, so the build works under /midhulafarmhut/ and on a custom domain.
export default defineConfig({
  base: './',
  plugins: [staticPage()],
  build: { target: 'es2020', modulePreload: { polyfill: false }, chunkSizeWarningLimit: 700 },
});
