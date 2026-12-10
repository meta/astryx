// Copyright (c) Meta Platforms, Inc. and affiliates.

package org.astryx.platform.controls

import android.content.Context
import com.facebook.react.bridge.ColorPropConverter
import com.facebook.react.bridge.ReadableMap
import com.facebook.react.bridge.ReadableType
import org.astryx.platform.seam.AstryxSeamColor

/**
 * The `appearance` prop (README, "Appearance across the bridge"): the Astryx mode, the theme's name, its element radius
 * and the accent, the one token colour that crosses. Null when it carries no mode: the view keeps its legacy `dark`
 * and `tint` props (an older JavaScript).
 */
internal data class NativeAppearance(val dark: Boolean, val themeName: String, val accent: Int?, val radius: Float) {
  companion object {
    fun from(map: ReadableMap?, context: Context): NativeAppearance? {
      if (map == null) return null
      val scheme = if (map.hasKey("colorScheme") && !map.isNull("colorScheme")) map.getString("colorScheme") ?: "" else ""
      if (scheme.isEmpty()) return null
      val accent =
          if (!map.hasKey("accent") || map.isNull("accent")) null
          else
              when (map.getType("accent")) {
                ReadableType.Number -> map.getDouble("accent").toLong().toInt()
                ReadableType.Map -> ColorPropConverter.getColor(map.getMap("accent"), context)
                else -> null
              }
      val themeName = if (map.hasKey("themeName") && !map.isNull("themeName")) map.getString("themeName") ?: "" else ""
      val radius = if (map.hasKey("radius") && !map.isNull("radius")) map.getDouble("radius").toFloat() else 0f
      return NativeAppearance(scheme == "dark", themeName, accent, radius)
    }

    /**
     * The prop as the seam's appearance record: the fields as given (an empty mode included), the accent as 0xRRGGBBAA bits
     * (AstryxSeamColor). Null when the prop is absent.
     */
    fun seamRecord(map: ReadableMap?, context: Context): Record? {
      if (map == null) return null
      val scheme = if (map.hasKey("colorScheme") && !map.isNull("colorScheme")) map.getString("colorScheme") else null
      val accent =
          if (!map.hasKey("accent") || map.isNull("accent")) null
          else
              when (map.getType("accent")) {
                ReadableType.Number -> map.getDouble("accent").toLong().toInt()
                ReadableType.Map -> ColorPropConverter.getColor(map.getMap("accent"), context)
                else -> null
              }
      val themeName = if (map.hasKey("themeName") && !map.isNull("themeName")) map.getString("themeName") else null
      val radius = if (map.hasKey("radius") && !map.isNull("radius")) map.getDouble("radius") else 0.0
      return Record(scheme, themeName, accent?.let { AstryxSeamColor.fromArgb(it) }, radius)
    }

    /** The appearance of a seam record's fields (the accent as 0xRRGGBBAA bits); null when it carries no mode. */
    fun from(colorScheme: String?, themeName: String?, accent: Int?, radius: Double): NativeAppearance? {
      val scheme = colorScheme ?: ""
      if (scheme.isEmpty()) return null
      return NativeAppearance(scheme == "dark", themeName ?: "", accent?.let { AstryxSeamColor.toArgb(it) }, radius.toFloat())
    }
  }

  /** The appearance prop's fields as the seam carries them (every control's `<Name>SeamAppearance` has this shape). */
  internal data class Record(val colorScheme: String?, val themeName: String?, val accent: Int?, val radius: Double)
}
