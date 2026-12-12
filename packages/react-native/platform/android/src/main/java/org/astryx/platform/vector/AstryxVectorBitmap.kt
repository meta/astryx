// Copyright (c) Meta Platforms, Inc. and affiliates.

// Lab code: not a support claim. A `VectorScene` drawn into a bitmap, for native surfaces that take a bitmap rather
// than a view: the navigation hosts' bar icons (a built-in icon's glyph as the Material bar's mask; vector icons
// replace the PNG masks, DECISIONS). One drawer: the scene goes through the same AstryxVectorScene reader and
// AstryxVectorView drawing as the `NativeVectorView` the library's `Icon` shows, offscreen, so a glyph in a bar and the
// same glyph in content match.
package org.astryx.platform.vector

import android.content.Context
import android.content.ContextWrapper
import android.graphics.Bitmap
import android.graphics.Canvas
import android.view.View

internal object AstryxVectorBitmap {
  /**
   * [sceneJson] drawn into a new ARGB bitmap [sizePx] square (the scene's `fit` places its box in that square, as the
   * view would), or null when the scene does not read, is empty, or the size is not positive. The drawing runs on the
   * caller's thread (UI thread: the offscreen view is measured and laid out here); the scene's own colours are kept — a
   * host that tints the result treats it as a mask (`Drawable.setTint` recolours what was drawn, whatever its colour).
   */
  fun render(context: Context, sceneJson: String, sizePx: Int): Bitmap? {
    if (sizePx <= 0) return null
    val scene = (AstryxVectorScene.read(sceneJson) as? AstryxVectorScene.Result.Ok)?.scene ?: return null
    if (scene.shapes.isEmpty()) return null
    // A plain wrapper, not a ReactContext: the offscreen view has no React tag, so it must emit no event (and it would
    // have none to emit: the scene was read above).
    val view = AstryxVectorView(ContextWrapper(context))
    view.setScene(sceneJson)
    val spec = View.MeasureSpec.makeMeasureSpec(sizePx, View.MeasureSpec.EXACTLY)
    view.measure(spec, spec)
    view.layout(0, 0, sizePx, sizePx)
    val bitmap = Bitmap.createBitmap(sizePx, sizePx, Bitmap.Config.ARGB_8888)
    view.draw(Canvas(bitmap))
    return bitmap
  }
}
