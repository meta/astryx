// Copyright (c) Meta Platforms, Inc. and affiliates.

package org.astryx.platform.vector

import android.annotation.SuppressLint
import android.content.Context
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.ColorMatrix
import android.graphics.ColorMatrixColorFilter
import android.graphics.DashPathEffect
import android.graphics.LinearGradient
import android.graphics.Matrix
import android.graphics.Paint
import android.graphics.Path
import android.graphics.PorterDuff
import android.graphics.PorterDuffXfermode
import android.graphics.RadialGradient
import android.graphics.RectF
import android.graphics.Shader
import android.view.View
import kotlin.math.abs
import kotlin.math.roundToInt
import kotlin.math.sqrt
import org.astryx.platform.seam.AstryxVectorViewEvents
import org.astryx.platform.seam.AstryxVectorViewHost

/**
 * AstryxVectorView: draws one vector scene with Canvas and Path (spec src/specs/AstryxVectorViewNativeComponent.ts),
 * following ios/vector/AstryxVectorView.mm. The format and its rules are src/vector/types.ts; the shared cases are
 * src/vector/conformance.json (AstryxVectorSceneTest).
 *
 * - The scene is read when the prop changes (AstryxVectorScene.read: never throws; depth bounded before parsing). A scene
 *   that cannot be read draws nothing and is reported once by `onVectorError` (`unreadable`, `unsupported-version`,
 *   `too-deep`).
 * - Paths are built once per scene in user space, the shape's and the enclosing groups' transforms applied. Each draw
 *   maps them to the view with the viewBox transform first, so a stroke's width is `strokeWidth · sqrt(|sx·sy|)` of
 *   the viewBox mapping only (transforms never scale strokes), or `strokeWidth` dp with `nonScalingStroke`.
 * - Coordinates are dp (React Native's units); the canvas is scaled by the display density.
 * - Opacity below 1: paint alpha when the shape has one paint; a layer bounded by the shape when it has both (SVG's group
 *   opacity: the stroke does not show through).
 * - Gradients are shaders whose local matrix maps their coordinates (the paint's `bbox` for box units, else the path's
 *   bounds) through the viewBox transform. A box of zero width or height draws no paint. Spread: clamp (pad).
 * - Version 2 groups: the clip in the group's coordinates mapped to the view; a layer when the group fades or masks;
 *   an alpha mask in a nested layer composited DST_IN; a luminance mask in a nested layer filled black first, the
 *   content drawn normally, then composited DST_IN through a luminance-to-alpha color matrix (per pixel, after
 *   compositing).
 * - It never takes touches and is not an accessibility node (the library's Vector names the drawing).
 * Not built: text, filters, shadows, images, path animation.
 *
 * Public: the view `AstryxVectorViewManager` creates (its type is in that manager's public signature), and the
 * engine-neutral vector view any engine creates with a plain Context and drives through [host]. This file names no React
 * Native type: React Native's manager and its event live in AstryxVectorViewManager.kt.
 */
@SuppressLint("ViewConstructor")
public class AstryxVectorView(context: Context) : View(context) {
  private sealed interface Built
  private class BuiltShape(val shape: AstryxVectorScene.Shape, val path: Path, val bounds: RectF) : Built
  private class BuiltGroup(val group: AstryxVectorScene.Group, val children: List<Built>, val clip: Path?, val mask: List<Built>?) : Built

  private var scene: AstryxVectorScene.Scene? = null
  private var built: List<Built> = emptyList()
  private var sceneJson: String? = null
  private val paint = Paint(Paint.ANTI_ALIAS_FLAG)
  private val viewPath = Path()
  private val matrix = Matrix()
  private val shaderMatrix = Matrix()
  private val layerBounds = RectF()

  init {
    setWillNotDraw(false)
    isClickable = false
    isFocusable = false
    importantForAccessibility = IMPORTANT_FOR_ACCESSIBILITY_NO
  }

  internal fun setScene(json: String?) {
    if (json == sceneJson) return
    sceneJson = json
    when (val result = AstryxVectorScene.read(json)) {
      is AstryxVectorScene.Result.Ok -> {
        scene = result.scene
        built = build(result.scene.shapes, Matrix())
      }
      is AstryxVectorScene.Result.Error -> {
        scene = null
        built = emptyList()
        emitError(result.reason, result.message)
      }
    }
    invalidate()
  }

  private fun affine(t: FloatArray): Matrix = Matrix().apply { setValues(floatArrayOf(t[0], t[2], t[4], t[1], t[3], t[5], 0f, 0f, 1f)) }

  /** Paths in user space with the enclosing groups' transforms (`base`) applied. */
  private fun build(nodes: List<AstryxVectorScene.Node>, base: Matrix): List<Built> = nodes.map { node ->
    when (node) {
      is AstryxVectorScene.Shape -> {
        val p = buildPath(node.commands)
        val m = Matrix(base)
        node.transform?.let { m.preConcat(affine(it)) }
        if (!m.isIdentity) p.transform(m)
        val b = RectF()
        @Suppress("DEPRECATION")
        p.computeBounds(b, true)
        BuiltShape(node, p, b)
      }
      is AstryxVectorScene.Group -> {
        val m = Matrix(base)
        node.transform?.let { m.preConcat(affine(it)) }
        val clip = node.clip?.let { c -> buildPath(c).also { if (!m.isIdentity) it.transform(m) } }
        BuiltGroup(node, build(node.children, m), clip, node.mask?.let { build(it, m) })
      }
    }
  }

