package com.musicmax.session

import android.content.Context
import android.media.AudioManager
import android.net.Uri
import android.os.Handler
import android.os.Looper
import android.os.SystemClock
import android.util.Log
import android.view.KeyEvent
import androidx.media3.common.Player as Media3Player
import java.io.File

/**
 * Keeps the last song of each supported music app and shows whichever played last.
 * All state is read and written on the main thread.
 */
object MusicSession {
  private const val TAG = "MusicMax"
  private const val MOST_STEPS = 18
  private const val STEP_MS = 90L

  private val main = Handler(Looper.getMainLooper())

  private var app: Context? = null
  private val songs = LinkedHashMap<Player, Song>()
  private var player: Player? = null
  private var artwork: Artwork.Saved? = null
  private var artRequest = 0

  /** Queue artwork by address. A null value means it is loading or has none. */
  private val queueArt = HashMap<Uri, Artwork.Saved?>()

  /** Set by the JS module while the UI is listening. */
  @Volatile var onChange: ((Map<String, Any?>) -> Unit)? = null

  /** The latest finished state. Safe to read from any thread. */
  @Volatile var latest: Map<String, Any?> = emptyMap()
    private set

  /** Set by the service, to react to playback starting on a locked phone. */
  var onPlaybackStart: (() -> Unit)? = null

  private val song: Song? get() = player?.let(songs::get)

  val isPlaying: Boolean get() = song?.playing == true

  private val notify = Runnable { publish() }

  private fun publish() {
    latest = snapshot()
    onChange?.invoke(latest)
  }

  fun start(context: Context) {
    app = context.applicationContext
  }

  /** A music app has something new to say, or null when it is no longer followed. */
  fun report(from: Player, next: Song?) {
    if (next == null && from !in songs) return
    val before = songs[from]
    val wasPlaying = isPlaying
    if (next == null) songs.remove(from) else songs[from] = next
    val now = song
    val target = when {
      now == null -> songs.entries.firstOrNull { it.value.playing }?.key ?: songs.keys.firstOrNull()
      now.playing -> player
      // Starting a song in another app moves the player over to it.
      else -> songs.entries.firstOrNull { it.value.playing }?.key ?: player
    }
    if (target != player) {
      player = target
      queueArt.clear()
      loadArtwork()
    } else if (from != player) {
      return
    } else if (before?.cover != next?.cover || before?.title != next?.title) {
      loadArtwork()
    }
    notifyChanged()
    if (isPlaying && !wasPlaying) onPlaybackStart?.invoke()
  }

  private fun snapshot(): Map<String, Any?> {
    val song = song
    return mapOf(
      "active" to (song != null),
      "player" to (player?.id ?: ""),
      "canSeek" to (song?.canSeek == true),
      "canNext" to (song?.canNext == true),
      "canPrevious" to (song?.canPrevious == true),
      "title" to song?.title.orEmpty(),
      "artist" to song?.artist.orEmpty(),
      "album" to song?.album.orEmpty(),
      "artwork" to artwork?.uri,
      "colors" to (artwork?.colors ?: emptyList<String>()),
      "playing" to isPlaying,
      "position" to positionOf(song).toDouble(),
      "readAt" to System.currentTimeMillis().toDouble(),
      "duration" to (song?.duration ?: 0L).toDouble(),
      "queue" to queue(song)
    )
  }

  fun togglePlay() = pressKey(if (isPlaying) KeyEvent.KEYCODE_MEDIA_PAUSE else KeyEvent.KEYCODE_MEDIA_PLAY)

  fun next() = pressKey(KeyEvent.KEYCODE_MEDIA_NEXT)

  fun previous() = pressKey(KeyEvent.KEYCODE_MEDIA_PREVIOUS)

  /** The player has come on screen, so make sure what it shows is current. */
  fun wake() {
    val context = app ?: return
    if (player == Player.APPLE) AppleRemote.connect(context)
    if (artwork == null) loadArtwork()
  }

  fun seekTo(positionMs: Long) {
    val context = app ?: return
    if (player != Player.APPLE) return
    AppleRemote.use(context) { remote ->
      if (remote?.isCommandAvailable(Media3Player.COMMAND_SEEK_IN_CURRENT_MEDIA_ITEM) == true) {
        remote.seekTo(positionMs.coerceAtLeast(0L))
      } else {
        Log.w(TAG, "Apple Music does not allow seeking right now")
      }
    }
  }

