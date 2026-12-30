# Play Protect appeal

Send this once the signed 1.0.1 is live, at
https://support.google.com/googleplay/android-developer/contact/protectappeals

- **Package:** `com.musicmax.app`
- **Version:** 1.0.1 (2)
- **File:** the `MusicMax.apk` on the website
- **Warning shown:** "App blocked to protect your device. This app can request access to sensitive data."

## Explanation

Music Max is a lock screen music player. It shows what Spotify or Apple Music is playing, with controls.

It declares `BIND_NOTIFICATION_LISTENER_SERVICE` because Android's `MediaSessionManager.getActiveSessions()`
requires an enabled notification listener before an app can follow another app's media session. This is the
app's core feature.

It also uses the listener to show the small icons of apps with notifications waiting on its own lock screen
view. It does not read notification titles or text, does not store or send notification content, and does not
hide or dismiss notifications.

The app explains this access on screen before opening the setting, and the user turns it on themselves. It
declares no SMS or accessibility access. Its own code uses the network only to download album covers over
HTTPS. It has no accounts, ads or tracking.
