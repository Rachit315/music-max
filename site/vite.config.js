import { createReadStream, existsSync, readFileSync, statSync } from 'node:fs';
import { networkInterfaces } from 'node:os';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';

const PORT = 3000;

/** The newest build on this computer. Only read when someone downloads it, so hosts can build without it. */
function localApk() {
  const { version } = JSON.parse(readFileSync(new URL('../app.json', import.meta.url))).expo;
  return fileURLToPath(new URL(`../release/MusicMax-${version}.apk`, import.meta.url));
}

// Local only: hands out the newest build from release/, and tells the page which address a phone
// on the same Wi-Fi can open. The published site uses VITE_APK_URL instead.
function local(server) {
  server.middlewares.use((request, response, next) => {
    const path = request.url.split('?')[0];
    if (path === '/MusicMax.apk') {
      const apk = localApk();
      if (!existsSync(apk)) {
        response.statusCode = 404;
        return response.end('Build the app first: npm run release');
      }
      response.setHeader('Content-Type', 'application/vnd.android.package-archive');
      response.setHeader('Content-Disposition', 'attachment; filename="MusicMax.apk"');
      response.setHeader('Content-Length', statSync(apk).size);
      if (request.method === 'HEAD') return response.end();
      return createReadStream(apk).pipe(response);
    }
    if (path === '/lan.json') {
      const found = Object.entries(networkInterfaces())
        .filter(([name]) => !/vethernet|virtual|vmware|wsl|loopback/i.test(name))
        .flatMap(([, list]) => list)
        .find((item) => item.family === 'IPv4' && !item.internal);
      response.setHeader('Content-Type', 'application/json');
      return response.end(JSON.stringify({ url: found ? `http://${found.address}:${PORT}/` : null }));
    }
    next();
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