  /** Plays the queue entry `steps` away. */
  fun skipBy(steps: Int, title: String) {
    val context = app ?: return
    if (player != Player.APPLE) return stepBy(steps)
    AppleRemote.use(context) { remote ->
      val index = (remote?.currentMediaItemIndex ?: 0) + steps
      // Jump only when the entry there is the one that was tapped; with shuffle it may not be.
      if (remote != null && remote.isCommandAvailable(Media3Player.COMMAND_SEEK_TO_MEDIA_ITEM) &&
        index in 0 until remote.mediaItemCount &&
        remote.getMediaItemAt(index).mediaMetadata.title?.toString() == title
      ) {
        remote.seekToDefaultPosition(index)
      } else {
        stepBy(steps)
      }
    }
  }

  /** Moves through the queue one song at a time. */
  private fun stepBy(steps: Int) {
    // "Previous" first returns to the start of a song that is more than a few seconds in.
    val restart = if (steps < 0 && positionOf(song) > 3000) 1 else 0
    repeat(kotlin.math.abs(steps).coerceAtMost(MOST_STEPS) + restart) { i ->
      main.postDelayed({ if (steps > 0) next() else previous() }, i * STEP_MS)
    }
  }

  /** The same as a button on headphones: Android passes it to the app that played last. */
  private fun pressKey(code: Int) {
    val audio = app?.getSystemService(AudioManager::class.java) ?: return
    audio.dispatchMediaKeyEvent(KeyEvent(KeyEvent.ACTION_DOWN, code))
    audio.dispatchMediaKeyEvent(KeyEvent(KeyEvent.ACTION_UP, code))
  }

  private fun queue(song: Song?): List<Map<String, Any?>> {
    if (song == null) return emptyList()
    // Not every player shares its queue. The song itself is always known.
    val entries = song.queue.ifEmpty { listOf(Song.Entry("now", song.title, song.artist, null, 0)) }
    return entries.map { entry ->
      if (entry.cover != null && entry.cover !in queueArt) loadQueueArt(entry.cover)
      val art = (if (entry.offset == 0) artwork else null) ?: entry.cover?.let(queueArt::get)
      mapOf(
        "id" to entry.id,
        "title" to entry.title,
        "artist" to entry.artist,
        "artwork" to art?.uri,
        "colors" to (art?.colors ?: emptyList<String>()),
        "offset" to entry.offset
      )
    }
  }

  private fun loadQueueArt(uri: Uri) {
    val context = app ?: return
    if (queueArt.size > 200) queueArt.clear()
    queueArt[uri] = null
    background {
      val saved = Artwork.read(context, uri)?.let { Artwork.save(artDir(context), it, thumbnail = true) }
      if (saved != null) {
        main.post {
          queueArt[uri] = saved
          notifyChanged()
        }
      }
    }
  }

  /** An app reports its position only when it changes, so add the time elapsed since then. */
  private fun positionOf(song: Song?): Long {
    if (song == null) return 0L
    val position = if (song.playing) song.position + SystemClock.elapsedRealtime() - song.readAt else song.position
    return position.coerceIn(0L, if (song.duration > 0) song.duration else Long.MAX_VALUE)
  }

  /** A skip fires several callbacks at once; the UI needs only the result. */
  private fun notifyChanged() {
    main.removeCallbacks(notify)
    main.postDelayed(notify, 16)
  }

  private fun loadArtwork() {
    val request = ++artRequest
    artwork = null
    val context = app ?: return
    val cover = song?.cover ?: return
    background {
      val dir = artDir(context)
      val saved = cover.load(context)?.let { Artwork.save(dir, it, thumbnail = false) } ?: return@background
      Artwork.prune(dir)
      main.post {
        // A newer song may have replaced this one while the file was being written.
        if (request == artRequest) {
          artwork = saved
          notifyChanged()
        }
      }
    }
  }

  private fun artDir(context: Context) = File(context.cacheDir, "artwork")

  private fun background(work: () -> Unit) = Artwork.executor.execute {
    try {
      work()
    } catch (e: Exception) {
      Log.w(TAG, "Could not load artwork: ${e.javaClass.simpleName}")
    }
  }

  // Last, once everything above exists: the state before any music app has been seen.
  init {
    latest = snapshot()
  }
}
