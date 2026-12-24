package com.musicmax.session

import android.app.KeyguardManager
import android.content.Context
import android.content.Intent
import android.os.Build
import android.os.Bundle
import android.util.Log
import android.view.WindowManager
import androidx.core.view.WindowCompat
import androidx.core.view.WindowInsetsCompat
import androidx.core.view.WindowInsetsControllerCompat
import com.facebook.react.ReactActivity
import com.facebook.react.ReactActivityDelegate
import com.facebook.react.defaults.DefaultNewArchitectureEntryPoint.fabricEnabled
import com.facebook.react.defaults.DefaultReactActivityDelegate
import java.lang.ref.WeakReference

/** Full-screen player drawn over the system lock screen. It never bypasses the phone's security. */
class LockActivity : ReactActivity() {
  override fun getMainComponentName(): String = "LockScreen"

  override fun createReactActivityDelegate(): ReactActivityDelegate =
    DefaultReactActivityDelegate(this, mainComponentName, fabricEnabled)

  override fun onCreate(savedInstanceState: Bundle?) {
    super.onCreate(null)
    current = WeakReference(this)
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O_MR1) {
      setShowWhenLocked(true)
    } else {
      @Suppress("DEPRECATION")
      window.addFlags(WindowManager.LayoutParams.FLAG_SHOW_WHEN_LOCKED)
    }
    WindowCompat.setDecorFitsSystemWindows(window, false)
  }

  override fun onWindowFocusChanged(hasFocus: Boolean) {
    super.onWindowFocusChanged(hasFocus)
    if (!hasFocus) return
    WindowCompat.getInsetsController(window, window.decorView).apply {
      systemBarsBehavior = WindowInsetsControllerCompat.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE
      hide(WindowInsetsCompat.Type.systemBars())
    }
  }

  override fun invokeDefaultOnBackPressed() = finish()

  override fun onStart() {
    super.onStart()
    isShowing = true
    MusicSession.connectRemote()
  }

  override fun onStop() {
    isShowing = false
    AppleRemote.release()
    super.onStop()
  }

  override fun onDestroy() {
    if (current?.get() === this) current = null
    super.onDestroy()
  }

  /** Hands over to the phone's own PIN or fingerprint prompt, and closes once it is unlocked. */
  private fun unlock() {
    val keyguard = getSystemService(KeyguardManager::class.java)
    if (!keyguard.isKeyguardLocked || Build.VERSION.SDK_INT < Build.VERSION_CODES.O) {
      finish()
      return
    }
    keyguard.requestDismissKeyguard(this, object : KeyguardManager.KeyguardDismissCallback() {
      override fun onDismissSucceeded() = finish()
      override fun onDismissError() = finish()
    })
  }

  companion object {
    private var current: WeakReference<LockActivity>? = null

    /** The user is looking at the phone's own lock screen, so stay away until the screen turns off. */
    var peeking = false

    /** On screen now, rather than left behind another app. */
    var isShowing = false
      private set

    fun open(context: Context) {
      val intent = Intent(context, LockActivity::class.java)
        .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_NO_ANIMATION)
      try {
        context.startActivity(intent)
      } catch (e: Exception) {
        Log.w("MusicMax", "Could not open the lock screen player", e)
      }
    }

    /** Steps aside to show the phone's own lock screen, where the notifications are. */
    fun peek() {
      current?.get()?.let { activity ->
        activity.runOnUiThread {
          peeking = true
          activity.finish()
        }
      }
    }

    fun unlockCurrent() {
      current?.get()?.let { activity -> activity.runOnUiThread { activity.unlock() } }
    }
  }
}
