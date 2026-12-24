package com.musicmax.session

import android.content.Context
import android.graphics.Bitmap
import android.media.MediaMetadata
import android.media.session.MediaController
import android.media.session.MediaSession
import android.media.session.PlaybackState
import android.os.Handler
import android.os.Looper
import android.os.SystemClock
import android.util.Log
import android.view.KeyEvent
import androidx.media3.common.Player as Media3Player
import java.io.File

/**
 * Follows the media sessions of the supported music apps and shows whichever played last.
 * All state is read and written on the main thread.
 */
object MusicSession {
  private const val TAG = "MusicMax"
  private const val QUEUE_BEFORE = 6
  private const val QUEUE_AFTER = 18
  private const val STEP_MS = 90L

  private val main = Handler(Looper.getMainLooper())

  private var app: Context? = null
  private val tracked = LinkedHashMap<MediaSession.Token, Tracked>()
  private var active: Tracked? = null
  private var artwork: Artwork.Saved? = null
  private var artRequest = 0

  /** Queue artwork by queue entry. A null value means it is loading or has none. */
  private val queueArt = HashMap<String, Artwork.Saved?>()

  /** Set by the JS module while the UI is listening. */
  @Volatile var onChange: ((Map<String, Any?>) -> Unit)? = null

  /** The latest finished state. Safe to read from any thread. */
  @Volatile var latest: Map<String, Any?> = emptyMap()
    private set

  init {
    Notices.watchers += { notifyChanged() }
  }

  /** Set by the service, to react to playback starting on a locked phone. */
  var onPlaybackChange: (() -> Unit)? = null

  private val controller: MediaController? get() = active?.controller
  private val player: Player? get() = active?.player

  val isPlaying: Boolean get() = active?.isPlaying == true

  private val notify = Runnable { publish() }

  private fun publish() {
    latest = snapshot()
    onChange?.invoke(latest)
  }

  /** Keeps what the player last reported, so reading it never waits on another app. */
  private class Tracked(val controller: MediaController, val player: Player) : MediaController.Callback() {
    var state: PlaybackState? = controller.playbackState
      private set
    var metadata: MediaMetadata? = controller.metadata
      private set
    var queue: List<MediaSession.QueueItem> = controller.queue.orEmpty()
      private set

    val isPlaying: Boolean
      get() = when (state?.state) {
        PlaybackState.STATE_PLAYING,
        PlaybackState.STATE_FAST_FORWARDING,
        PlaybackState.STATE_REWINDING -> true
        else -> false
      }

    /** A player that is signed out or broken still lists its last song, but nothing can control it. */
    val isUsable: Boolean
      get() = state?.state != PlaybackState.STATE_ERROR

    override fun onPlaybackStateChanged(state: PlaybackState?) {
      this.state = state
      if (active === this && !isUsable) {
        follow(best())
        return
      }
      if (active == null && isUsable) {
        follow(this)
        return
      }
      // Starting a song in another app moves the player over to it.
      if (active !== this) {
        if (isPlaying && active?.isPlaying != true) follow(this)
        return
      }
      if (!isPlaying) {
        // The other app may have started a moment before this one stopped.
        tracked.values.firstOrNull { it.isPlaying }?.let {
          follow(it)
          return
        }
      }
      notifyChanged()
      onPlaybackChange?.invoke()
    }

    override fun onMetadataChanged(metadata: MediaMetadata?) {
      this.metadata = metadata
      if (active !== this) return
      loadArtwork(metadata)
      notifyChanged()
    }

    override fun onQueueChanged(queue: MutableList<MediaSession.QueueItem>?) {
      this.queue = queue.orEmpty()
      if (active === this) notifyChanged()
    }

    override fun onSessionDestroyed() = drop(controller.sessionToken)
  }

  fun attach(context: Context, sessions: List<MediaController>?) {
    app = context.applicationContext
    val off = LockSettings.disabledPlayers(context)
    val wanted = sessions.orEmpty().mapNotNull { session ->
      Player.of(session.packageName)?.takeIf { it.id !in off }?.let { session to it }
    }
    val tokens = wanted.map { it.first.sessionToken }.toSet()
    tracked.keys.filter { it !in tokens }.forEach(::drop)
    for ((session, owner) in wanted) {
      if (session.sessionToken in tracked) continue
      val entry = Tracked(session, owner)
      tracked[session.sessionToken] = entry
      session.registerCallback(entry, main)
    }
    if (active?.isPlaying != true) {
      follow(tracked.values.firstOrNull { it.isPlaying } ?: active?.takeIf { it.isUsable } ?: best())
    }
  }

  fun detach() = tracked.keys.toList().forEach(::drop)

