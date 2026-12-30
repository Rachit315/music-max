package com.musicmax.session

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.media.AudioManager
import android.net.Uri
import android.os.SystemClock
import android.util.Log
import androidx.core.content.ContextCompat
import org.json.JSONObject

/**
 * Spotify announces each song and every play or pause to the whole phone, once "Device Broadcast
 * Status" is on in its settings. The last announcement stays available to apps that start later.
 * Main thread only.
 */
object SpotifyBroadcasts : BroadcastReceiver() {
  private const val METADATA = "com.spotify.music.metadatachanged"
  private const val PLAYBACK = "com.spotify.music.playbackstatechanged"
  private val trackId = Regex("spotify:track:([A-Za-z0-9]{22})")

  private var listening = false
  private var id = ""
  private var song: Song? = null

  fun start(context: Context) {
    if (listening) return
    listening = true
    // Spotify is another app, so its announcements only reach an exported receiver.
    for (action in listOf(METADATA, PLAYBACK)) {
      ContextCompat.registerReceiver(context, this, IntentFilter(action), ContextCompat.RECEIVER_EXPORTED)
    }
  }

  fun stop(context: Context) {
    if (!listening) return
    listening = false
    context.unregisterReceiver(this)
    id = ""
    song = null
    MusicSession.report(Player.SPOTIFY, null)
  }

  /** Whether Spotify's setting is on, as far as this phone can tell. */
  fun isSharing(context: Context): Boolean =
    LockSettings.spotifyHeard(context) || listOf(METADATA, PLAYBACK).any { action ->
      ContextCompat.registerReceiver(context, null, IntentFilter(action), ContextCompat.RECEIVER_EXPORTED) != null
    }

  override fun onReceive(context: Context, intent: Intent) {
    val next = try {
      read(context, intent)
    } catch (e: RuntimeException) {
      // Any app can send these, so what is inside may be malformed.
      Log.w("MusicMax", "Unreadable Spotify announcement: ${e.javaClass.simpleName}")
      return
    } ?: return
    LockSettings.setSpotifyHeard(context)
    song = next
    MusicSession.report(Player.SPOTIFY, next)
  }

  private fun read(context: Context, intent: Intent): Song? {
    val now = SystemClock.elapsedRealtime()
    val audible = context.getSystemService(AudioManager::class.java).isMusicActive
    val age = number(intent, "timeSent")?.let { (System.currentTimeMillis() - it).coerceAtLeast(0) } ?: 0
    val newId = intent.getStringExtra("id") ?: id
    val changed = newId != id
    val before = song?.takeUnless { changed }

    val title = intent.getStringExtra("track") ?: before?.title.orEmpty()
    // Not every announcement names the song. One that does arrives alongside it.
    if (title.isEmpty()) return null
    id = newId

    val position = number(intent, "playbackPosition")
    // An old announcement may still say "playing" after Spotify was closed.
    val playing = if (intent.hasExtra("playing")) intent.getBooleanExtra("playing", false) && (age < 5000 || audible)
    else song?.playing ?: audible
    val isAdvert = newId.startsWith("spotify:ad")
    return Song(
      title = title,
      artist = intent.getStringExtra("artist") ?: before?.artist.orEmpty(),
      album = intent.getStringExtra("album") ?: before?.album.orEmpty(),
      duration = (number(intent, "length")?.let(::milliseconds) ?: before?.duration ?: 0).coerceAtLeast(0),
      playing = playing,
      position = (position ?: before?.position ?: 0).coerceAtLeast(0),
      readAt = if (position == null && before != null) before.readAt else now - age,
      cover = trackId.matchEntire(newId)?.let { match -> Cover(newId) { cover(match.groupValues[1]) } },
      canNext = !isAdvert,
      canPrevious = !isAdvert
    )
  }

  /** Spotify documents seconds but has long sent milliseconds. No song is that short, or that long. */
  private fun milliseconds(length: Long) = if (length < 10_000) length * 1000 else length

  private fun number(intent: Intent, key: String): Long? {
    @Suppress("DEPRECATION")
    return (intent.extras?.get(key) as? Number)?.toLong()
  }

  /** Spotify's public address for link previews gives the cover of a song. */
  private fun cover(track: String) =
    Artwork.fetch("https://open.spotify.com/oembed?url=https://open.spotify.com/track/$track")?.let { reply ->
      val small = JSONObject(String(reply)).optString("thumbnail_url")
      val host = Uri.parse(small).host.orEmpty()
      if (!host.endsWith(".spotifycdn.com") && !host.endsWith(".scdn.co")) return@let null
      // The same picture at 640 pixels instead of 300.
      Artwork.decode(Artwork.fetch(small.replace("ab67616d00001e02", "ab67616d0000b273")) ?: Artwork.fetch(small))
    }
}
