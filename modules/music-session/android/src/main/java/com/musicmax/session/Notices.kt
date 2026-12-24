package com.musicmax.session

import android.app.Notification
import android.app.NotificationManager
import android.graphics.drawable.Drawable
import android.os.Build
import android.os.Handler
import android.os.Looper
import android.provider.Settings
import android.service.notification.NotificationListenerService
import android.service.notification.StatusBarNotification

/**
 * The small icons of apps with waiting notifications, one per app. Only icons are kept: titles and
 * text are never looked at. Anything the user hides from the lock screen is left out here too.
 */
object Notices {
  private val main = Handler(Looper.getMainLooper())
  private val icons = HashMap<String, Drawable?>()

  /** Main thread only. */
  var current: List<Drawable> = emptyList()
    private set

  val watchers = LinkedHashSet<() -> Unit>()

  fun refresh(service: NotificationListenerService) {
    // The list can be large, so it is fetched and filtered away from the main thread.
    Artwork.executor.execute {
      val shown = try {
        pick(service)
      } catch (_: RuntimeException) {
        // Access was switched off, or the service disconnected, while this was waiting.
        emptyList()
      }
      val drawables = synchronized(icons) {
        val keys = shown.map(::keyOf)
        icons.keys.retainAll(keys.toSet())
        shown.mapNotNull { notice ->
          icons.getOrPut(keyOf(notice)) {
            try {
              notice.notification.smallIcon?.loadDrawable(service)?.mutate()
            } catch (_: Exception) {
              null
            }
          }
        }
      }
      main.post { set(drawables) }
    }
  }

  fun clear() = main.post { set(emptyList()) }

  private fun set(next: List<Drawable>) {
    if (next == current) return
    current = next
    watchers.toList().forEach { it() }
  }

  private fun keyOf(notice: StatusBarNotification) = "${notice.packageName}/${notice.notification.smallIcon}"

  private fun pick(service: NotificationListenerService): List<StatusBarNotification> {
    val allowed = Settings.Secure.getInt(service.contentResolver, "lock_screen_show_notifications", 1)
    if (allowed == 0) return emptyList()
    val ranks = service.currentRanking
    val rank = NotificationListenerService.Ranking()
    return service.activeNotifications.orEmpty().filter { notice ->
      val content = notice.notification
      val ranked = ranks.getRanking(notice.key, rank)
      when {
        notice.isOngoing || notice.packageName == service.packageName -> false
        content.flags and Notification.FLAG_GROUP_SUMMARY != 0 -> false
        content.category == Notification.CATEGORY_TRANSPORT -> false
        content.visibility == Notification.VISIBILITY_SECRET -> false
        !ranked -> true
        rank.importance <= NotificationManager.IMPORTANCE_MIN -> false
        Build.VERSION.SDK_INT >= 28 && rank.isSuspended -> false
        Build.VERSION.SDK_INT >= 26 &&
          rank.channel?.lockscreenVisibility == Notification.VISIBILITY_SECRET -> false
        else -> true
      }
    }.distinctBy { it.packageName }
  }
}
