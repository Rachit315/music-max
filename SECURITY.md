# Security and permissions review

## Changed in 1.0.1, 30 December 2026

Notification access was removed, so Play Protect has no sensitive access to object to. The sections below
describe 1.0.0 where they mention `Notices.kt` or `MusicListenerService.kt`, which no longer exist.

- **Songs** now come from Spotify's public "Device Broadcast Status" announcements and a direct Media3
  connection to Apple Music.
- **Known and accepted:** Spotify's announcements carry no proof of sender. Another app could show a false
  song title, but gains no access. Covers are downloaded only from Spotify's own servers.
- **Added permissions:** `FOREGROUND_SERVICE`, `FOREGROUND_SERVICE_SPECIAL_USE` and `RECEIVE_BOOT_COMPLETED`,
  to keep listening while locked and after a restart.
- **Network:** the ID of a Spotify song is sent to Spotify to find its cover.

23 December 2026, version 1.0.0. Checked against Google's [Android skills](https://github.com/android/skills)
(commit 8e780ad): `android-permissions-security`, `android-intent-security`, `play-policy-insights` and
`anr-audit-and-fix`, plus Android Lint.

## Fixed

| Priority | Problem | Change |
|---|---|---|
| High | Crash on Android 7 to 8.1: a notification check used a call added in Android 9 | Version check in `Notices.kt`. Lint now blocks a release that repeats this |
| High | Music state was read and changed on two threads at once, which could crash at random | One thread owns it; the UI reads a finished copy (`MusicSession.kt`) |
| Medium | Artwork addresses come from other apps, but any size and the app's own files were accepted | HTTPS or shared content only, never this app's files, 10 MB limit (`Artwork.kt`) |
| Medium | The player could try to open after "Display over other apps" was switched off | Checked each time (`MusicListenerService.kt`) |
| Medium | Notification lists were fetched on the main thread, a freeze risk | Moved to the background (`Notices.kt`) |
| Low | More notification types were requested than are shown | Only conversations and alerts are requested |
| Low | Unused parts of libraries were included: one reachable from outside, one file sharer | Removed from the manifest |
| Low | Unused `ACCESS_NETWORK_STATE` permission | Removed |
| Low | Unencrypted traffic was blocked only by default | Refused explicitly |
| Low | A phone without a given settings page would crash the app | Falls back to the app's own page |

## Permissions kept, and why

| Permission | Reason |
|---|---|
| Foreground service, start after restart | Listens for songs while the phone is locked |
| Display over other apps | Opens the player when the screen turns off |
| Internet | Downloads queue covers |

The sensitive switch is explained in the app before the user is sent to turn it on.

## Reachable from other apps

- `MainActivity`: the launcher icon. It takes no input from the intent.
- `SpotifyBroadcasts`: accepts song announcements while the player is switched on.
- `ProfileInstallReceiver` (AndroidX): needs `DUMP`, which normal apps cannot hold.
- `LockActivity`, the player, is private. It shows over the lock screen but never unlocks the phone, and
  leads only to Android's own PIN or fingerprint prompt.

## Does not apply

No C or C++ of our own (JNI skill), no accounts or login, no runtime permission dialogs, no
`PendingIntent`, no content provider, no Jetpack Compose.

## Known and accepted

- `npm audit` reports 13 issues, all in tools that build the app. None are part of what users install.
- Music apps are recognised by package name. A fake app using one of those names could show false song
  details, but gains no access to anything.

## Play policy scan

`play-policy-insights` was run on a copy of the project. It raised no restricted-permission check and
matched five kinds of data, each traced by hand. None leaves the phone:

| Matched | What it really is |
|---|---|
| Music, videos | The name "Music Max" and Android's `MediaController`. No media files are opened |
| Other audio | `SoundPool`, playing the app's own two tape sounds |
| Apps on device | Checks whether the two supported music apps are installed, shown only on screen |
| User account | The letters "uid" inside ordinary words. There are no accounts |

It also listed the storage permissions, because it reads the lines that remove them as requests. They
are not in the built app. Its lookup on Google Play and its multi-agent review stage were not used.

The only network call in the app's own code is the HTTPS cover lookup and download through `Artwork.kt`.
