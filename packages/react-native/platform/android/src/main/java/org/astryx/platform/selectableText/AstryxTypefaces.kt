// Copyright (c) Meta Platforms, Inc. and affiliates.

// The selectable text's faces, free of any engine: a run's family, CSS weight and style become a Typeface through the
// engine's resolver (React Native's: ReactTypefaceUtils, AstryxSelectableTextManager.kt), or through the platform's
// (AstryxTypefaces) when the engine gives none.
package org.astryx.platform.selectableText

import android.content.res.AssetManager
import android.graphics.Typeface
import android.os.Build

/** Public: how a run's family (null: the default face), CSS weight (`normal`, `bold`, `100`…`900`) and style (`italic`) become a Typeface; an engine passes its own to AstryxSelectableText.typefaces. */
public fun interface AstryxTypefaceResolver {
  public fun resolve(family: String?, weight: String?, style: String?, assets: AssetManager): Typeface
}

/**
 * Public: the platform's faces, the resolver AstryxSelectableText uses without an engine's: the named system family (or
 * the default), at the CSS weight (Typeface.create with a weight on API 28+, bold at 600 and above before) and style.
 */
public object AstryxTypefaces : AstryxTypefaceResolver {
  override fun resolve(family: String?, weight: String?, style: String?, assets: AssetManager): Typeface {
    val italic = style == "italic"
    val numeric = when (weight) {
      null, "", "normal" -> 400
      "bold" -> 700
      else -> weight.toIntOrNull()?.coerceIn(1, 1000) ?: 400
    }
    val base = if (family.isNullOrEmpty()) Typeface.DEFAULT else Typeface.create(family, Typeface.NORMAL)
    return if (Build.VERSION.SDK_INT >= 28) {
      Typeface.create(base, numeric, italic)
    } else {
      val bold = numeric >= 600
      Typeface.create(base, (if (bold) Typeface.BOLD else 0) or (if (italic) Typeface.ITALIC else 0))
    }
  }
}
