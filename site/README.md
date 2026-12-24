# Music Max website

```powershell
npm install
npm run serve   # builds, then opens on http://localhost:3000 and on your Wi-Fi address
npm run dev     # the same, reloading as you edit
```

Locally the download button hands out the newest build in `../release`. On Vercel, set the root directory to `site`. `vercel.json` does the rest, and points the button at the newest GitHub release, which must have a file named `MusicMax.apk`. `src/main.js` holds the scroll story, `src/world.js` the 3D scene, `src/draw.js` the lock screens.
