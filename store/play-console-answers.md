# Answers for the Play Console forms

These describe what the app does today. Check them again if the app changes.

## Data safety
- Does the app collect or share user data? **No.** Everything stays on the device.
- Is data encrypted in transit? The only traffic is downloading queue covers over HTTPS.
- Can users request deletion? Nothing is held outside the phone. Uninstalling deletes it.

## Sensitive permissions
- **Notification access (`BIND_NOTIFICATION_LISTENER_SERVICE`)**: Core feature. Android requires it to
  read the active media session (song, cover, controls) of the user's music app, and it is used to show
  the small icons of apps with notifications waiting. Notification text is never read, stored or sent.
  The app explains this on screen before opening the setting.
- **Display over other apps (`SYSTEM_ALERT_WINDOW`)**: Core feature. Lets the player open over the lock
  screen when the screen turns off during playback. The app never draws over other apps, and it does not
  bypass the phone's lock.

## Other declarations
- Ads: no. In-app purchases: no. Login needed for review: no.
- Reviewer note: install Spotify or Apple Music, finish setup in Music Max, play a song,
  lock the phone and wake it.
- Target audience: 13 and over. Content rating: no objectionable content.
