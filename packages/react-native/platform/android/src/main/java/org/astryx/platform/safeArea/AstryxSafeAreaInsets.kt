// Copyright (c) Meta Platforms, Inc. and affiliates.

// Lab code: not a support claim. The safe-area arithmetic shared by the provider, the safe-area view and the module:
// pure functions over pixels (the JVM tests in src/test cover them), plus the window-insets read.
package org.astryx.platform.safeArea

import android.view.View
import androidx.core.graphics.Insets
import androidx.core.view.ViewCompat
import androidx.core.view.WindowInsetsCompat
import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.WritableMap
import com.facebook.react.uimanager.PixelUtil
import kotlin.math.max
import kotlin.math.min

/** Insets in one unit (pixels or dp, as the caller says). */
internal data class SafeAreaEdges(val top: Float, val right: Float, val bottom: Float, val left: Float) {
  /** In dp, from pixels. */
  fun toDp(): SafeAreaEdges = SafeAreaEdges(PixelUtil.toDIPFromPixel(top), PixelUtil.toDIPFromPixel(right), PixelUtil.toDIPFromPixel(bottom), PixelUtil.toDIPFromPixel(left))

  /** Whether any edge differs from [other] by more than [threshold]. */
  fun differsFrom(other: SafeAreaEdges?, threshold: Float): Boolean =
      other == null || Math.abs(top - other.top) > threshold || Math.abs(right - other.right) > threshold || Math.abs(bottom - other.bottom) > threshold || Math.abs(left - other.left) > threshold

  fun toMap(): WritableMap = Arguments.createMap().apply { putDouble("top", top.toDouble()); putDouble("right", right.toDouble()); putDouble("bottom", bottom.toDouble()); putDouble("left", left.toDouble()) }

  companion object {
    val ZERO = SafeAreaEdges(0f, 0f, 0f, 0f)
  }
}

/** A frame in one unit. */
internal data class SafeAreaFrame(val x: Float, val y: Float, val width: Float, val height: Float) {
  fun toDp(): SafeAreaFrame = SafeAreaFrame(PixelUtil.toDIPFromPixel(x), PixelUtil.toDIPFromPixel(y), PixelUtil.toDIPFromPixel(width), PixelUtil.toDIPFromPixel(height))

  fun toMap(): WritableMap = Arguments.createMap().apply { putDouble("x", x.toDouble()); putDouble("y", y.toDouble()); putDouble("width", width.toDouble()); putDouble("height", height.toDouble()) }
}

internal object SafeAreaMath {
  /**
   * The part of a window's insets that falls inside a view: each window inset less the view's distance from that window
   * edge, clamped to [0, the view's extent on that axis]. A full-window view gets the window's insets; a view below the
   * status bar gets no top inset.
   */
  fun insetsWithin(window: SafeAreaEdges, windowWidth: Float, windowHeight: Float, frame: SafeAreaFrame): SafeAreaEdges {
    val clampV = { value: Float -> min(max(0f, value), max(0f, frame.height)) }
    val clampH = { value: Float -> min(max(0f, value), max(0f, frame.width)) }
    return SafeAreaEdges(
        top = clampV(window.top - frame.y),
        right = clampH(window.right - (windowWidth - (frame.x + frame.width))),
        bottom = clampV(window.bottom - (windowHeight - (frame.y + frame.height))),
        left = clampH(window.left - frame.x),
    )
  }

  /** Each edge's larger value (an ancestor may lower the insets it dispatches without making that area safe). */
  fun max(a: SafeAreaEdges, b: SafeAreaEdges?): SafeAreaEdges = if (b == null) a else SafeAreaEdges(max(a.top, b.top), max(a.right, b.right), max(a.bottom, b.bottom), max(a.left, b.left))
}

/** The window side: what the safe area excludes, and reading it (an object, not top-level functions, on purpose). */
internal object SafeAreaWindow {
  /** The system bars and the display cutout. The keyboard (IME) is not part of the safe area. */
  val TYPES: Int = WindowInsetsCompat.Type.systemBars() or WindowInsetsCompat.Type.displayCutout()

  fun edges(insets: Insets): SafeAreaEdges = SafeAreaEdges(insets.top.toFloat(), insets.right.toFloat(), insets.bottom.toFloat(), insets.left.toFloat())

  /** The window's safe-area insets in pixels (the root insets of [view]'s window), or null before the view is attached. */
  fun insets(view: View): SafeAreaEdges? = ViewCompat.getRootWindowInsets(view)?.getInsets(TYPES)?.let { edges(it) }

  /** The safe-area part of dispatched insets, in pixels. */
  fun insets(insets: WindowInsetsCompat): SafeAreaEdges = edges(insets.getInsets(TYPES))
}
