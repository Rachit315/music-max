package com.musicmax.session

import android.content.Context
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.CornerPathEffect
import android.graphics.Paint
import android.graphics.Path
import expo.modules.kotlin.AppContext
import expo.modules.kotlin.views.ExpoView
import kotlin.math.min

/** The app's icons, drawn on a 24 x 24 grid. */
class GlyphView(context: Context, appContext: AppContext) : ExpoView(context, appContext) {
  var name = "play"
    set(value) { field = value; invalidate() }
  var tint = Color.WHITE
    set(value) { field = value; invalidate() }

  private val solid = Paint(Paint.ANTI_ALIAS_FLAG).apply {
    style = Paint.Style.FILL_AND_STROKE
    strokeWidth = 1.2f
    strokeJoin = Paint.Join.ROUND
    pathEffect = CornerPathEffect(1.2f)
  }
  private val line = Paint(Paint.ANTI_ALIAS_FLAG).apply {
    style = Paint.Style.STROKE
    strokeWidth = 1.7f
    strokeCap = Paint.Cap.ROUND
    strokeJoin = Paint.Join.ROUND
  }
  private val path = Path()

  init {
    setWillNotDraw(false)
  }

  override fun onDraw(canvas: Canvas) {
    super.onDraw(canvas)
    val scale = min(width, height) / 24f
    solid.color = tint
    line.color = tint
    canvas.save()
    canvas.scale(scale, scale)
    path.rewind()
    when (name) {
      "play" -> triangle(6.5f, 19.5f)
      "next" -> { triangle(2f, 11.6f); triangle(12f, 21.6f) }
      "previous" -> { triangle(22f, 12.4f); triangle(12f, 2.4f) }
      "pause" -> {
        path.addRect(6f, 4.5f, 9.6f, 19.5f, Path.Direction.CW)
        path.addRect(14.4f, 4.5f, 18f, 19.5f, Path.Direction.CW)
      }
      "stop" -> path.addRect(6f, 6f, 18f, 18f, Path.Direction.CW)
      "modes" -> {
        canvas.drawRoundRect(3f, 6f, 13.5f, 20.5f, 2.6f, 2.6f, line)
        path.moveTo(9f, 3.4f)
        path.lineTo(18f, 3.4f)
        path.quadTo(20.8f, 3.4f, 20.8f, 6.2f)
        path.lineTo(20.8f, 17.6f)
        canvas.drawPath(path, line)
        path.rewind()
      }
      "settings" -> {
        for ((y, x) in listOf(6f to 15.5f, 12f to 8.5f, 18f to 14f)) {
          canvas.drawLine(3f, y, x - 2.6f, y, line)
          canvas.drawLine(x + 2.6f, y, 21f, y, line)
          canvas.drawCircle(x, y, 2.4f, line)
        }
      }
      "back" -> {
        path.moveTo(14.5f, 5f)
        path.lineTo(8f, 12f)
        path.lineTo(14.5f, 19f)
        canvas.drawPath(path, line)
        path.rewind()
      }
      "check" -> {
        path.moveTo(5f, 12.5f)
        path.lineTo(10f, 17.5f)
        path.lineTo(19.5f, 7f)
        canvas.drawPath(path, line)
        path.rewind()
      }
      "tape" -> {
        canvas.drawRoundRect(2.5f, 5.5f, 21.5f, 18.5f, 2f, 2f, line)
        canvas.drawCircle(8f, 12f, 2.2f, line)
        canvas.drawCircle(16f, 12f, 2.2f, line)
      }
    }
    if (!path.isEmpty) canvas.drawPath(path, solid)
    canvas.restore()
  }

  private fun triangle(from: Float, to: Float) {
    path.moveTo(from, 5f)
    path.lineTo(to, 12f)
    path.lineTo(from, 19f)
    path.close()
  }
}