  override fun onTouchEvent(event: android.view.MotionEvent?): Boolean = false

  override fun onDraw(canvas: Canvas) {
    super.onDraw(canvas)
    val s = scene ?: return
    if (built.isEmpty()) return
    val density = resources.displayMetrics.density
    val w = width / density
    val h = height / density
    val box = AstryxVectorScene.boxTransform(s, w, h)
    matrix.setValues(floatArrayOf(box[0], 0f, box[2], 0f, box[1], box[3], 0f, 0f, 1f))
    val k = sqrt(abs(box[0] * box[1]))
    val save = canvas.save()
    canvas.scale(density, density)
    drawNodes(canvas, built, k)
    canvas.restoreToCount(save)
  }

  private fun drawNodes(canvas: Canvas, nodes: List<Built>, k: Float) {
    for (n in nodes) {
      when (n) {
        is BuiltShape -> drawShape(canvas, n, k)
        is BuiltGroup -> drawGroup(canvas, n, k)
      }
    }
  }

  private fun drawGroup(canvas: Canvas, g: BuiltGroup, k: Float) {
    val save = canvas.save()
    g.clip?.let { c ->
      val clip = Path(c)
      clip.transform(matrix)
      clip.fillType = if (g.group.clipEvenOdd) Path.FillType.EVEN_ODD else Path.FillType.WINDING
      canvas.clipPath(clip)
    }
    val mask = g.mask
    if (g.group.opacity < 1f || mask != null) canvas.saveLayerAlpha(null, (g.group.opacity * 255f).roundToInt().coerceIn(0, 255))
    drawNodes(canvas, g.children, k)
    if (mask != null) {
      val layerPaint = Paint().apply {
        xfermode = PorterDuffXfermode(PorterDuff.Mode.DST_IN)
        if (g.group.luminance) colorFilter = LUMINANCE_TO_ALPHA
      }
      canvas.saveLayer(null, layerPaint)
      // A luminance mask is drawn over black (luminance × alpha after compositing); an alpha mask over transparent.
      if (g.group.luminance) canvas.drawColor(Color.BLACK)
      drawNodes(canvas, mask, k)
      canvas.restore()
    }
    canvas.restoreToCount(save)
  }

  private fun drawShape(canvas: Canvas, b: BuiltShape, k: Float) {
    val shape = b.shape
    val measured = floatArrayOf(b.bounds.left, b.bounds.top, b.bounds.width(), b.bounds.height())
    val fill = shape.fill?.takeIf { AstryxVectorScene.paints(it, measured) }
    val stroke = shape.stroke?.takeIf { shape.width > 0f && AstryxVectorScene.paints(it, measured) }
    if (fill == null && stroke == null) return
    viewPath.set(b.path)
    viewPath.transform(matrix)
    viewPath.fillType = if (shape.evenOdd) Path.FillType.EVEN_ODD else Path.FillType.WINDING
    val alpha = (shape.opacity * 255f).roundToInt().coerceIn(0, 255)
    // Both paints at reduced opacity: one layer around the shape (bounds: the path, grown by the stroke).
    val layered = shape.opacity < 1f && fill != null && stroke != null
    val layer = if (layered) {
      viewPath.computeBounds(layerBounds, true)
      val grow = shape.width * (if (shape.nonScaling) 1f else k) + 2f
      layerBounds.inset(-grow, -grow)
      canvas.saveLayerAlpha(layerBounds, alpha)
    } else -1
    val paintAlpha = if (layered) 255 else alpha
    fill?.let { p ->
      paint.reset()
      paint.isAntiAlias = true
      paint.style = Paint.Style.FILL
      applyPaint(p, b.bounds, paintAlpha)
      canvas.drawPath(viewPath, paint)
    }
    if (stroke != null) {
      val scale = if (shape.nonScaling) 1f else k
      paint.reset()
      paint.isAntiAlias = true
      paint.style = Paint.Style.STROKE
      paint.strokeWidth = shape.width * scale
      paint.strokeCap = when (shape.cap) { 1 -> Paint.Cap.ROUND; 2 -> Paint.Cap.SQUARE; else -> Paint.Cap.BUTT }
      paint.strokeJoin = when (shape.join) { 1 -> Paint.Join.ROUND; 2 -> Paint.Join.BEVEL; else -> Paint.Join.MITER }
      paint.strokeMiter = shape.miter
      shape.dash?.let { d -> paint.pathEffect = DashPathEffect(FloatArray(d.size) { d[it] * scale }, shape.dashOffset * scale) }
      applyPaint(stroke, b.bounds, paintAlpha)
      canvas.drawPath(viewPath, paint)
    }
    if (layered) canvas.restoreToCount(layer)
  }

