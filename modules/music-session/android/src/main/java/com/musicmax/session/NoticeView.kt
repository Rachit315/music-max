package com.musicmax.session

import android.content.Context
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.Paint
import android.graphics.PorterDuff
import android.graphics.PorterDuffColorFilter
import android.graphics.Typeface
import expo.modules.kotlin.AppContext
import expo.modules.kotlin.views.ExpoView

/** A quiet row of notification icons, then a count of the apps that did not fit. */
class NoticeView(context: Context, appContext: AppContext) : ExpoView(context, appContext) {
  var tint = Color.WHITE
    set(value) { field = value; invalidate() }
  var align = "left"
    set(value) { field = value; invalidate() }
  var max = 5
    set(value) { field = value; invalidate() }

  private val watcher = { invalidate() }
  private val text = Paint(Paint.ANTI_ALIAS_FLAG).apply {
    typeface = Typeface.create("sans-serif-medium", Typeface.NORMAL)
  }

  init {
    setWillNotDraw(false)
  }

  override fun onAttachedToWindow() {
    super.onAttachedToWindow()
    Notices.watchers += watcher
    invalidate()
  }

  override fun onDetachedFromWindow() {
    Notices.watchers -= watcher
    super.onDetachedFromWindow()
  }

  override fun onDraw(canvas: Canvas) {
    super.onDraw(canvas)
    val all = Notices.current
    if (all.isEmpty() || height == 0) return
    val size = height.toFloat()
    val gap = size * 0.55f
    val shown = all.take(max)
    val more = if (all.size > shown.size) "+${all.size - shown.size}" else ""
    text.textSize = size * 0.8f
    text.color = tint
    val tail = if (more.isEmpty()) 0f else gap + text.measureText(more)
    val total = shown.size * size + (shown.size - 1) * gap + tail
    var x = when (align) {
      "center" -> (width - total) / 2
      "right" -> width - total
      else -> 0f
    }
    val filter = PorterDuffColorFilter(tint, PorterDuff.Mode.SRC_IN)
    for (icon in shown) {
      icon.colorFilter = filter
      icon.setBounds(x.toInt(), 0, (x + size).toInt(), size.toInt())
      icon.draw(canvas)
      x += size + gap
    }
    if (more.isNotEmpty()) canvas.drawText(more, x, size * 0.79f, text)
  }
}
