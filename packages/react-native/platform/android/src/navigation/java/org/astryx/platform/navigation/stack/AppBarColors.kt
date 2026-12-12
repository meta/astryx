// Copyright (c) Meta Platforms, Inc. and affiliates.

// Lab code: not a support claim. The stack app bar's default colours in a Material context
// (AstryxScreenAppBar.recolor): what a bar built in that context starts with, read from the same styles Material's
// views read when they are created, so a light/dark change recolours the existing bar instead of building a new one.
package org.astryx.platform.navigation.stack

import android.content.Context
import android.content.res.ColorStateList
import android.graphics.drawable.ColorDrawable
import android.graphics.drawable.Drawable
import android.os.Build
import com.google.android.material.shape.MaterialShapeDrawable
import java.lang.ref.WeakReference
import java.util.WeakHashMap
import org.astryx.platform.navigation.NavigationTheme

internal object AppBarColors {
  /** Each base context's Material contexts by scheme, with the base's `uiMode` they were made in (main thread). */
  private val contexts = WeakHashMap<Context, HashMap<String, Pair<Int, WeakReference<Context>>>>()

  /**
   * [NavigationTheme.materialContext], shared by every bar recoloured over the same base context in the same scheme and
   * mode: a switch recolours every screen of every stack in one pass, and each new context builds its own theme (and, for
   * a forced scheme, its own resources). A new `uiMode` on the base makes a new one. Held weakly: the bars using it keep it.
   */
  fun materialContext(base: Context, scheme: String): Context {
    val uiMode = base.resources.configuration.uiMode
    val perBase = contexts.getOrPut(base) { HashMap() }
    perBase[scheme]?.let { (mode, ref) -> if (mode == uiMode) ref.get()?.let { return it } }
    return NavigationTheme.materialContext(base, scheme).also { perBase[scheme] = uiMode to WeakReference(it) }
  }

  /** AppBarLayout's container background and lift-on-scroll colour in a context. */
  class AppBarDefaults(val background: Drawable?, val restColor: Int?, val liftColor: ColorStateList?)

  /** CollapsingToolbarLayout's scrims and title colours in a context, for one of its styles. */
  class CollapsingDefaults(val contentScrim: Drawable?, val statusBarScrim: Drawable?, val expandedTitle: ColorStateList?, val collapsedTitle: ColorStateList?)

  fun appBarDefaults(context: Context): AppBarDefaults {
    val a = context.obtainStyledAttributes(null, com.google.android.material.R.styleable.AppBarLayout, com.google.android.material.R.attr.appBarLayoutStyle, com.google.android.material.R.style.Widget_Design_AppBarLayout)
    return try {
      val background = a.getDrawable(com.google.android.material.R.styleable.AppBarLayout_android_background)
      AppBarDefaults(background, colorOf(background), a.getColorStateList(com.google.android.material.R.styleable.AppBarLayout_liftOnScrollColor))
    } finally {
      a.recycle()
    }
  }

  fun collapsingDefaults(context: Context, styleAttr: Int): CollapsingDefaults {
    val a = context.obtainStyledAttributes(null, com.google.android.material.R.styleable.CollapsingToolbarLayout, styleAttr, com.google.android.material.R.style.Widget_Design_CollapsingToolbar)
    return try {
      CollapsingDefaults(
          a.getDrawable(com.google.android.material.R.styleable.CollapsingToolbarLayout_contentScrim),
          a.getDrawable(com.google.android.material.R.styleable.CollapsingToolbarLayout_statusBarScrim),
          a.getColorStateList(com.google.android.material.R.styleable.CollapsingToolbarLayout_expandedTitleTextColor),
          a.getColorStateList(com.google.android.material.R.styleable.CollapsingToolbarLayout_collapsedTitleTextColor),
      )
    } finally {
      a.recycle()
    }
  }

  /** A theme attribute's drawable in [context] (a press ripple), or null. */
  fun themeDrawable(context: Context, attr: Int): Drawable? {
    val a = context.obtainStyledAttributes(intArrayOf(attr))
    return try {
      a.getDrawable(0)
    } finally {
      a.recycle()
    }
  }

  /** The overflow menu's popup theme: the mode's full Material 3 theme, applied over the toolbar's own context. */
  fun popupTheme(night: Boolean): Int =
      if (night) com.google.android.material.R.style.Theme_Material3_Dark_NoActionBar else com.google.android.material.R.style.Theme_Material3_Light_NoActionBar

  private fun colorOf(drawable: Drawable?): Int? =
      when {
        drawable is ColorDrawable -> drawable.color
        drawable is MaterialShapeDrawable -> drawable.fillColor?.defaultColor
        Build.VERSION.SDK_INT >= 29 && drawable is android.graphics.drawable.ColorStateListDrawable -> drawable.colorStateList.defaultColor
        else -> null
      }

  /**
   * The bar's fill: at rest [rest]; lifted, Material's lift colour layered over it (MaterialColors.layer at full progress:
   * [lift] composited over [rest] by its alpha). Pure (ARGB ints).
   */
  fun liftedFill(rest: Int, lift: Int, lifted: Boolean): Int {
    if (!lifted) return rest
    val alpha = (lift ushr 24) and 0xff
    if (alpha == 0xff) return lift
    fun channel(shift: Int): Int {
      val over = (lift ushr shift) and 0xff
      val under = (rest ushr shift) and 0xff
      return (over * alpha + under * (255 - alpha) + 127) / 255
    }
    val outAlpha = alpha + ((rest ushr 24) and 0xff) * (255 - alpha) / 255
    return (outAlpha shl 24) or (channel(16) shl 16) or (channel(8) shl 8) or channel(0)
  }
}
