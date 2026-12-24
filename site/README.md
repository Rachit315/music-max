# Music Max website

```powershell
npm install
npm run serve   # builds, then opens on http://localhost:3000 and on your Wi-Fi address
npm run dev     # the same, reloading as you edit
```

The download button serves `public/MusicMax.apk`, which `npm run release` in the main folder refreshes. On Vercel, the root directory is `site`, and every push updates the live site. `src/main.js` holds the scroll story, `src/world.js` the 3D scene, `src/draw.js` the lock screens.
