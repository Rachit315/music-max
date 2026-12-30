# Answers for the Play Console forms

These describe what the app does today. Check them again if the app changes.

## Data safety
- Does the app collect or share user data? **No.** Everything stays on the device.
- Is data encrypted in transit? The only traffic is finding and downloading covers over HTTPS.
- Can users request deletion? Nothing is held outside the phone. Uninstalling deletes it.

## Sensitive permissions
- **Foreground service, special use (`FOREGROUND_SERVICE_SPECIAL_USE`)**: Listens for the song playing in
  Spotify or Apple Music while the phone is locked, so the lock screen player can open. It stops when
  "Show on lock screen" is switched off.
- **Display over other apps (`SYSTEM_ALERT_WINDOW`)**: Core feature. Lets the player open over the lock
  screen when the screen turns off during playback. The app never draws over other apps, and it does not
  bypass the phone's lock.

## Other declarations
- Ads: no. In-app purchases: no. Login needed for review: no.
- Reviewer note: install Spotify or Apple Music, finish setup in Music Max (for Spotify, turn on
  Device Broadcast Status in Spotify's settings), play a song,
  lock the phone and wake it.
- Target audience: 13 and over. Content rating: no objectionable content.
