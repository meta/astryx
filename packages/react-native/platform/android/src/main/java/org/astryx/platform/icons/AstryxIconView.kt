// Copyright (c) Meta Platforms, Inc. and affiliates.

// Lab code: not a support claim. AstryxIconView: one ImageView drawing a theme icon mask for the library's Icon, in the
// view's first frame when the mask is at hand (AstryxIconCache; the iOS twin is ios/icons/AstryxIconView.mm).
// Engine-neutral: this file names no React Native type (React Native's view manager is AstryxIconViewManager.kt).
// The mask is tinted with `tintColor` (SRC_IN: the PNG's alpha is the shape), fitted inside the view (aspect fit, as
// `<Image resizeMode="contain">`), and flipped for `mirrored`.
// Project boundary (AstryxIconSource): the engine that creates the view decides which remote and file masks it may draw
// ([mayLoadSource]; React Native's manager asks the view's runtime: a namespaced runtime's draws local masks only — drawable
// names, file, asset:/ and data: URIs). A refused mask draws nothing and is logged once per process: no request leaves
// through an icon (a project under `network: block` included), and the app's cached masks are not served to a project.
// The app's runtime keeps every source, Metro's development assets included. With no decision (another engine), bundled
// and data: masks only.
package org.astryx.platform.icons

import android.content.Context
import android.graphics.PorterDuff
import android.graphics.drawable.BitmapDrawable
import android.util.Log
import android.widget.ImageView
import androidx.appcompat.widget.AppCompatImageView
import org.astryx.platform.LogRedaction
import org.astryx.platform.seam.AstryxIconViewHost
import org.astryx.platform.seam.AstryxSeamColor
import java.util.concurrent.atomic.AtomicBoolean
import okhttp3.OkHttpClient

/**
 * Public: the view `AstryxIconViewManager` creates (its type is in that manager's public signature), and the
 * engine-neutral icon view any engine creates with a plain Context and drives through [host]. Remote and file masks
 * draw only when the creating engine allows them ([mayLoadSource]); otherwise bundled and data: masks only.
 */
public class AstryxIconView(context: Context) : AppCompatImageView(context) {
  internal var uri: String? = null
  internal var assetScale: Float = 1f
  internal var tint: Int? = null
  internal var mirrored: Boolean = false
  private var shownUri: String? = null
  private var shownScale: Float = 0f
  private var generation = 0

  // Accessibility is the props' (the library's Icon sets `accessible`/`accessibilityLabel` on a labelled icon and hides a
  // decorative one), as on iOS: the view itself claims nothing here.
  init {
    scaleType = ImageView.ScaleType.FIT_CENTER
  }

  /**
   * The view's native seam (AstryxIconViewHost, adopted through this object so the view's own API stays a view's): an
   * engine writes each changed prop here, then calls didUpdateProps, which draws. React Native's manager is one engine.
   */
  public val host: AstryxIconViewHost =
      object : AstryxIconViewHost {
        override var uri: String?
          get() = this@AstryxIconView.uri
          set(value) {
            this@AstryxIconView.uri = value?.takeIf { it.isNotEmpty() }
          }

        override var scale: Double
          get() = assetScale.toDouble()
          set(value) {
            assetScale = value.toFloat()
          }

        /** 0xRRGGBBAA (the manager sets the resolved Android colour on [tint] itself). */
        override var tintColorProp: Int?
          get() = tint?.let { AstryxSeamColor.fromArgb(it) }
          set(value) {
            tint = value?.let { AstryxSeamColor.toArgb(it) }
          }

        override var mirrored: Boolean
          get() = this@AstryxIconView.mirrored
          set(value) {
            this@AstryxIconView.mirrored = value
          }

        override fun didUpdateProps() = applyProps()
      }

  /**
   * Engine hook: whether a remote (http/https) or file mask may draw, asked with the mask's URI on the main thread before
   * the cache is. The engine that creates the view sets it once: React Native's manager answers from the view's runtime (a
   * Namespaced runtime's draws only files it may read, never a remote mask). Null (the default): no remote or file mask
   * draws, only bundled and `data:` masks.
   */
  public var mayLoadSource: ((String) -> Boolean)? = null

  /** Whether this view may draw `uri` (AstryxIconSource): the engine is asked only for a remote mask or a file. */
  private fun mayLoad(uri: String): Boolean {
    if (!AstryxIconSource.isRemote(uri) && !AstryxIconSource.isFile(uri)) return true
    return mayLoadSource?.invoke(uri) ?: false
  }

  internal fun applyProps() {
    val color = tint
    if (color != null) setColorFilter(color, PorterDuff.Mode.SRC_IN) else clearColorFilter()
    scaleX = if (mirrored) -1f else 1f
    val next = uri
    if (next == shownUri && assetScale == shownScale) return
    shownUri = next
    shownScale = assetScale
    generation += 1
    val mine = generation
    if (next == null) {
      setImageDrawable(null)
      return
    }
    if (!mayLoad(next)) {
      setImageDrawable(null)
      if (remoteRefusalLogged.compareAndSet(false, true)) {
        Log.e(TAG, "a namespaced runtime's icon view draws only masks it may read (no remote mask, no file outside the project's); ${LogRedaction.url(next)} (and any later) draws nothing")
      }
      return
    }
    // Synchronous for a cached, bundled, on-disk or data: mask (the completion runs before load returns).
    AstryxIconCache.load(context, next, assetScale) { entry ->
      if (generation != mine) return@load
      if (entry == null) {
        setImageDrawable(null)
      } else {
        // The bitmap's pixels are at the asset's scale; FIT_CENTER sizes it to the view, so the density only needs to
        // keep the drawable's reported size in step with the device (no second scaling).
        val drawable = BitmapDrawable(resources, entry.bitmap)
        drawable.setTargetDensity((resources.displayMetrics.density * 160f).toInt())
        setImageDrawable(drawable)
      }
    }
  }

  public companion object {
    /**
     * Engine hook: makes the HTTP client remote masks load through (read once, at the first remote mask of the process).
     * React Native's package sets its OkHttp client provider; with none set, a plain client.
     */
    public var httpClientFactory: (() -> OkHttpClient)?
      get() = AstryxIconCache.httpClientFactory
      set(value) {
        AstryxIconCache.httpClientFactory = value
      }
  }
}

private const val TAG = "AstryxIcons"
private val remoteRefusalLogged = AtomicBoolean(false)