  /** Android lists the most recently used session first. Prefer one that has a song loaded. */
  private fun best(): Tracked? {
    val usable = tracked.values.filter { it.isUsable }
    return usable.firstOrNull { it.isPlaying } ?: usable.firstOrNull { it.metadata != null } ?: usable.firstOrNull()
  }

  private fun drop(token: MediaSession.Token) {
    val gone = tracked.remove(token) ?: return
    gone.controller.unregisterCallback(gone)
    if (active === gone) {
      active = null
      follow(best())
    }
  }

  private fun follow(next: Tracked?) {
    if (next === active && next != null) return
    active = next
    artRequest++
    artwork = null
    queueArt.clear()
    if (next?.player != Player.APPLE) AppleRemote.release() else if (LockActivity.isShowing) connectRemote()
    loadArtwork(next?.metadata)
    notifyChanged()
    onPlaybackChange?.invoke()
  }

  private fun snapshot(): Map<String, Any?> {
    val metadata = active?.metadata
    val state = active?.state
    return mapOf(
      "active" to (metadata != null),
      "player" to (player?.id ?: ""),
      "canSeek" to can(state, PlaybackState.ACTION_SEEK_TO),
      "canNext" to can(state, PlaybackState.ACTION_SKIP_TO_NEXT),
      "canPrevious" to can(state, PlaybackState.ACTION_SKIP_TO_PREVIOUS),
      "title" to (metadata?.getString(MediaMetadata.METADATA_KEY_TITLE) ?: ""),
      "artist" to (
        metadata?.getString(MediaMetadata.METADATA_KEY_ARTIST)
          ?: metadata?.getString(MediaMetadata.METADATA_KEY_ALBUM_ARTIST)
          ?: ""
      ),
      "album" to (metadata?.getString(MediaMetadata.METADATA_KEY_ALBUM) ?: ""),
      "artwork" to artwork?.uri,
      "colors" to (artwork?.colors ?: emptyList<String>()),
      "playing" to isPlaying,
      "position" to positionOf(state).toDouble(),
      "readAt" to System.currentTimeMillis().toDouble(),
      "duration" to (metadata?.getLong(MediaMetadata.METADATA_KEY_DURATION) ?: 0L).coerceAtLeast(0L).toDouble(),
      "queue" to queue(active?.queue.orEmpty(), metadata, state),
      "notices" to Notices.current.size
    )
  }

  /** Free plans and adverts can switch off seeking and skipping, and the player says so here. */
  private fun can(state: PlaybackState?, action: Long) = state != null && state.actions and action != 0L

  fun togglePlay() {
    val target = active ?: return
    val playing = target.isPlaying
    when {
      target.player.usesMediaKeys ->
        pressKey(if (playing) KeyEvent.KEYCODE_MEDIA_PAUSE else KeyEvent.KEYCODE_MEDIA_PLAY)
      playing -> target.controller.transportControls.pause()
      else -> target.controller.transportControls.play()
    }
  }

  fun next() {
    val target = active ?: return
    if (target.player.usesMediaKeys) pressKey(KeyEvent.KEYCODE_MEDIA_NEXT)
    else target.controller.transportControls.skipToNext()
  }

  fun previous() {
    val target = active ?: return
    if (target.player.usesMediaKeys) pressKey(KeyEvent.KEYCODE_MEDIA_PREVIOUS)
    else target.controller.transportControls.skipToPrevious()
  }

  fun connectRemote() {
    val context = app ?: return
    if (player == Player.APPLE) AppleRemote.connect(context)
  }

  fun seekTo(positionMs: Long) {
    val context = app ?: return
    val target = active ?: return
    val position = positionMs.coerceAtLeast(0L)
    if (target.player != Player.APPLE) {
      target.controller.transportControls.seekTo(position)
      return
    }
    AppleRemote.use(context) { remote ->
      if (remote?.isCommandAvailable(Media3Player.COMMAND_SEEK_IN_CURRENT_MEDIA_ITEM) == true) {
        remote.seekTo(position)
      } else {
        Log.w(TAG, "Apple Music does not allow seeking right now")
      }
    }
  }

  /** Plays the queue entry `steps` away. */
  fun skipBy(steps: Int, title: String) {
    val context = app ?: return
    val target = active ?: return
    if (target.player != Player.APPLE) {
      val items = target.queue
      val state = target.state
      val item = items.getOrNull(activeIndex(items, target.metadata, state) + steps)
      if (item?.description?.title?.toString() == title && can(state, PlaybackState.ACTION_SKIP_TO_QUEUE_ITEM)) {
        target.controller.transportControls.skipToQueueItem(item.queueId)
      } else {
        stepBy(steps)
      }
      return
    }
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
    val restart = if (steps < 0 && positionOf(active?.state) > 3000) 1 else 0
    repeat(kotlin.math.abs(steps).coerceAtMost(QUEUE_AFTER) + restart) { i ->
      main.postDelayed({ if (steps > 0) next() else previous() }, i * STEP_MS)
    }
  }

