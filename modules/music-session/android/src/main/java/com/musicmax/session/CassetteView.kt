package com.musicmax.session

import android.content.Context
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.Paint
import android.graphics.Path
import android.graphics.RectF
import android.graphics.Typeface
import android.os.SystemClock
import android.text.TextPaint
import android.text.TextUtils
import expo.modules.kotlin.AppContext
import expo.modules.kotlin.views.ExpoView
import kotlin.math.exp
import kotlin.math.max
import kotlin.math.min
import kotlin.math.sqrt

/** A cassette drawn on a 440 x 280 grid. The reels turn and the tape moves across with the song. */
class CassetteView(context: Context, appContext: AppContext) : ExpoView(context, appContext) {
  var title = ""
    set(value) { field = value; invalidate() }
  var tint = Color.rgb(47, 64, 128)
    set(value) { field = value; invalidate() }
  /** 0 to 1. */
  var progress = 0f
    set(value) { field = value.coerceIn(0f, 1f); if (speed == 0f) invalidate() }
  var spinning = false
    set(value) { field = value; lastFrame = 0L; postInvalidateOnAnimation() }

  private val paint = Paint(Paint.ANTI_ALIAS_FLAG)
  private val text = TextPaint(Paint.ANTI_ALIAS_FLAG).apply {
    typeface = Typeface.createFromAsset(context.assets, "fonts/Audiowide.ttf")
  }
  private val body = Path()
  private val foot = Path()
  private val clip = Path()
  private val rect = RectF()
  private var angle = 0f
  private var speed = 0f
  private var lastFrame = 0L

  init {
    setWillNotDraw(false)
    body.addRoundRect(2f, 0f, 438f, 200f, 14f, 14f, Path.Direction.CW)
    body.addRoundRect(0f, 188f, 440f, 276f, 14f, 14f, Path.Direction.CW)
    foot.moveTo(98f, 212f)
    foot.lineTo(342f, 212f)
    foot.quadTo(346f, 212f, 347f, 216f)
    foot.lineTo(360f, 278f)
    foot.lineTo(80f, 278f)
    foot.lineTo(93f, 216f)
    foot.quadTo(94f, 212f, 98f, 212f)
    foot.close()
  }

  override fun onDraw(canvas: Canvas) {
    super.onDraw(canvas)
    if (width == 0) return
    val now = SystemClock.uptimeMillis()
    val dt = if (lastFrame == 0L) 0f else min((now - lastFrame) / 1000f, 0.05f)
    lastFrame = now
    speed += ((if (spinning) 1f else 0f) - speed) * (1 - exp(-dt * 5f))
    angle += dt * speed * 95f

    val dark = mix(tint, Color.BLACK, 0.34f)
    val deep = mix(tint, Color.BLACK, 0.48f)
    canvas.save()
    canvas.scale(width / 440f, width / 440f)

    fill(tint)
    canvas.drawPath(body, paint)
    // A thin lit edge keeps the shell visible on a background of its own colour.
    stroke(mix(tint, Color.WHITE, 0.10f), 1.5f)
    canvas.drawLine(14f, 1f, 426f, 1f, paint)
    for ((x, y) in SCREWS) screw(canvas, x, y, dark)

    fill(dark)
    rounded(canvas, 29f, 24f, 412f, 189f, 13f)
    fill(PAPER)
    rounded(canvas, 29f, 21f, 412f, 183f, 12f)

    fill(Color.rgb(24, 24, 28))
    rounded(canvas, 45f, 31f, 71f, 57f, 5f)
    text.color = PAPER
    text.textSize = 19f
    text.textAlign = Paint.Align.CENTER
    canvas.drawText("A", 58f, 51f, text)
    text.color = Color.rgb(24, 24, 28)
    text.textSize = 17f
    text.textAlign = Paint.Align.LEFT
    val shown = TextUtils.ellipsize(title, text, 300f, TextUtils.TruncateAt.END)
    canvas.drawText(shown.toString(), 83f, 50f, text)

    window(canvas, deep)

    fill(mix(tint, Color.BLACK, 0.06f))
    canvas.drawPath(foot, paint)
    stroke(dark, 3f)
    canvas.drawPath(foot, paint)
    screw(canvas, 220f, 239f, dark)
    fill(Color.WHITE)
    canvas.drawCircle(124f, 260f, 10f, paint)
    canvas.drawCircle(163f, 254f, 8f, paint)
    canvas.drawCircle(277f, 254f, 8f, paint)
    canvas.drawCircle(316f, 260f, 10f, paint)
    canvas.restore()

    if (spinning || speed > 0.01f) {
      postInvalidateOnAnimation()
    } else {
      speed = 0f
      lastFrame = 0L
    }
  }

  private fun window(canvas: Canvas, deep: Int) {
    fill(tint)
    rounded(canvas, 90f, 71f, 350f, 146f, 13f)
    fill(PAPER)
    canvas.drawRect(170f, 84f, 270f, 133f, paint)
    // Tape packs: the area moves from the left reel to the right one, as on a real cassette.
    canvas.save()
    clip.rewind()
    clip.addRect(170f, 84f, 270f, 133f, Path.Direction.CW)
    canvas.clipPath(clip)
    fill(deep)
    val full = 88f
    val hub = 30f
    val left = sqrt(hub * hub + (full * full - hub * hub) * (1 - progress))
    val right = sqrt(hub * hub + (full * full - hub * hub) * progress)
    canvas.drawCircle(129f, 108f, left, paint)
    canvas.drawCircle(311f, 108f, right, paint)
    canvas.restore()
    // The fuller reel turns more slowly.
    reel(canvas, 129f, angle * 60f / max(left, 30f), tint)
    reel(canvas, 311f, angle * 60f / max(right, 30f), tint)
  }

  private fun reel(canvas: Canvas, x: Float, degrees: Float, color: Int) {
    fill(Color.WHITE)
    canvas.drawCircle(x, 108f, 28f, paint)
    canvas.save()
    canvas.rotate(degrees, x, 108f)
    fill(color)
    repeat(8) {
      canvas.drawRect(x - 2.4f, 79f, x + 2.4f, 91f, paint)
      canvas.rotate(45f, x, 108f)
    }
    canvas.restore()
  }

  private fun screw(canvas: Canvas, x: Float, y: Float, color: Int) {
    stroke(color, 3f)
    canvas.drawCircle(x, y, 7.5f, paint)
    canvas.drawLine(x - 3.5f, y - 3.5f, x + 3.5f, y + 3.5f, paint)
  }

  private fun rounded(canvas: Canvas, l: Float, t: Float, r: Float, b: Float, radius: Float) {
    rect.set(l, t, r, b)
    canvas.drawRoundRect(rect, radius, radius, paint)
  }

  private fun fill(color: Int) {
    paint.style = Paint.Style.FILL
    paint.color = color
  }

  private fun stroke(color: Int, width: Float) {
    paint.style = Paint.Style.STROKE
    paint.strokeWidth = width
    paint.color = color
  }

  companion object {
    private val PAPER = Color.rgb(238, 239, 245)
    private val SCREWS = listOf(20f to 14f, 420f to 14f, 20f to 262f, 420f to 262f)

    private fun mix(a: Int, b: Int, t: Float) = Color.rgb(
      (Color.red(a) + (Color.red(b) - Color.red(a)) * t).toInt(),
      (Color.green(a) + (Color.green(b) - Color.green(a)) * t).toInt(),
      (Color.blue(a) + (Color.blue(b) - Color.blue(a)) * t).toInt()
    )
  }
}
