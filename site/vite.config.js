import { networkInterfaces } from 'node:os';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';

const PORT = 3000;

// Local only: tells the page which address a phone on the same Wi-Fi can open.
function local(server) {
  server.middlewares.use((request, response, next) => {
    if (request.url.split('?')[0] !== '/lan.json') return next();
    const found = Object.entries(networkInterfaces())
      .filter(([name]) => !/vethernet|virtual|vmware|wsl|loopback/i.test(name))
      .flatMap(([, list]) => list)
      .find((item) => item.family === 'IPv4' && !item.internal);
    response.setHeader('Content-Type', 'application/json');
    return response.end(JSON.stringify({ url: found ? `http://${found.address}:${PORT}/` : null }));
  });
}

// Link previews need the picture's full address, which Vercel provides while it builds.
const host = process.env.VERCEL_PROJECT_PRODUCTION_URL;
const preview = {
  name: 'link-preview',
  transformIndexHtml: (html) => (host ? html.replace('content="./share.png"', `content="https://${host}/share.png"`) : html),
};

export default defineConfig({
  base: './',
  plugins: [preview, { name: 'local-app', configureServer: local, configurePreviewServer: local }],
  server: { port: PORT, strictPort: true, host: true },
  preview: { port: PORT, strictPort: true, host: true },
  build: {
    target: 'es2022',
    chunkSizeWarningLimit: 900,
    rollupOptions: {
      input: ['index.html', 'privacy.html'].map((file) => fileURLToPath(new URL(file, import.meta.url))),
    },
  },
});
