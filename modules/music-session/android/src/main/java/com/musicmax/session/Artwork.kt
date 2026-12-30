package com.musicmax.session

import android.content.Context
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.graphics.Color
import android.net.Uri
import android.util.LruCache
import java.io.ByteArrayOutputStream
import java.io.File
import java.io.IOException
import java.io.InputStream
import java.net.URL
import java.util.concurrent.Executors
import kotlin.math.abs
import kotlin.math.max
import kotlin.math.min

/** Saves, loads and measures album artwork. Everything here runs off the main thread. */
object Artwork {
  const val MAX_SIZE = 900
  private const val THUMB_SIZE = 200
  private const val KEPT_FILES = 48
  private const val MAX_BYTES = 10 * 1024 * 1024

  val executor = Executors.newFixedThreadPool(2)

  data class Saved(val uri: String, val colors: List<String>)

  /** Two full-size covers at most: the one on screen and the one arriving. */
  private val decoded = object : LruCache<String, Bitmap>(12 * 1024) {
    override fun sizeOf(key: String, value: Bitmap) = value.byteCount / 1024
  }

  fun save(dir: File, source: Bitmap, thumbnail: Boolean): Saved? {
    // Hardware bitmaps cannot be read pixel by pixel, so work on a software copy.
    val bitmap = square(source.copy(Bitmap.Config.ARGB_8888, false) ?: return null)
    dir.mkdirs()
    val limit = if (thumbnail) THUMB_SIZE else MAX_SIZE
    val file = File(dir, "${fingerprint(bitmap)}-$limit.jpg")
    if (!file.exists()) {
      val temp = File.createTempFile("art", ".tmp", dir)
      temp.outputStream().use { fit(bitmap, limit).compress(Bitmap.CompressFormat.JPEG, 90, it) }
      if (!temp.renameTo(file)) return null
    }
    file.setLastModified(System.currentTimeMillis())
    return Saved(Uri.fromFile(file).toString(), palette(bitmap))
  }

  /** The covers shown in previews before any music has played. */
  fun demo(context: Context): List<Saved> {
    val dir = File(context.filesDir, "demo")
    return listOf(R.raw.demo_1, R.raw.demo_2, R.raw.demo_3, R.raw.demo_4).mapNotNull { id ->
      BitmapFactory.decodeResource(context.resources, id)?.let { save(dir, it, thumbnail = false) }
    }
  }

  fun prune(dir: File) {
    dir.listFiles()?.sortedByDescending { it.lastModified() }?.drop(KEPT_FILES)?.forEach { it.delete() }
  }

  /**
   * Reads artwork a queue entry points to. The address comes from another app, so only web images
   * over HTTPS and shared content are followed, never this app's own files, and only up to a limit.
   */
  fun read(context: Context, uri: Uri, size: Int = THUMB_SIZE): Bitmap? {
    val bytes = when (uri.scheme) {
      "https" -> fetch(uri.toString())
      "content" -> {
        if (uri.authority.orEmpty().substringAfterLast('@').startsWith(context.packageName)) return null
        context.contentResolver.openInputStream(uri)?.use(::readLimited)
      }
      else -> null
    }
    return decode(bytes, size)
  }

  /** Downloads over HTTPS, or gives null when that fails. */
  fun fetch(address: String): ByteArray? = try {
    if (!address.startsWith("https://")) null
    else URL(address).openConnection().run {
      connectTimeout = 5000
      readTimeout = 8000
      getInputStream().use(::readLimited)
    }
  } catch (_: IOException) {
    null
  }

  /** Shrinks while decoding, to no less than `size` on the short side. */
  fun decode(bytes: ByteArray?, size: Int = MAX_SIZE): Bitmap? {
    if (bytes == null) return null
    val bounds = BitmapFactory.Options().apply { inJustDecodeBounds = true }
    BitmapFactory.decodeByteArray(bytes, 0, bytes.size, bounds)
    var sample = 1
    while (min(bounds.outWidth, bounds.outHeight) / (sample * 2) >= size) sample *= 2
    return BitmapFactory.decodeByteArray(bytes, 0, bytes.size, BitmapFactory.Options().apply { inSampleSize = sample })
  }

  private fun readLimited(input: InputStream): ByteArray? {
    val output = ByteArrayOutputStream()
    val buffer = ByteArray(16 * 1024)
    while (true) {
      val count = input.read(buffer)
      if (count < 0) return output.toByteArray()
      if (output.size() + count > MAX_BYTES) return null
      output.write(buffer, 0, count)
    }
  }

  fun load(uri: String): Bitmap? {
    decoded.get(uri)?.let { return it }
    val path = Uri.parse(uri).path ?: return null
    return BitmapFactory.decodeFile(path)?.also { decoded.put(uri, it) }
  }

