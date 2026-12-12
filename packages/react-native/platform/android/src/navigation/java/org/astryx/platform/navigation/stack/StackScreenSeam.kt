// Copyright (c) Meta Platforms, Inc. and affiliates.

// Lab code: not a support claim. The stack screen's record props (its native seam, AstryxStackScreenHost) to and from
// what the Android screen uses: the view manager reads React Native's objects into the records, the screen turns the
// records into its bar items and title styles. The rules are the ones BarItemData.of and TitleStyle.of apply to the
// objects.
package org.astryx.platform.navigation.stack

import org.astryx.platform.seam.AstryxSeamColor
import org.astryx.platform.seam.AstryxStackScreenSeamStackBarItem
import org.astryx.platform.seam.AstryxStackScreenSeamStackBarItemIcon
import org.astryx.platform.seam.AstryxStackScreenSeamStackTitleStyle

/** A bar item object (a ReadableMap converted to a Map) as its record; null without an `id`. */
internal fun barItemRecordOf(map: Map<String, Any?>): AstryxStackScreenSeamStackBarItem? {
  val id = map["id"] as? String ?: return null
  @Suppress("UNCHECKED_CAST") val icon = map["icon"] as? Map<String, Any?>
  return AstryxStackScreenSeamStackBarItem(
      idField = id,
      kind = map["kind"] as? String,
      title = map["title"] as? String,
      subtitle = map["subtitle"] as? String,
      icon =
          icon?.let {
            AstryxStackScreenSeamStackBarItemIcon(
                sf = it["sf"] as? String, glyph = it["glyph"] as? String, image = it["image"] as? String, scene = it["scene"] as? String)
          },
      accessibilityLabel = map["accessibilityLabel"] as? String,
      accessibilityHint = map["accessibilityHint"] as? String,
      prominent = map["prominent"] as? Boolean ?: false,
      badge = map["badge"] as? String,
      badgeIndicator = map["badgeIndicator"] as? Boolean ?: false,
      badgeLabel = map["badgeLabel"] as? String,
      selected = map["selected"] as? Boolean ?: false,
      disabled = map["disabled"] as? Boolean ?: false,
      hidden = map["hidden"] as? Boolean ?: false,
      sharesBackground = map["sharesBackground"] as? Boolean ?: false,
      hidesSharedBackground = map["hidesSharedBackground"] as? Boolean ?: false,
      menu = map["menu"] as? String,
      axis = map["axis"] as? String,
      visibilityPriority = map["visibilityPriority"] as? String,
  )
}

/** The bar item the app bar shows for a record (`kind` defaults to a button; empty scene, hint and badge are absent). */
internal fun barItemDataOf(item: AstryxStackScreenSeamStackBarItem): BarItemData =
    BarItemData(
        id = item.idField,
        kind = item.kind ?: "button",
        title = item.title,
        iconSf = item.icon?.sf,
        iconGlyph = item.icon?.glyph,
        iconImage = item.icon?.image,
        iconScene = item.icon?.scene?.takeIf { it.isNotEmpty() },
        accessibilityLabel = item.accessibilityLabel,
        accessibilityHint = item.accessibilityHint?.takeIf { it.isNotEmpty() },
        prominent = item.prominent,
        badge = item.badge?.takeIf { it.isNotEmpty() },
        badgeIndicator = item.badgeIndicator,
        badgeLabel = item.badgeLabel,
        selected = item.selected,
        disabled = item.disabled,
        hidden = item.hidden,
        menu = item.menu ?: "",
    )

/** A title style object as its record (`color`: the processed Android colour, as 0xRRGGBBAA). */
internal fun titleStyleRecordOf(map: Map<String, Any?>): AstryxStackScreenSeamStackTitleStyle =
    AstryxStackScreenSeamStackTitleStyle(
        fontFamily = map["fontFamily"] as? String,
        fontSize = (map["fontSize"] as? Number)?.toDouble() ?: 0.0,
        fontWeight = map["fontWeight"] as? String,
        color = (map["color"] as? Number)?.toInt()?.let { AstryxSeamColor.fromArgb(it) },
    )

/** The title style the app bar applies for a record (no size: the theme's; '' family or weight: the theme's). */
internal fun titleStyleOf(style: AstryxStackScreenSeamStackTitleStyle): TitleStyle =
    TitleStyle(
        fontFamily = style.fontFamily?.takeIf { it.isNotEmpty() },
        fontSize = style.fontSize.toFloat().takeIf { it > 0f },
        fontWeight = style.fontWeight?.let { TitleStyle.weightOf(it) },
        color = style.color?.let { AstryxSeamColor.toArgb(it) },
    )
