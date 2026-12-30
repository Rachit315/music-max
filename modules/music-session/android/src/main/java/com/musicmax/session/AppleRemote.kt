package com.musicmax.session

import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Handler
import android.os.Looper
import android.os.SystemClock
import android.util.Log
import androidx.core.content.ContextCompat
import androidx.media3.common.C
import androidx.media3.common.MediaMetadata
import androidx.media3.common.Player.COMMAND_GET_METADATA
import androidx.media3.common.Player.COMMAND_GET_TIMELINE
import androidx.media3.common.Player.COMMAND_SEEK_IN_CURRENT_MEDIA_ITEM
import androidx.media3.common.Player.Events
import androidx.media3.common.Player as Media3Player
import androidx.media3.session.MediaController
import androidx.media3.session.SessionToken
import com.google.common.util.concurrent.ListenableFuture

/**
 * A Media3 connection to Apple Music, which tells us the song and queue and obeys seeking. It holds
 * Apple Music's service open, so it is let go once the music has been paused for a while.
 * Main thread only.
 */
object AppleRemote {
  private const val PATIENCE_MS = 3000L
  private const val IDLE_MS = 3 * 60_000L
  private const val SERVICE = "androidx.media3.session.MediaSessionService"
  private const val QUEUE_BEFORE = 6
  private const val QUEUE_AFTER = 18

  private val main = Handler(Looper.getMainLooper())
  private val rest = Runnable { if (LockActivity.isShowing) restLater() else release() }
  private var controller: MediaController? = null
  private var pending: ListenableFuture<MediaController>? = null
  private var attempt = 0
  private var last: Song? = null
  private val waiting = ArrayList<(MediaController?) -> Unit>()

  private val watcher = object : Media3Player.Listener {
    override fun onEvents(player: Media3Player, events: Events) = publish()
  }

  fun connect(context: Context) {
    if (controller?.isConnected == true || pending != null) return
    val app = context.applicationContext
    // It has to be the service: a connection made from the media session itself may not seek.
    val service = app.packageManager
      .queryIntentServices(Intent(SERVICE).setPackage(Player.APPLE.packages.first()), 0)
      .firstOrNull()?.serviceInfo ?: return finish(null)
    val mine = ++attempt
    val listener = object : MediaController.Listener {
      override fun onDisconnected(gone: MediaController) {
        if (controller === gone) {
          controller = null
          pending = null
          pause()
        }
      }
    }
    val token = SessionToken(app, ComponentName(service.packageName, service.name))
    val connecting = MediaController.Builder(app, token).setListener(listener).buildAsync()
    pending = connecting
    connecting.addListener({
      if (mine == attempt) {
        finish(
          try {
            connecting.get()
          } catch (e: Exception) {
            Log.w("MusicMax", "Apple Music refused the connection", e)
            null
          }
        )
      }
    }, ContextCompat.getMainExecutor(app))
  }

  /** Runs once connected, or with null if that is not possible soon. */
  fun use(context: Context, action: (MediaController?) -> Unit) {
    controller?.takeIf { it.isConnected }?.let {
      action(it)
      return
    }
    var used = false
    val once = { ready: MediaController? ->
      if (!used) {
        used = true
        action(ready)
      }
    }
    waiting += once
    main.postDelayed({ if (waiting.remove(once)) once(null) }, PATIENCE_MS)
    connect(context)
  }

  /** Lets go of Apple Music, but remembers its last song. */
  fun release() {
    main.removeCallbacks(rest)
    attempt++
    pending?.let { MediaController.releaseFuture(it) }
    pending = null
    controller = null
    val left = waiting.toList()
    waiting.clear()
    left.forEach { it(null) }
    pause()
  }

  /** Apple Music was switched off in the settings. */
  fun stop() {
    last = null
    release()
    MusicSession.report(Player.APPLE, null)
  }

  private fun finish(ready: MediaController?) {
    controller = ready
    if (ready == null) {
      pending = null
    } else {
      ready.addListener(watcher)
      publish()
    }
    val actions = waiting.toList()
    waiting.clear()
    actions.forEach { it(ready) }
  }

  private fun restLater() {
    main.removeCallbacks(rest)
    main.postDelayed(rest, IDLE_MS)
  }

  /** Without a connection nothing more will be heard, so the song must not appear to run on. */
  private fun pause() {
    val song = last?.takeIf { it.playing } ?: return
    val now = SystemClock.elapsedRealtime()
    last = song.copy(playing = false, position = song.position + now - song.readAt, readAt = now)
    MusicSession.report(Player.APPLE, last)
  }

  private fun publish() {
    val remote = controller ?: return
    if (remote.isPlaying) main.removeCallbacks(rest) else restLater()
    last = read(remote)
    MusicSession.report(Player.APPLE, last)
  }

  private fun read(remote: MediaController): Song? {
    if (!remote.isCommandAvailable(COMMAND_GET_METADATA)) return null
    val about = remote.mediaMetadata
    val title = about.title?.toString()?.takeIf { it.isNotEmpty() } ?: return null
    return Song(
      title = title,
      artist = artistOf(about),
      album = about.albumTitle?.toString().orEmpty(),
      duration = remote.duration.takeIf { it != C.TIME_UNSET }?.coerceAtLeast(0) ?: 0,
      playing = remote.isPlaying,
      position = remote.currentPosition.coerceAtLeast(0),
      readAt = SystemClock.elapsedRealtime(),
      cover = coverOf(about),
      canSeek = remote.isCommandAvailable(COMMAND_SEEK_IN_CURRENT_MEDIA_ITEM),
      queue = if (remote.isCommandAvailable(COMMAND_GET_TIMELINE)) queueOf(remote) else emptyList()
    )
  }

  private fun queueOf(remote: MediaController): List<Song.Entry> {
    val now = remote.currentMediaItemIndex
    val from = (now - QUEUE_BEFORE).coerceAtLeast(0)
    val to = (now + QUEUE_AFTER).coerceAtMost(remote.mediaItemCount - 1)
    return (from..to).map { index ->
      val item = remote.getMediaItemAt(index)
      val about = item.mediaMetadata
      Song.Entry("$index:${item.mediaId}", about.title?.toString().orEmpty(), artistOf(about), about.artworkUri, index - now)
    }
  }

  private fun artistOf(about: MediaMetadata) = (about.artist ?: about.albumArtist)?.toString().orEmpty()

  private fun coverOf(about: MediaMetadata): Cover? {
    val data = about.artworkData
    val uri: Uri? = about.artworkUri
    return when {
      data != null -> Cover("data:${data.contentHashCode()}") { Artwork.decode(data) }
      uri != null -> Cover(uri.toString()) { Artwork.read(it, uri, Artwork.MAX_SIZE) }
      else -> null
    }
  }
}
