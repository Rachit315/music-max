package com.musicmax.session

import android.content.Context

object LockSettings {
  private const val ENABLED = "lock_screen_enabled"
  private const val LOOK = "look"
  private const val SPOTIFY_HEARD = "spotify_heard"
  private const val DISABLED_PLAYERS = "disabled_players"

  private fun prefs(context: Context) =
    context.getSharedPreferences("musicmax", Context.MODE_PRIVATE)

  fun isEnabled(context: Context) = prefs(context).getBoolean(ENABLED, true)

  fun setEnabled(context: Context, enabled: Boolean) {
    prefs(context).edit().putBoolean(ENABLED, enabled).apply()
  }

  /** Spotify has announced a song at least once, so its setting was on. */
  fun spotifyHeard(context: Context) = prefs(context).getBoolean(SPOTIFY_HEARD, false)

  fun setSpotifyHeard(context: Context) {
    if (!spotifyHeard(context)) prefs(context).edit().putBoolean(SPOTIFY_HEARD, true).apply()
  }

  fun disabledPlayers(context: Context): Set<String> =
    prefs(context).getStringSet(DISABLED_PLAYERS, null).orEmpty()

  fun setPlayerEnabled(context: Context, id: String, enabled: Boolean) {
    val off = disabledPlayers(context).toMutableSet()
    if (enabled) off -= id else off += id
    prefs(context).edit().putStringSet(DISABLED_PLAYERS, off).apply()
  }

  /** The user's design choices, as JSON written by the UI. */
  fun look(context: Context): String = prefs(context).getString(LOOK, null) ?: "{}"

  fun setLook(context: Context, json: String) {
    prefs(context).edit().putString(LOOK, json).apply()
  }
}