  private fun pressKey(code: Int) {
    val target = controller ?: return
    target.dispatchMediaButtonEvent(KeyEvent(KeyEvent.ACTION_DOWN, code))
    target.dispatchMediaButtonEvent(KeyEvent(KeyEvent.ACTION_UP, code))
  }

  private fun activeIndex(
    items: List<MediaSession.QueueItem>,
    metadata: MediaMetadata?,
    state: PlaybackState?
  ): Int {
    val title = metadata?.getString(MediaMetadata.METADATA_KEY_TITLE)
    val byId = items.indexOfFirst { it.queueId == state?.activeQueueItemId }
    // The active id can lag behind a skip, so trust it only when the title agrees.
    if (byId >= 0 && items[byId].description.title?.toString() == title) return byId
    return items.indexOfFirst { it.description.title?.toString() == title }
  }

  private fun queue(
    items: List<MediaSession.QueueItem>,
    metadata: MediaMetadata?,
    state: PlaybackState?
  ): List<Map<String, Any?>> {
    if (metadata == null) return emptyList()
    val active = activeIndex(items, metadata, state)
    // Not every player shares its queue. The song itself is always known.
    if (active < 0) {
      return listOf(
        mapOf(
          "id" to "now",
          "title" to (metadata.getString(MediaMetadata.METADATA_KEY_TITLE) ?: ""),
          "artist" to (metadata.getString(MediaMetadata.METADATA_KEY_ARTIST) ?: ""),
          "artwork" to artwork?.uri,
          "colors" to (artwork?.colors ?: emptyList<String>()),
          "offset" to 0
        )
      )
    }
    val from = (active - QUEUE_BEFORE).coerceAtLeast(0)
    val to = (active + QUEUE_AFTER).coerceAtMost(items.size - 1)
    return (from..to).map { index ->
      val item = items[index]
      val key = keyOf(item)
      val art = if (index == active) artwork ?: queueArt[key] else queueArt[key]
      if (!queueArt.containsKey(key)) loadQueueArt(key, item)
      mapOf(
        "id" to "${item.queueId}",
        "title" to (item.description.title?.toString() ?: ""),
        "artist" to (item.description.subtitle?.toString() ?: ""),
        "artwork" to art?.uri,
        "colors" to (art?.colors ?: emptyList<String>()),
        "offset" to index - active
      )
    }
  }

  private fun keyOf(item: MediaSession.QueueItem) =
    item.description.iconUri?.toString() ?: "${item.queueId}:${item.description.title}"

  private fun loadQueueArt(key: String, item: MediaSession.QueueItem) {
    val context = app ?: return
    if (queueArt.size > 200) queueArt.clear()
    queueArt[key] = null
    val icon = item.description.iconBitmap
    val uri = item.description.iconUri
    if (icon == null && uri == null) return
    background {
      val bitmap = icon ?: uri?.let { Artwork.read(context, it) }
      val saved = bitmap?.let { Artwork.save(artDir(context), it, thumbnail = true) }
      if (saved != null) {
        main.post {
          queueArt[key] = saved
          notifyChanged()
        }
      }
    }
  }

  /** A session reports its position only when it changes, so add the time elapsed since then. */
  private fun positionOf(state: PlaybackState?): Long {
    if (state == null) return 0L
    if (state.state != PlaybackState.STATE_PLAYING) return state.position.coerceAtLeast(0L)
    val elapsed = SystemClock.elapsedRealtime() - state.lastPositionUpdateTime
    return (state.position + (elapsed * state.playbackSpeed).toLong()).coerceAtLeast(0L)
  }

  /** A skip fires several callbacks at once; the UI needs only the result. */
  private fun notifyChanged() {
    main.removeCallbacks(notify)
    main.postDelayed(notify, 16)
  }

  private fun loadArtwork(metadata: MediaMetadata?) {
    val context = app ?: return
    val request = ++artRequest
    val bitmap: Bitmap = metadata?.getBitmap(MediaMetadata.METADATA_KEY_ALBUM_ART)
      ?: metadata?.getBitmap(MediaMetadata.METADATA_KEY_ART)
      ?: return
    background {
      val dir = artDir(context)
      val saved = Artwork.save(dir, bitmap, thumbnail = false)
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
