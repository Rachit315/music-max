package com.musicmax.session

import android.content.Context
import android.content.pm.PackageManager

/** The music apps Music Max works with. */
enum class Player(val id: String, val title: String, val packages: List<String>) {
  SPOTIFY("spotify", "Spotify", listOf("com.spotify.music", "com.spotify.lite")),
  APPLE("apple", "Apple Music", listOf("com.apple.android.music"));

  fun installedPackage(context: Context): String? = packages.firstOrNull { name ->
    try {
      context.packageManager.getPackageInfo(name, 0)
      true
    } catch (_: PackageManager.NameNotFoundException) {
      false
    }
  }
}
