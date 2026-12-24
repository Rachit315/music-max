package com.musicmax.session

import android.content.Context
import android.content.pm.PackageManager

/** The music apps Music Max works with. */
enum class Player(val id: String, val title: String, val packages: List<String>) {
  SPOTIFY("spotify", "Spotify", listOf("com.spotify.music", "com.spotify.lite")),
  APPLE("apple", "Apple Music", listOf("com.apple.android.music"));

  /**
   * Apple Music ignores the platform's transport controls from other apps. It obeys media keys,
   * and seeks only over a Media3 connection. Spotify follows the platform's rules.
   */
  val usesMediaKeys: Boolean get() = this == APPLE

  fun installedPackage(context: Context): String? = packages.firstOrNull { name ->
    try {
      context.packageManager.getPackageInfo(name, 0)
      true
    } catch (_: PackageManager.NameNotFoundException) {
      false
    }
  }

  companion object {
    fun of(packageName: String): Player? = entries.firstOrNull { packageName in it.packages }
  }
}