  /** A small, heavily blurred copy. Drawn enlarged it becomes a smooth field of colour. */
  fun soften(source: Bitmap, size: Int, passes: Int): Bitmap {
    val small = Bitmap.createScaledBitmap(source, size, size, true)
    val pixels = IntArray(size * size)
    small.getPixels(pixels, 0, size, 0, 0, size, size)
    val channels = Array(3) { c -> FloatArray(pixels.size) { ((pixels[it] shr (16 - 8 * c)) and 255).toFloat() } }
    val radius = 3
    for (values in channels) repeat(passes) {
      blurLines(values, size, radius, 1, size)
      blurLines(values, size, radius, size, 1)
    }
    for (i in pixels.indices) {
      pixels[i] = Color.rgb(channels[0][i].toInt(), channels[1][i].toInt(), channels[2][i].toInt())
    }
    return Bitmap.createBitmap(pixels, size, size, Bitmap.Config.ARGB_8888)
  }

  private fun blurLines(values: FloatArray, size: Int, radius: Int, step: Int, lineStep: Int) {
    val line = FloatArray(size)
    for (l in 0 until size) {
      val start = l * lineStep
      for (i in 0 until size) line[i] = values[start + i * step]
      for (i in 0 until size) {
        var sum = 0f
        for (k in -radius..radius) sum += line[(i + k).coerceIn(0, size - 1)]
        values[start + i * step] = sum / (2 * radius + 1)
      }
    }
  }

  /** Some covers, such as video stills, are not square. Every design expects a square cover. */
  private fun square(bitmap: Bitmap): Bitmap {
    val side = min(bitmap.width, bitmap.height)
    if (bitmap.width == bitmap.height) return bitmap
    return Bitmap.createBitmap(bitmap, (bitmap.width - side) / 2, (bitmap.height - side) / 2, side, side)
  }

  private fun fit(bitmap: Bitmap, limit: Int): Bitmap {
    val scale = limit.toFloat() / max(bitmap.width, bitmap.height)
    if (scale >= 1f) return bitmap
    return Bitmap.createScaledBitmap(
      bitmap,
      (bitmap.width * scale).toInt().coerceAtLeast(1),
      (bitmap.height * scale).toInt().coerceAtLeast(1),
      true
    )
  }

  private fun fingerprint(bitmap: Bitmap): String {
    val pixels = IntArray(256)
    Bitmap.createScaledBitmap(bitmap, 16, 16, true).getPixels(pixels, 0, 16, 0, 0, 16, 16)
    val hash = pixels.fold(1125899906842597L) { acc, pixel -> 31 * acc + pixel }
    return "${java.lang.Long.toHexString(hash)}-${bitmap.width}x${bitmap.height}"
  }

  /** Main colour, a second colour with a different hue, and the overall average. */
  private fun palette(bitmap: Bitmap): List<String> {
    val size = 32
    val pixels = IntArray(size * size)
    Bitmap.createScaledBitmap(bitmap, size, size, true).getPixels(pixels, 0, size, 0, 0, size, size)
    val weight = FloatArray(12)
    val sums = Array(12) { FloatArray(3) }
    val hsv = FloatArray(3)
    val average = FloatArray(3)
    for (pixel in pixels) {
      Color.colorToHSV(pixel, hsv)
      val rgb = floatArrayOf(Color.red(pixel).toFloat(), Color.green(pixel).toFloat(), Color.blue(pixel).toFloat())
      for (c in 0..2) average[c] += rgb[c] / pixels.size
      val score = hsv[1] * hsv[1] * (0.25f + hsv[2])
      if (hsv[1] < 0.18f || hsv[2] < 0.12f) continue
      val bucket = (hsv[0] / 30f).toInt().coerceIn(0, 11)
      weight[bucket] += score
      for (c in 0..2) sums[bucket][c] += rgb[c] * score
    }
    fun hex(rgb: FloatArray, scale: Float) =
      String.format("#%02x%02x%02x", *Array(3) { (rgb[it] * scale).toInt().coerceIn(0, 255) })
    val mean = hex(average, 1f)
    val first = weight.indices.maxByOrNull { weight[it] } ?: 0
    // Black-and-white covers have no colour worth picking.
    if (weight[first] < 6f) return listOf(mean, mean, mean)
    val main = hex(sums[first], 1f / weight[first])
    val second = weight.indices
      .filter { min(abs(it - first), 12 - abs(it - first)) >= 2 && weight[it] > weight[first] * 0.12f }
      .maxByOrNull { weight[it] }
    return listOf(main, second?.let { hex(sums[it], 1f / weight[it]) } ?: mean, mean)
  }
}
