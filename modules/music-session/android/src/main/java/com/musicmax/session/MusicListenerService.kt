package com.musicmax.session

import android.app.KeyguardManager
import android.content.BroadcastReceiver
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.media.session.MediaSessionManager
import android.os.Handler
import android.os.Looper
import android.service.notification.NotificationListenerService
import android.service.notification.StatusBarNotification
import android.provider.Settings
import android.util.Log
import androidx.core.content.ContextCompat

/**
 * Notification access is what allows an app to read other apps' media sessions, and to show which
 * apps have notifications waiting. Android keeps this service running in the background.
 */
class MusicListenerService : NotificationListenerService() {
  private var connected = false
  private val main = Handler(Looper.getMainLooper())
  private val refreshNotices = Runnable { if (connected) Notices.refresh(this) }

  private val sessionManager by lazy { getSystemService(MediaSessionManager::class.java) }
  private val keyguard by lazy { getSystemService(KeyguardManager::class.java) }

  private val sessionsListener = MediaSessionManager.OnActiveSessionsChangedListener { sessions ->
    MusicSession.attach(this, sessions)
  }

  private val screenOffReceiver = object : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) {
      LockActivity.peeking = false
      if (MusicSession.isPlaying) showLockScreen()
    }
  }

  override fun onListenerConnected() {
    if (connected) return
    connected = true
    instance = this
    MusicSession.onPlaybackChange = {
      if (MusicSession.isPlaying && keyguard.isKeyguardLocked && !LockActivity.peeking && !LockActivity.isShowing) {
        showLockScreen()
      }
    }
    ContextCompat.registerReceiver(
      this,
      screenOffReceiver,
      IntentFilter(Intent.ACTION_SCREEN_OFF),
      ContextCompat.RECEIVER_NOT_EXPORTED
    )
    val component = ComponentName(this, MusicListenerService::class.java)
    try {
      sessionManager.addOnActiveSessionsChangedListener(sessionsListener, component)
      MusicSession.attach(this, sessionManager.getActiveSessions(component))
    } catch (e: SecurityException) {
      Log.w("MusicMax", "Notification access was removed", e)
    }
    noticesChanged()
  }

  override fun onNotificationPosted(notice: StatusBarNotification?) = noticesChanged()

  override fun onNotificationRemoved(notice: StatusBarNotification?) = noticesChanged()

  override fun onNotificationRankingUpdate(ranking: RankingMap?) = noticesChanged()

  /** Notifications often change in bursts, such as a download updating its progress. */
  private fun noticesChanged() {
    main.removeCallbacks(refreshNotices)
    main.postDelayed(refreshNotices, 200)
  }

  override fun onListenerDisconnected() = disconnect()

  override fun onDestroy() {
    disconnect()
    super.onDestroy()
  }

  private fun disconnect() {
    if (!connected) return
    connected = false
    instance = null
    unregisterReceiver(screenOffReceiver)
    sessionManager.removeOnActiveSessionsChangedListener(sessionsListener)
    MusicSession.onPlaybackChange = null
    MusicSession.detach()
    Notices.clear()
  }

  private fun refreshSessions() {
    try {
      val component = ComponentName(this, MusicListenerService::class.java)
      MusicSession.attach(this, sessionManager.getActiveSessions(component))
    } catch (e: SecurityException) {
      Log.w("MusicMax", "Notification access was removed", e)
    }
  }

  companion object {
    private var instance: MusicListenerService? = null

    /** Looks at the music apps again, after one was switched on or off. */
    fun refresh() {
      instance?.refreshSessions()
    }
  }

  private fun showLockScreen() {
    // Either switch can be turned off at any time, so both are checked at the moment of use.
    // Opening it again when it already exists only brings it to the front.
    if (LockSettings.isEnabled(this) && Settings.canDrawOverlays(this)) LockActivity.open(this)
  }
}
