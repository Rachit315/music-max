package com.musicmax.session

import android.content.Context
import android.graphics.Bitmap
import android.graphics.BitmapShader
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.Paint
import android.graphics.RectF
import android.graphics.RuntimeShader
import android.graphics.Shader
import android.graphics.Typeface
import android.os.Build
import android.os.SystemClock
import android.text.format.DateFormat
import androidx.annotation.RequiresApi
import expo.modules.kotlin.AppContext
import expo.modules.kotlin.views.ExpoView
import java.util.Calendar
import kotlin.math.cos
import kotlin.math.exp
import kotlin.math.hypot
import kotlin.math.max
import kotlin.math.min
import kotlin.math.pow
import kotlin.math.sin

/** The Album mode's scene. Positions are in the design's units, whose width is 402. */
class StageView(context: Context, appContext: AppContext) : ExpoView(context, appContext) {
  var clock24 = true
  var flow = 1f
  var refraction = 1f
  var frost = 0.16f
  var coverRadius = 20f
  var coverBorder = 4f
  var waveSpeed = 1f
  var source = floatArrayOf(201f, 750f)
  var palette = "colorful"
  var albumColors = listOf<String>()
  var playing = false
    set(value) {
      field = value
      postInvalidateOnAnimation()
    }

  private val scene = if (Build.VERSION.SDK_INT >= 33) Scene() else null
  private val paint = Paint(Paint.ANTI_ALIAS_FLAG or Paint.FILTER_BITMAP_FLAG)

  private var track = ""
  private var artwork: String? = null
  private var leaving: Cover? = null
  private var arriving: Cover? = null

  /** The song has changed and the wave is waiting briefly for its artwork. */
  private var waiting = false
  private var waveStart = 0L
  private var lastFrame = 0L
  private var time = 0f
  private var pace = 0f

  private var press = floatArrayOf(0f, 0f)
  private var pressTarget = 0f
  private var pressed = 0f
  private var pressVelocity = 0f

  private var clockFace = CLOCKS.getValue("bold")
  private var clockText = ""
  private var clockBitmap: Bitmap? = null

  private class Cover(val art: Bitmap, val soft: Bitmap)

  init {
    setWillNotDraw(false)
    // Kept as a texture, so moving controls on top never re-run the scene's shader.
    setLayerType(LAYER_TYPE_HARDWARE, null)
  }

  private val unit: Float get() = width / 402f
  private val designHeight: Float get() = if (width == 0) 874f else height / unit

  /** Spare height on taller phones goes above and below in the design's own proportions. */
  private val shift: Float get() = (designHeight - 874f) * 0.5f

  private val startWave = Runnable {
    if (waiting) {
      waiting = false
      launch()
    }
  }

  fun setClockFont(name: String) {
    clockFace = CLOCKS[name] ?: return
    clockBitmap = null
    invalidate()
  }

  fun setTrack(value: String) {
    if (value == track) return
    val first = track.isEmpty()
    track = value
    if (first || arriving == null) return
    // Apple Music often names the song before it sends the artwork.
    waiting = true
    removeCallbacks(startWave)
    postDelayed(startWave, 420)
  }

  fun setArtwork(uri: String?) {
    if (uri == artwork || uri == null) return
    artwork = uri
    Artwork.executor.execute {
      val art = try {
        Artwork.load(uri)
      } catch (_: Exception) {
        null
      } ?: return@execute
      val cover = Cover(art, Artwork.soften(art, 48, 3))
      post { if (artwork == uri) show(cover) }
    }
  }

  fun setPress(value: FloatArray) {
    if (value.size < 3) return
    if (value[2] > 0f) press = floatArrayOf(value[0], value[1])
    pressTarget = value[2]
    postInvalidateOnAnimation()
  }

  private fun show(cover: Cover) {
    val previous = arriving
    if (previous == null) {
      leaving = cover
      arriving = cover
      invalidate()
      return
    }
    if (waveStart != 0L && !waiting && SystemClock.uptimeMillis() - waveStart < 160) {
      // The wave has only just left, so the artwork can still join it.
      arriving = cover
    } else {
      leaving = previous
      arriving = cover
      waiting = false
      removeCallbacks(startWave)
      waveStart = SystemClock.uptimeMillis()
    }
    postInvalidateOnAnimation()
  }

  private fun launch() {
    leaving = arriving
    waveStart = SystemClock.uptimeMillis()
    postInvalidateOnAnimation()
  }

