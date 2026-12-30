package com.musicmax.session

import android.content.ActivityNotFoundException
import android.content.Context
import android.content.Intent
import android.content.pm.PackageInstaller
import android.graphics.Color
import android.net.Uri
import android.os.Build
import android.os.Handler
import android.os.Looper
import android.provider.Settings
import android.util.Log
import android.view.HapticFeedbackConstants
import expo.modules.kotlin.exception.Exceptions
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

class MusicSessionModule : Module() {
  private val main = Handler(Looper.getMainLooper())

  private val context: Context
    get() = appContext.reactContext ?: throw Exceptions.ReactContextLost()

  override fun definition() = ModuleDefinition {
    Name("MusicSession")

    Events("onChange")

    OnStartObserving("onChange") {
      MusicSession.onChange = { sendEvent("onChange", it) }
    }

    OnStopObserving("onChange") {
      MusicSession.onChange = null
    }

    Function("getState") { MusicSession.latest }

    Function("togglePlay") { onMain { MusicSession.togglePlay() } }
    Function("next") { onMain { MusicSession.next() } }
    Function("previous") { onMain { MusicSession.previous() } }

    Function("skipBy") { steps: Int, title: String -> onMain { MusicSession.skipBy(steps, title) } }
    Function("seekTo") { positionMs: Double -> onMain { MusicSession.seekTo(positionMs.toLong()) } }

    Function("getLook") { LockSettings.look(context) }
    Function("setLook") { json: String -> LockSettings.setLook(context, json) }

    Function("prepareSounds") { Feedback.prepare(context) }
    Function("playSound") { name: String, volume: Float -> Feedback.play(name, volume) }
    Function("tick") { strong: Boolean ->
      onMain {
        val kind = if (strong) HapticFeedbackConstants.CONTEXT_CLICK else HapticFeedbackConstants.CLOCK_TICK
        appContext.currentActivity?.window?.decorView?.performHapticFeedback(kind)
      }
    }

    Function("getSetup") {
      // Read each time the app comes forward, which is when a switch may have changed.
      onMain { MusicService.sync(context) }
      mapOf(
        "spotifySharing" to SpotifyBroadcasts.isSharing(context),
        "overlayAccess" to Settings.canDrawOverlays(context),
        "overlayLocked" to (!Settings.canDrawOverlays(context) && cameFromFile()),
        "enabled" to LockSettings.isEnabled(context)
      )
    }

    Function("getPlayers") {
      val off = LockSettings.disabledPlayers(context)
      Player.entries.map {
        mapOf(
          "id" to it.id,
          "title" to it.title,
          "installed" to (it.installedPackage(context) != null),
          "enabled" to (it.id !in off)
        )
      }
    }

    Function("setPlayerEnabled") { id: String, enabled: Boolean ->
      LockSettings.setPlayerEnabled(context, id, enabled)
      onMain { MusicService.sync(context) }
    }

    Function("openPlayer") { id: String ->
      Player.entries.firstOrNull { it.id == id }
        ?.installedPackage(context)
        ?.let { context.packageManager.getLaunchIntentForPackage(it) }
        ?.let { context.startActivity(it.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)) }
    }

    AsyncFunction("getDemo") {
      Artwork.demo(context).map { mapOf("artwork" to it.uri, "colors" to it.colors) }
    }

    Function("getVersion") {
      context.packageManager.getPackageInfo(context.packageName, 0).versionName ?: ""
    }

    Function("openAppInfo") {
      openSettings(
        Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:${context.packageName}"))
      )
    }

    Function("setEnabled") { enabled: Boolean ->
      LockSettings.setEnabled(context, enabled)
      onMain { MusicService.sync(context) }
    }

    Function("openOverlayAccess") {
      openSettings(
        Intent(Settings.ACTION_MANAGE_OVERLAY_PERMISSION, Uri.parse("package:${context.packageName}"))
      )
    }

    Function("openLockScreen") { onMain { LockActivity.open(context) } }
    Function("unlock") { LockActivity.unlockCurrent() }

    View(StageView::class) {
      Name("Stage")
      Prop("track") { view: StageView, value: String -> view.setTrack(value) }
      Prop("artwork") { view: StageView, value: String? -> view.setArtwork(value) }
      Prop("albumColors") { view: StageView, value: List<String> -> view.albumColors = value }
      Prop("playing") { view: StageView, value: Boolean -> view.playing = value }
      Prop("clock24") { view: StageView, value: Boolean -> view.clock24 = value }
      Prop("flow") { view: StageView, value: Float -> view.flow = value }
      Prop("refraction") { view: StageView, value: Float -> view.refraction = value }
      Prop("frost") { view: StageView, value: Float -> view.frost = value }
      Prop("clockFont") { view: StageView, value: String -> view.setClockFont(value) }
      Prop("coverRadius") { view: StageView, value: Float -> view.coverRadius = value; view.invalidate() }
      Prop("coverBorder") { view: StageView, value: Float -> view.coverBorder = value; view.invalidate() }
      Prop("palette") { view: StageView, value: String -> view.palette = value }
      Prop("waveSpeed") { view: StageView, value: Float -> view.waveSpeed = value }
      Prop("source") { view: StageView, value: List<Float> -> view.source = value.toFloatArray() }
      Prop("press") { view: StageView, value: List<Float> -> view.setPress(value.toFloatArray()) }
    }

    View(DiscView::class) {
      Name("Disc")
      Prop("finish") { view: DiscView, value: String -> view.finish = value }
      Prop("colors") { view: DiscView, value: List<String> -> view.colors = value }
      Prop("artwork") { view: DiscView, value: String? -> view.setArtwork(value) }
      Prop("spinning") { view: DiscView, value: Boolean -> view.spinning = value }
      Prop("turn") { view: DiscView, value: Float -> view.turn = value }
      Prop("label") { view: DiscView, value: Boolean -> view.label = value }
    }

    View(CassetteView::class) {
      Name("Cassette")
      Prop("title") { view: CassetteView, value: String -> view.title = value }
      Prop("tint") { view: CassetteView, value: String -> view.tint = Color.parseColor(value) }
      Prop("progress") { view: CassetteView, value: Float -> view.progress = value }
      Prop("spinning") { view: CassetteView, value: Boolean -> view.spinning = value }
    }

    View(GlyphView::class) {
      Name("Glyph")
      Prop("name") { view: GlyphView, value: String -> view.name = value }
      Prop("tint") { view: GlyphView, value: String -> view.tint = Color.parseColor(value) }
    }
  }

  private fun onMain(action: () -> Unit) {
    main.post(action)
  }

  /**
   * From Android 15, "Display over other apps" starts out locked for an app installed from a
   * downloaded file. Android does not tell the app whether the user has unlocked it since.
   */
  private fun cameFromFile(): Boolean {
    if (Build.VERSION.SDK_INT < 35) return false
    val source = context.packageManager.getInstallSourceInfo(context.packageName).packageSource
    return source == PackageInstaller.PACKAGE_SOURCE_DOWNLOADED_FILE ||
      source == PackageInstaller.PACKAGE_SOURCE_LOCAL_FILE
  }

  private fun openSettings(intent: Intent) {
    try {
      // Without clearing, a settings page left open earlier would come back in place of this one.
      context.startActivity(intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TASK))
    } catch (e: ActivityNotFoundException) {
      // Some phones leave a settings page out. The app's own page always exists.
      Log.w("MusicMax", "Settings page is missing", e)
      context.startActivity(
        Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:${context.packageName}"))
          .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
      )
    }
  }
}
