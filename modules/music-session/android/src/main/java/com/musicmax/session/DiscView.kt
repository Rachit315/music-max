package com.musicmax.session

import android.content.Context
import android.graphics.Bitmap
import android.graphics.BitmapShader
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.Matrix
import android.graphics.Paint
import android.graphics.RuntimeShader
import android.graphics.Shader
import android.graphics.SweepGradient
import android.graphics.Typeface
import android.os.Build
import android.os.SystemClock
import androidx.annotation.RequiresApi
import expo.modules.kotlin.AppContext
import expo.modules.kotlin.views.ExpoView
import kotlin.math.exp
import kotlin.math.min

/** An optical disc. Only a spinning disc redraws, so a row of still ones costs nothing. */
class DiscView(context: Context, appContext: AppContext) : ExpoView(context, appContext) {
  /** Seconds per turn. */
  var turn = 7f
  var label = false
  var finish = "silver"
    set(value) { field = value; invalidate() }
  var colors = listOf<String>()
    set(value) { field = value; invalidate() }
  var spinning = false
    set(value) {
      field = value
      lastFrame = 0L
      // A still disc is kept as a texture, so scrolling the tray costs almost nothing.
      setLayerType(if (value) LAYER_TYPE_NONE else LAYER_TYPE_HARDWARE, null)
      postInvalidateOnAnimation()
    }

  private val metal = if (Build.VERSION.SDK_INT >= 33) Metal() else null
  private val ink = Paint(Paint.ANTI_ALIAS_FLAG).apply {
    textAlign = Paint.Align.CENTER
    color = Color.argb(205, 24, 24, 28)
  }
  private val plain = Paint(Paint.ANTI_ALIAS_FLAG)

  private var angle = 0.3f
  private var speed = 0f
  private var lastFrame = 0L
  private var artwork: String? = null
  private var art: Bitmap? = null

  init {
    setWillNotDraw(false)
    setLayerType(LAYER_TYPE_HARDWARE, null)
  }

  fun setArtwork(uri: String?) {
    if (uri == artwork) return
    artwork = uri
    if (uri == null) {
      art = null
      invalidate()
      return
    }
    Artwork.executor.execute {
      val bitmap = try {
        Artwork.load(uri)
      } catch (_: Exception) {
        null
      }
      post {
        if (artwork == uri) {
          art = bitmap
          invalidate()
        }
      }
    }
  }

  override fun onDraw(canvas: Canvas) {
    super.onDraw(canvas)
    val radius = min(width, height) / 2f
    if (radius <= 0f) return
    val now = SystemClock.uptimeMillis()
    val dt = if (lastFrame == 0L) 0f else min((now - lastFrame) / 1000f, 0.05f)
    lastFrame = now
    // A real disc spins up and coasts down.
    speed += ((if (spinning) 1f else 0f) - speed) * (1 - exp(-dt * 3.2f))
    angle = (angle + dt * speed * TAU / turn) % TAU

    if (Build.VERSION.SDK_INT >= 33 && metal != null) metal.draw(canvas, radius) else drawPlain(canvas, radius)
    if (label) drawLabel(canvas, radius)
    if (spinning || speed > 0.004f) postInvalidateOnAnimation() else lastFrame = 0L
  }

  private fun drawLabel(canvas: Canvas, r: Float) {
    canvas.save()
    canvas.rotate(Math.toDegrees(angle.toDouble()).toFloat(), r, r)
    canvas.translate(r * 1.62f, r)
    canvas.rotate(-8f)
    ink.typeface = WIDE
    ink.style = Paint.Style.STROKE
    ink.strokeWidth = r * 0.009f
    ink.textSize = r * 0.155f
    ink.letterSpacing = -0.02f
    canvas.drawText("max", 0f, r * 0.045f, ink)
    ink.style = Paint.Style.FILL
    ink.textSize = r * 0.036f
    ink.letterSpacing = 0.16f
    canvas.drawText("MUSIC", 0f, -r * 0.088f, ink)
    canvas.drawText("DIGITAL AUDIO", 0f, r * 0.108f, ink)
    canvas.restore()
  }

