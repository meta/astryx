// Copyright (c) Meta Platforms, Inc. and affiliates.

// AstryxGlassView (Android): a plain view around its children. The twin of ios/material/AstryxGlassView.mm, which
// draws Liquid Glass (iOS 26+) or a blur material below; Android has no backdrop material (RenderEffect blurs a view's
// own content, not what is behind it) and Material 3 uses tonal surfaces, so the library paints the tonal fill and
// this view only lays out and draws its children. Every glass prop (variant, glassTint, interactive, cornerRadius,
// shape, materialized, animatesLayout, morphFrom, morphTo, progress, intensity, colorScheme) is accepted and has no
// effect here; every View prop works as on a View. Registered so the view name exists on both platforms (core is
// cross-platform): `isNativeGlassViewAvailable()` is true and a namespaced runtime may use it.
package org.astryx.platform.material

import android.content.Context
import com.facebook.react.module.annotations.ReactModule
import com.facebook.react.uimanager.ThemedReactContext
import com.facebook.react.views.view.ReactViewGroup
import com.facebook.react.views.view.ReactViewManager
import org.astryx.platform.seam.AstryxGlassViewHost
import org.astryx.platform.seam.AstryxGlassViewSeamColorScheme
import org.astryx.platform.seam.AstryxGlassViewSeamGlassShapeRect
import org.astryx.platform.seam.AstryxGlassViewSeamIntensity
import org.astryx.platform.seam.AstryxGlassViewSeamShape
import org.astryx.platform.seam.AstryxGlassViewSeamVariant

/**
 * The glass view on Android: a plain view group that adopts the seam's AstryxGlassViewHost. Every glass member is kept
 * and has no effect (Android has no backdrop material; the library paints the tonal fill), so React Native's manager
 * declares no setters for them and an engine that writes them changes nothing on screen either.
 */
internal class AstryxGlassView(context: Context) : ReactViewGroup(context), AstryxGlassViewHost {
  override var variant: AstryxGlassViewSeamVariant = AstryxGlassViewSeamVariant.fromWire("regular")
  override var glassTint: Int? = null
  override var interactive: Boolean = false
  override var cornerRadius: Double = 0.0
  override var shape: AstryxGlassViewSeamShape = AstryxGlassViewSeamShape.fromWire("rect")
  override var materialized: Boolean = true
  override var animatesLayout: Boolean = false
  override var morphFrom: AstryxGlassViewSeamGlassShapeRect? = null
  override var morphTo: AstryxGlassViewSeamGlassShapeRect? = null
  override var progress: Double = 0.0
  override var intensity: AstryxGlassViewSeamIntensity = AstryxGlassViewSeamIntensity.fromWire("regular")
  override var colorScheme: AstryxGlassViewSeamColorScheme = AstryxGlassViewSeamColorScheme.fromWire("unspecified")
}

/**
 * The view manager: a ReactViewManager (every View prop kept) under the glass view's name.
 *
 * Public: the view manager of the native component `AstryxGlassView`, created by name through the package; its contract is the component spec.
 */
@ReactModule(name = AstryxGlassViewManager.NAME)
public class AstryxGlassViewManager : ReactViewManager() {
  override fun getName(): String = NAME

  override fun createViewInstance(context: ThemedReactContext): ReactViewGroup = AstryxGlassView(context)

  internal companion object {
    const val NAME = "AstryxGlassView"
  }
}
