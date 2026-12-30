# Launching Music Max

## 1. Create your signing key (once)

```powershell
powershell -ExecutionPolicy Bypass -File scripts/create-key.ps1
```

You choose the password. Back up the `android-key` folder: without it you cannot update the app.

## 2. Build

```powershell
npm run release
```

`release/` then holds the `.aab` to upload to Google Play and an `.apk` to install directly.

## 3. Publish

1. Open a Google Play developer account and create the app.
2. Put `store/privacy-policy.html` online, with your contact email added, and paste its address in.
3. Fill in the listing from `store/listing.md` and the forms from `store/play-console-answers.md`.
4. Upload the `.aab` to a closed test first. New personal accounts must run one before going public.

## If Play Protect blocks the download

In some countries Google blocks any app from a browser, chat or file manager that declares notification
access. Music Max cannot work without it. Publishing on Google Play is the lasting fix. For the website
copy, file the appeal in `store/play-protect-appeal.md`.

## For each update

Raise `version` and `android.versionCode` in `app.json`, then build again.

## Check on a phone before each release

- Fresh install: setup opens, both switches work, the player opens on the lock screen.
- In each music app: play, pause, next, previous, drag to seek, pick from the queue.
- Swap between two music apps while one is playing.
- All three designs, each option, and a restart of the phone.
