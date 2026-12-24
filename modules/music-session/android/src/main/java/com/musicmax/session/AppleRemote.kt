package com.musicmax.session

import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.os.Handler
import android.os.Looper
import android.util.Log
import androidx.core.content.ContextCompat
import androidx.media3.session.MediaController
import androidx.media3.session.SessionToken
import com.google.common.util.concurrent.ListenableFuture

/**
 * A Media3 connection to Apple Music. Unlike the platform's own controller, its seek commands are
 * obeyed. It holds Apple Music's service open, so it exists only while the player is on screen.
 * Main thread only.
 */
object AppleRemote {
  private const val PATIENCE_MS = 3000L
  private const val SERVICE = "androidx.media3.session.MediaSessionService"

  private val main = Handler(Looper.getMainLooper())
  private var controller: MediaController? = null
  private var pending: ListenableFuture<MediaController>? = null
  private var attempt = 0
  private val waiting = ArrayList<(MediaController?) -> Unit>()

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

  fun release() {
    attempt++
    pending?.let { MediaController.releaseFuture(it) }
    pending = null
    controller = null
    val left = waiting.toList()
    waiting.clear()
    left.forEach { it(null) }
  }

  private fun finish(ready: MediaController?) {
    controller = ready
    if (ready == null) pending = null
    val actions = waiting.toList()
    waiting.clear()
    actions.forEach { it(ready) }
  }
}
