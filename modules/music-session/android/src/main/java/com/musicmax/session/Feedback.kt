package com.musicmax.session

import android.content.Context
import android.media.AudioAttributes
import android.media.SoundPool

/** Short sounds, mixed over the music without interrupting it. */
object Feedback {
  private var pool: SoundPool? = null
  private val sounds = HashMap<String, Int>()

  fun prepare(context: Context) {
    if (pool != null) return
    val app = context.applicationContext
    pool = SoundPool.Builder()
      .setMaxStreams(3)
      .setAudioAttributes(
        AudioAttributes.Builder()
          .setUsage(AudioAttributes.USAGE_MEDIA)
          .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
          .build()
      )
      .build()
      .also {
        sounds["change"] = it.load(app, R.raw.tape_change, 1)
        sounds["key"] = it.load(app, R.raw.tape_key, 1)
      }
  }

  fun play(name: String, volume: Float) {
    val id = sounds[name] ?: return
    pool?.play(id, volume, volume, 1, 0, 1f)
  }
}