  /** Sets the paint's color or shader; `alpha` (0–255) multiplies it (the shape's opacity when it has one paint). */
  private fun applyPaint(p: AstryxVectorScene.Paint, measured: RectF, alpha: Int) {
    when (p) {
      is AstryxVectorScene.Paint.Solid -> {
        paint.color = p.argb
        paint.shader = null
        if (alpha < 255) paint.alpha = (Color.alpha(p.argb) * alpha / 255f).roundToInt()
      }
      is AstryxVectorScene.Paint.Linear -> {
        val stops = twoOrMore(p.stops)
        paint.color = Color.BLACK
        paint.shader = LinearGradient(p.x1, p.y1, p.x2, p.y2, IntArray(stops.size) { stops[it].argb }, FloatArray(stops.size) { stops[it].offset }, Shader.TileMode.CLAMP).also {
          it.setLocalMatrix(gradientMatrix(p.userUnits, p.box, measured))
        }
        paint.alpha = alpha
      }
      is AstryxVectorScene.Paint.Radial -> {
        if (p.r <= 0f) {
          paint.color = p.stops.last().argb
          paint.shader = null
          if (alpha < 255) paint.alpha = (Color.alpha(p.stops.last().argb) * alpha / 255f).roundToInt()
          return
        }
        val stops = twoOrMore(p.stops)
        paint.color = Color.BLACK
        paint.shader = RadialGradient(p.cx, p.cy, p.r, IntArray(stops.size) { stops[it].argb }, FloatArray(stops.size) { stops[it].offset }, Shader.TileMode.CLAMP).also {
          it.setLocalMatrix(gradientMatrix(p.userUnits, p.box, measured))
        }
        paint.alpha = alpha
      }
    }
  }

  /** Android's gradients need two colors; one stop paints its color everywhere (SVG). */
  private fun twoOrMore(stops: List<AstryxVectorScene.Stop>): List<AstryxVectorScene.Stop> =
    if (stops.size == 1) listOf(stops[0].copy(offset = 0f), stops[0].copy(offset = 1f)) else stops

  private fun gradientMatrix(userUnits: Boolean, box: FloatArray?, measured: RectF): Matrix {
    shaderMatrix.reset()
    if (!userUnits) {
      val x = box?.get(0) ?: measured.left
      val y = box?.get(1) ?: measured.top
      val w = box?.get(2) ?: measured.width()
      val h = box?.get(3) ?: measured.height()
      shaderMatrix.setScale(w, h)
      shaderMatrix.postTranslate(x, y)
    }
    shaderMatrix.postConcat(matrix)
    return Matrix(shaderMatrix)
  }

  /**
   * The engine-neutral seam (org.astryx.platform.seam): `scene` sets the drawing (parsed here); the large-content image
   * is iOS's accessibility HUD (Android has none), kept and unused. The view reports a bad scene to `eventSink`. An
   * engine writes the props here; React Native's manager is one engine.
   */
  public val host: AstryxVectorViewHost =
      object : AstryxVectorViewHost {
        override var scene: String? = null
          set(value) {
            field = value
            this@AstryxVectorView.setScene(value)
          }

        override var isLargeContentImage: Boolean = false

        override var eventSink: AstryxVectorViewEvents? = null
      }

  private fun emitError(reason: String, message: String) {
    host.eventSink?.onVectorError(reason, message)
  }

  internal companion object {
    /** Luminance to alpha (SVG's luminanceToAlpha): RGB → 0, A = 0.2125 R + 0.7154 G + 0.0721 B. */
    private val LUMINANCE_TO_ALPHA = ColorMatrixColorFilter(
      ColorMatrix(
        floatArrayOf(
          0f, 0f, 0f, 0f, 0f,
          0f, 0f, 0f, 0f, 0f,
          0f, 0f, 0f, 0f, 0f,
          0.2125f, 0.7154f, 0.0721f, 0f, 0f,
        ),
      ),
    )

    fun buildPath(c: FloatArray): Path {
      val path = Path()
      var i = 0
      var started = false
      while (i < c.size) {
        when (c[i].toInt()) {
          0 -> {
            path.moveTo(c.at(i + 1), c.at(i + 2))
            started = true
            i += 3
          }
          1 -> {
            if (!started) path.moveTo(c.at(i + 1), c.at(i + 2)) else path.lineTo(c.at(i + 1), c.at(i + 2))
            started = true
            i += 3
          }
          2 -> {
            path.cubicTo(c.at(i + 1), c.at(i + 2), c.at(i + 3), c.at(i + 4), c.at(i + 5), c.at(i + 6))
            started = true
            i += 7
          }
          3 -> {
            path.quadTo(c.at(i + 1), c.at(i + 2), c.at(i + 3), c.at(i + 4))
            started = true
            i += 5
          }
          4 -> {
            if (started) path.close()
            i += 1
          }
          else -> i = c.size
        }
      }
      return path
    }

    private fun FloatArray.at(index: Int): Float = if (index < size) this[index] else 0f
  }
}
