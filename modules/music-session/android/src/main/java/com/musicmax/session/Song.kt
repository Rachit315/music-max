package com.musicmax.session

import android.content.Context
import android.graphics.Bitmap
import android.net.Uri

/** What a music app last reported, in one shape however it arrived. */
data class Song(
  val title: String,
  val artist: String,
  val album: String,
  /** Milliseconds, 0 when unknown. */
  val duration: Long,
  val playing: Boolean,
  /** Milliseconds, correct at `readAt`. */
  val position: Long,
  /** On the clock of SystemClock.elapsedRealtime(). */
  val readAt: Long,
  val cover: Cover? = null,
  val canSeek: Boolean = false,
  val canNext: Boolean = true,
  val canPrevious: Boolean = true,
  /** Empty when the music app does not share its queue. */
  val queue: List<Entry> = emptyList()
) {
  data class Entry(val id: String, val title: String, val artist: String, val cover: Uri?, val offset: Int)
}

/** Artwork that still has to be fetched. Two covers are the same when their keys are. */
class Cover(val key: String, val load: (Context) -> Bitmap?) {
  override fun equals(other: Any?) = other is Cover && other.key == key
  override fun hashCode() = key.hashCode()
}
