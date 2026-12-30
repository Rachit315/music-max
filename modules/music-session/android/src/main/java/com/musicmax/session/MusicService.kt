package com.musicmax.session

import android.app.KeyguardManager
import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.content.pm.ServiceInfo
import android.media.AudioAttributes
import android.media.AudioManager
import android.media.AudioPlaybackConfiguration
import android.os.Build
import android.os.Handler
import android.os.IBinder
import android.os.Looper
import android.provider.Settings
import android.util.Log
import androidx.annotation.RequiresApi
import androidx.core.app.NotificationCompat
import androidx.core.app.ServiceCompat
import androidx.core.content.ContextCompat

/**
 * Stays running while the lock screen player is switched on. It hears about songs from the music
 * apps themselves, so it needs no access to notifications.
 */
class MusicService : Service() {
  private val main = Handler(Looper.getMainLooper())
  private val audio by lazy { getSystemService(AudioManager::class.java) }
  private val keyguard by lazy { getSystemService(KeyguardManager::class.java) }
  private var sounds: Any? = null

  private val screenOffReceiver = object : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) {
      if (MusicSession.isPlaying && audio.isMusicActive) showLockScreen()
    }
  }

  override fun onBind(intent: Intent?): IBinder? = null

  override fun onCreate() {
    super.onCreate()
    instance = this
    stayRunning()
    MusicSession.start(this)
    MusicSession.onPlaybackStart = {
      if (keyguard.isKeyguardLocked && !LockActivity.isShowing) showLockScreen()
    }
    ContextCompat.registerReceiver(
      this,
      screenOffReceiver,
      IntentFilter(Intent.ACTION_SCREEN_OFF),
      ContextCompat.RECEIVER_NOT_EXPORTED
    )
    if (Build.VERSION.SDK_INT >= 26) watchSounds()
    followPlayers()
  }

  override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
    stayRunning()
    followPlayers()
    return START_STICKY
  }

  override fun onDestroy() {
    instance = null
    unregisterReceiver(screenOffReceiver)
    if (Build.VERSION.SDK_INT >= 26) {
      (sounds as? AudioManager.AudioPlaybackCallback)?.let(audio::unregisterAudioPlaybackCallback)
    }
    MusicSession.onPlaybackStart = null
    SpotifyBroadcasts.stop(this)
    AppleRemote.stop()
    super.onDestroy()
  }

  /** Android asks for a notification from anything that keeps running. This one is silent. */
  private fun stayRunning() {
    if (Build.VERSION.SDK_INT >= 26) {
      val channel = NotificationChannel(CHANNEL, "Lock screen player", NotificationManager.IMPORTANCE_MIN)
      channel.setShowBadge(false)
      getSystemService(NotificationManager::class.java).createNotificationChannel(channel)
    }
    val open = packageManager.getLaunchIntentForPackage(packageName)?.let {
      PendingIntent.getActivity(this, 0, it, PendingIntent.FLAG_IMMUTABLE)
    }
    val notice = NotificationCompat.Builder(this, CHANNEL)
      .setSmallIcon(R.drawable.ic_music_max)
      .setContentTitle("Ready for your lock screen")
      .setContentIntent(open)
      .setPriority(NotificationCompat.PRIORITY_MIN)
      .setVisibility(NotificationCompat.VISIBILITY_SECRET)
      .setCategory(Notification.CATEGORY_SERVICE)
      .setOngoing(true)
      .build()
    val type = if (Build.VERSION.SDK_INT >= 34) ServiceInfo.FOREGROUND_SERVICE_TYPE_SPECIAL_USE else 0
    ServiceCompat.startForeground(this, 1, notice, type)
  }

  private fun followPlayers() {
    val off = LockSettings.disabledPlayers(this)
    if (Player.SPOTIFY.id in off) SpotifyBroadcasts.stop(this) else SpotifyBroadcasts.start(this)
    if (Player.APPLE.id in off) AppleRemote.stop() else AppleRemote.connect(this)
  }

  /** Apple Music announces nothing, so look for it whenever some app starts playing music. */
  @RequiresApi(26)
  private fun watchSounds() {
    val callback = object : AudioManager.AudioPlaybackCallback() {
      override fun onPlaybackConfigChanged(playing: MutableList<AudioPlaybackConfiguration>) {
        if (MusicSession.isPlaying || Player.APPLE.id in LockSettings.disabledPlayers(this@MusicService)) return
        if (playing.any { it.audioAttributes.usage == AudioAttributes.USAGE_MEDIA }) AppleRemote.connect(this@MusicService)
      }
    }
    sounds = callback
    audio.registerAudioPlaybackCallback(callback, main)
  }

  private fun showLockScreen() {
    // The switch can be turned off at any time, so it is checked at the moment of use.
    // Opening it again when it already exists only brings it to the front.
    if (LockSettings.isEnabled(this) && Settings.canDrawOverlays(this)) LockActivity.open(this)
  }

  companion object {
    private const val CHANNEL = "player"
    private var instance: MusicService? = null

    /** Starts, updates or stops the service to match the settings. Main thread only. */
    fun sync(context: Context) {
      val app = context.applicationContext
      if (!LockSettings.isEnabled(app) || !Settings.canDrawOverlays(app)) {
        instance?.stopSelf()
        return
      }
      try {
        ContextCompat.startForegroundService(app, Intent(app, MusicService::class.java))
      } catch (e: IllegalStateException) {
        // Android refuses this from the background at times. Opening the app starts it.
        Log.w("MusicMax", "Could not start in the background", e)
      }
    }
  }
}

/** Carries on after the phone restarts or the app updates. */
class StartReceiver : BroadcastReceiver() {
  override fun onReceive(context: Context, intent: Intent) {
    if (intent.action == Intent.ACTION_BOOT_COMPLETED || intent.action == Intent.ACTION_MY_PACKAGE_REPLACED) {
      MusicService.sync(context)
    }
  }
}