  override fun onDraw(canvas: Canvas) {
    super.onDraw(canvas)
    if (width == 0 || height == 0) return
    val now = SystemClock.uptimeMillis()
    val dt = if (lastFrame == 0L) 0f else min((now - lastFrame) / 1000f, 0.05f)
    lastFrame = now
    // Colours glide to a stop on pause instead of freezing.
    pace += ((if (playing) 1f else 0f) - pace) * (1 - exp(-dt * 2.5f))
    time += dt * pace

    val pull = (pressTarget - pressed) * 420f - pressVelocity * 24f
    pressVelocity += pull * dt
    pressed = (pressed + pressVelocity * dt).coerceIn(0f, 1.25f)
    val pressing = pressTarget > 0f || pressed > 0.004f

    updateClock()
    val waving = scene?.let {
      if (Build.VERSION.SDK_INT >= 33) it.draw(canvas, now) else false
    } ?: drawPlain(canvas, now)

    if (waving || pressing) {
      postInvalidateOnAnimation()
    } else if (pace > 0.01f && flow > 0f) {
      // The drift is slow, so thirty frames a second look the same and save battery.
      postInvalidateDelayed(32)
    } else {
      lastFrame = 0L
      postInvalidateDelayed(1000)
    }
  }

  private fun updateClock() {
    val pattern = if (clock24) "HH:mm" else "h:mm"
    val text = DateFormat.format(pattern, Calendar.getInstance()).toString()
    val old = clockBitmap
    if (text == clockText && old != null && old.width == width && old.height == height) return
    clockText = text
    val bitmap = Bitmap.createBitmap(width, height, Bitmap.Config.ALPHA_8)
    val ink = Paint(Paint.ANTI_ALIAS_FLAG).apply {
      typeface = clockFace.file?.let { Typeface.createFromAsset(context.assets, "fonts/$it.ttf") }
        ?: Typeface.create("sans-serif", Typeface.BOLD)
      textAlign = Paint.Align.CENTER
      textSize = clockFace.size * unit
    }
    val widest = 330f * unit
    val measured = ink.measureText(text)
    if (measured > widest) ink.textSize *= widest / measured
    Canvas(bitmap).drawText(text, width / 2f, (167f + shift) * unit, ink)
    clockBitmap = bitmap
  }

  /** Phones without programmable shaders get a plain crossfade. */
  private fun drawPlain(canvas: Canvas, now: Long): Boolean {
    canvas.drawColor(Color.BLACK)
    val cover = arriving ?: return false
    val t = ((now - waveStart) / 350f).coerceIn(0f, 1f)
    val card = RectF(21f * unit, (180f + shift) * unit, 381f * unit, (540f + shift) * unit)
    for ((item, alpha) in listOf(leaving to 1f, cover to t)) {
      if (item == null) continue
      paint.alpha = (alpha * 255).toInt()
      val side = (height - width) / 2f
      canvas.drawBitmap(item.soft, null, RectF(-side, 0f, width + side, height.toFloat()), paint)
      // White text has to stay readable over pale covers.
      canvas.drawColor(Color.argb((110 * alpha).toInt(), 0, 0, 0))
      canvas.drawBitmap(item.art, null, card, paint)
    }
    paint.alpha = 255
    clockBitmap?.let {
      paint.color = Color.WHITE
      canvas.drawBitmap(it, 0f, 0f, paint)
    }
    return t < 1f
  }