  private fun look(): Look {
    val main = colors.firstOrNull()
    return when (finish) {
      "rainbow" -> Look("#5c5f66", "#f1f2f4", 0.62f, 1f, 0f)
      "ocean" -> Look("#06213f", "#2fb4f2", 0.22f, 1.2f, 0f)
      "gold" -> Look("#6b4208", "#ffd873", 0.10f, 1.1f, 0f)
      "crimson" -> Look("#43030a", "#ff4636", 0.08f, 1.3f, 0f)
      "violet" -> Look("#1c0b52", "#a98bff", 0.30f, 1.25f, 0f)
      "album" -> if (main == null) SILVER else Look(shade(main, 0.28f), lift(main), 0.24f, 1.15f, 0f)
      "print" -> Look("#50545c", "#e9e7ea", 0.16f, 0.9f, if (art == null) 0f else 0.88f)
      else -> SILVER
    }
  }

  private class Look(low: String, high: String, val foil: Float, val gloss: Float, val print: Float) {
    val low = Color.parseColor(low)
    val high = Color.parseColor(high)
  }

  @RequiresApi(33)
  private inner class Metal {
    private val shader = RuntimeShader(source(resources))
    private val fill = Paint().apply { shader = this@Metal.shader }
    private var bound: Bitmap? = null

    fun draw(canvas: Canvas, radius: Float) {
      val look = look()
      val image = art ?: BLANK
      if (bound !== image) {
        bound = image
        val input = BitmapShader(image, Shader.TileMode.CLAMP, Shader.TileMode.CLAMP)
        input.filterMode = BitmapShader.FILTER_MODE_LINEAR
        input.setLocalMatrix(Matrix().apply { setScale(512f / image.width, 512f / image.height) })
        shader.setInputShader("uArt", input)
      }
      shader.setFloatUniform("uArtPx", 512f)
      shader.setFloatUniform("uR", radius)
      shader.setFloatUniform("uAngle", angle)
      shader.setFloatUniform("uFoil", look.foil)
      shader.setFloatUniform("uGloss", look.gloss)
      shader.setFloatUniform("uPrint", look.print)
      rgb("uLow", look.low)
      rgb("uHigh", look.high)
      canvas.drawRect(0f, 0f, radius * 2, radius * 2, fill)
    }

    private fun rgb(name: String, c: Int) =
      shader.setFloatUniform(name, Color.red(c) / 255f, Color.green(c) / 255f, Color.blue(c) / 255f)
  }

  /** Phones without programmable shaders get a plain metallic sweep. */
  private fun drawPlain(canvas: Canvas, r: Float) {
    val look = look()
    plain.shader = SweepGradient(
      r, r,
      intArrayOf(look.high, look.low, look.high, look.low, look.high, look.low, look.high),
      null
    )
    canvas.drawCircle(r, r, r, plain)
    plain.shader = null
    plain.color = Color.rgb(70, 62, 67)
    canvas.drawCircle(r, r, r * 0.29f, plain)
    plain.color = Color.rgb(26, 25, 29)
    canvas.drawCircle(r, r, r * 0.232f, plain)
  }

  companion object {
    private const val TAU = (Math.PI * 2).toFloat()
    private val SILVER = Look("#3d3c3f", "#f4f2f4", 0.05f, 1f, 0f)
    private val WIDE = Typeface.create("sans-serif-black", Typeface.BOLD)
    private val BLANK = Bitmap.createBitmap(1, 1, Bitmap.Config.ARGB_8888)
    private var cached: String? = null

    private fun source(resources: android.content.res.Resources) =
      cached ?: resources.openRawResource(R.raw.disc).bufferedReader().readText().also { cached = it }

    private fun shade(color: String, amount: Float): String {
      val c = Color.parseColor(color)
      return String.format("#%02x%02x%02x", *arrayOf(Color.red(c), Color.green(c), Color.blue(c)).map { (it * amount).toInt() }.toTypedArray())
    }

    private fun lift(color: String): String {
      val hsv = FloatArray(3)
      Color.colorToHSV(Color.parseColor(color), hsv)
      hsv[1] *= 0.78f
      hsv[2] = 1f
      return String.format("#%06x", Color.HSVToColor(hsv) and 0xffffff)
    }
  }
}