  @RequiresApi(33)
  private inner class Scene {
    private val shader = RuntimeShader(resources.openRawResource(R.raw.stage).bufferedReader().readText())
    private val fill = Paint().apply { shader = this@Scene.shader }
    private val bound = arrayOfNulls<Any>(5)
    private var colorsKey = ""

    fun draw(canvas: Canvas, now: Long): Boolean {
      val b = arriving
      val a = leaving
      if (a == null || b == null) {
        canvas.drawColor(Color.BLACK)
        return false
      }
      bind(0, "uArtA", a.art)
      bind(1, "uArtB", b.art)
      bind(2, "uSoftA", a.soft)
      bind(3, "uSoftB", b.soft)
      clockBitmap?.let { bind(4, "uClock", it) }
      // Both covers are sampled with one size, so normalise the leaving one through its matrix.
      shader.setFloatUniform("uArtPx", ART_SPACE)
      shader.setFloatUniform("uSoftPx", b.soft.width.toFloat())
      shader.setFloatUniform("uSize", 402f, designHeight)
      shader.setFloatUniform("uPx", unit)
      val turn = 0.35f * flow * sin(time * 0.11f)
      shader.setFloatUniform("uTurn", cos(turn), sin(turn))
      shader.setFloatUniform("uTime", time)
      shader.setFloatUniform("uClockEnd", 215f + shift)
      shader.setFloatUniform("uFlow", flow)
      shader.setFloatUniform("uCard", 21f, 180f + shift, 360f, 360f)
      shader.setFloatUniform("uCardRadius", coverRadius)
      shader.setFloatUniform("uCardBorder", coverBorder)
      shader.setFloatUniform("uPanel", 19f, 646f + shift, 363f, 140f)
      shader.setFloatUniform("uPanelRadius", 32f)
      shader.setFloatUniform("uRefraction", refraction)
      shader.setFloatUniform("uFrost", frost)
      shader.setFloatUniform("uPress", press[0], press[1], pressed)
      bindPalette()
      val waving = bindWave(now)
      canvas.drawRect(0f, 0f, width.toFloat(), height.toFloat(), fill)
      return waving
    }

    private fun bind(slot: Int, name: String, bitmap: Bitmap) {
      if (bound[slot] === bitmap) return
      bound[slot] = bitmap
      val input = BitmapShader(bitmap, Shader.TileMode.CLAMP, Shader.TileMode.CLAMP)
      input.filterMode = BitmapShader.FILTER_MODE_LINEAR
      if (slot < 2) {
        input.setLocalMatrix(android.graphics.Matrix().apply {
          setScale(ART_SPACE / bitmap.width, ART_SPACE / bitmap.height)
        })
      }
      shader.setInputShader(name, input)
    }

    private fun bindPalette() {
      val key = palette + albumColors.joinToString()
      if (key == colorsKey) return
      colorsKey = key
      val colors = when (palette) {
        "ocean" -> listOf("#1b4dff", "#22c3ff", "#3ef0d0", "#2a7bff", "#7a5cff")
        "sunset" -> listOf("#ff5a36", "#ffb13d", "#ff3d81", "#ff7a2f", "#a83dff")
        "mono" -> listOf("#ffffff", "#c8ccd6", "#8d93a3", "#dfe3ea", "#a9afbd")
        "album" -> if (albumColors.size >= 3) {
          listOf(albumColors[0], albumColors[1], "#ffffff", albumColors[0], albumColors[2])
        } else {
          listOf("#ffffff", "#c8ccd6", "#8d93a3", "#dfe3ea", "#a9afbd")
        }
        else -> listOf("#ff4d6d", "#ffb02e", "#3ddc97", "#3d8bff", "#b45cff")
      }
      shader.setFloatUniform("uPal", colors.flatMap { oklab(Color.parseColor(it)) }.toFloatArray())
    }

    private fun bindWave(now: Long): Boolean {
      val seconds = if (waveStart == 0L) 99f else (now - waveStart) / 1000f * waveSpeed
      val y = source[1] + shift
      val reach = hypot(max(source[0], 402f - source[0]), max(y, designHeight - y)) + 340f
      val t = (seconds / TRAVEL).coerceIn(0f, 1f)
      // Leaves quickly and coasts, so the new song is readable early.
      val eased = 1f - (1f - t).pow(1.75f)
      val rim = 1f - ((seconds - TRAVEL * 0.75f) / RIM_FADE).coerceIn(0f, 1f)
      val on = seconds < TRAVEL * 0.75f + RIM_FADE
      shader.setFloatUniform("uWaveOn", if (on) 1f else 0f)
      shader.setFloatUniform("uSource", source[0], y)
      shader.setFloatUniform("uRadius", eased * reach - 30f)
      shader.setFloatUniform("uEnergy", min(t / 0.10f, 1f) * (1f - t).pow(0.45f))
      shader.setFloatUniform("uGlow", 0.92f * min(t / 0.08f, 1f) * (1f - t).pow(0.6f))
      shader.setFloatUniform("uRim", 0.82f * rim * rim)
      shader.setFloatUniform("uWaveTime", seconds * 1.6f)
      return on
    }
  }

  /** A null file is the phone's own font. */
  private class ClockFace(val file: String?, val size: Float)

  companion object {
    private val CLOCKS = mapOf(
      "bold" to ClockFace("Tanker", 144f),
      "clean" to ClockFace(null, 116f),
      "dots" to ClockFace("Doto", 128f),
      "wide" to ClockFace("Audiowide", 104f)
    )

    private const val ART_SPACE = 1024f
    private const val TRAVEL = 1.25f
    private const val RIM_FADE = 0.7f

    private fun oklab(color: Int): List<Float> {
      fun linear(v: Int): Float {
        val c = v / 255f
        return if (c <= 0.04045f) c / 12.92f else ((c + 0.055f) / 1.055f).pow(2.4f)
      }
      val r = linear(Color.red(color))
      val g = linear(Color.green(color))
      val b = linear(Color.blue(color))
      val l = Math.cbrt((0.4122214708f * r + 0.5363325363f * g + 0.0514459929f * b).toDouble()).toFloat()
      val m = Math.cbrt((0.2119034982f * r + 0.6806995451f * g + 0.1073969566f * b).toDouble()).toFloat()
      val s = Math.cbrt((0.0883024619f * r + 0.2817188376f * g + 0.6299787005f * b).toDouble()).toFloat()
      return listOf(
        0.2104542553f * l + 0.7936177850f * m - 0.0040720468f * s,
        1.9779984951f * l - 2.4285922050f * m + 0.4505937099f * s,
        0.0259040371f * l + 0.7827717662f * m - 0.8086757660f * s
      )
    }
  }
}
