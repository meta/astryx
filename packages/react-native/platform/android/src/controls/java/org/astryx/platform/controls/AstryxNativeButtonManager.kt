// Copyright (c) Meta Platforms, Inc. and affiliates.

// Lab code: not a support claim. The native Button for the library's presentation seam on Android: a Material 3
// MaterialButton
// (Material Components 1.14), styled in code from the Astryx props so one view can change variant without being
// recreated.
//
// - Variant → Material 3 button type: primary filled (accent container, contrasting label); secondary filled tonal (an
//   accent-tinted container, accent label); ghost text (no container, accent label); destructive filled in the
//   theme's error colour (Material has no destructive role). `buttonStyle: glass` (a floating Button) becomes an
//   elevated button (Material's floating emphasis; Android has no Liquid Glass). The outlined type is not used.
// - Colours come from the theme's accent (`tint`, its label `tintForeground`), not a Material dynamic scheme: tonal containers blend the accent
//   over the light or dark surface (`dark`). Disabled follows Material's rule: container on-surface at 12%, label at 38%.
// - Shape: the appearance's `radius` (the theme's element radius; README "Theme tokens that reach the native views") is
//   the standard button's corner radius (ControlShape: 0 keeps Material's shape, an elevated button keeps it too, capped
//   at half the height).
// - Size → height and label: sm 32dp/12sp, md 40dp/14sp, lg 48dp/16sp.
// - Loading: Material's indeterminate circular drawable as the button icon; presses still arrive and the library ignores
//   them while busy. No icon otherwise (the theme's masks are not reachable natively; README gap).
// - Touch: Android's own click handling (a release inside the view; a scroll view's intercept cancels it), plus the
//   ripple. Accessibility: the standard view props from the library (content description, role, state).
// - Size: the measured wrap-content size is reported through onIntrinsicSize (dp) whenever the content changes; sizes
//   are cached process-wide by label, size, loading state and configuration.
// - Updates: each part (text, enabled, colours, elevation, metrics, shape, icon) is re-applied only when its inputs
//   changed since the last update (a re-render that changes nothing rebuilds and measures nothing; NativeButtonUpdates).
package org.astryx.platform.controls

import android.content.res.ColorStateList
import android.graphics.Color
import android.util.TypedValue
import android.view.ContextThemeWrapper
import androidx.core.graphics.ColorUtils
import com.facebook.react.bridge.ReadableMap
import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.WritableMap
import com.facebook.react.module.annotations.ReactModule
import com.facebook.react.uimanager.PixelUtil
import com.facebook.react.uimanager.SimpleViewManager
import com.facebook.react.uimanager.ThemedReactContext
import com.facebook.react.uimanager.UIManagerHelper
import com.facebook.react.uimanager.ViewManagerDelegate
import com.facebook.react.uimanager.events.Event
import com.facebook.react.viewmanagers.AstryxNativeButtonManagerDelegate
import com.facebook.react.viewmanagers.AstryxNativeButtonManagerInterface
import com.google.android.material.button.MaterialButton
import org.astryx.platform.DetachedTextView
import org.astryx.platform.seam.AstryxNativeButtonEvents
import org.astryx.platform.seam.AstryxNativeButtonHost
import org.astryx.platform.seam.AstryxNativeButtonSeamAppearance
import org.astryx.platform.seam.AstryxNativeButtonSeamButtonStyle
import org.astryx.platform.seam.AstryxNativeButtonSeamSize
import org.astryx.platform.seam.AstryxNativeButtonSeamVariant
import org.astryx.platform.seam.AstryxSeamColor
import com.google.android.material.progressindicator.CircularProgressIndicatorSpec
import com.google.android.material.progressindicator.IndeterminateDrawable

/** Public: the view `AstryxNativeButtonManager` creates; its type is in that manager's public signature (React Native's component contract, not a host API). */
public class AstryxNativeButtonView(private val reactContext: ThemedReactContext) :
    MaterialButton(ContextThemeWrapper(reactContext, com.google.android.material.R.style.Theme_Material3_DayNight_NoActionBar)) {
  internal var title: String = ""
  internal var variant: String = "secondary"
  internal var size: String = "md"
  internal var buttonStyle: String = "standard"
  internal var loading = false
  internal var enabledProp = true
  internal var tint: Int = Color.rgb(0x0A, 0x66, 0xFF)
  internal var tintForeground: Int? = null
  internal var destructiveTint: Int = Color.rgb(0xC4, 0x2B, 0x1C)
  internal var dark = false
  // The legacy props and `appearance` (which wins when it carries a mode); resolved into `tint`/`dark` per transaction.
  internal var legacyTint: Int = Color.rgb(0x0A, 0x66, 0xFF)
  internal var legacyDark = false
  internal var appearance: NativeAppearance? = null

  internal fun resolveAppearance() {
    tint = appearance?.accent ?: legacyTint
    dark = appearance?.dark ?: legacyDark
  }
  private var pressCount = 0
  /** Material's own shape for this button, kept so a theme radius that goes away restores it. */
  private val defaultShape = shapeAppearanceModel

  // Fabric owns this view's frame; a text or icon change still needs the button laid out again inside it. Null while the
  // superclass constructor runs (it requests layout before this class's properties exist).
  private var relayout: Runnable? = null

  init {
    relayout = Runnable {
      measure(MeasureSpec.makeMeasureSpec(width, MeasureSpec.EXACTLY), MeasureSpec.makeMeasureSpec(height, MeasureSpec.EXACTLY))
      layout(left, top, right, bottom)
    }
    isAllCaps = false
    insetTop = 0
    insetBottom = 0
    setOnClickListener {
      pressCount += 1
      host.eventSink?.onNativePress(pressCount)
    }
  }

  /**
   * The engine-neutral seam (org.astryx.platform.seam): every prop is a typed member that writes this view's state, and
   * `didUpdateProps` applies the changed parts once per update. React Native's manager and any other engine write
   * through it; the view sends its events to `eventSink`.
   */
  internal val host: AstryxNativeButtonHost =
      object : AstryxNativeButtonHost {
        override var title: String?
          get() = this@AstryxNativeButtonView.title
          set(value) {
            this@AstryxNativeButtonView.title = value ?: ""
          }

        override var variant: AstryxNativeButtonSeamVariant
          get() = AstryxNativeButtonSeamVariant.fromWire(this@AstryxNativeButtonView.variant)
          set(value) {
            this@AstryxNativeButtonView.variant = value.wire
          }

        override var size: AstryxNativeButtonSeamSize
          get() = AstryxNativeButtonSeamSize.fromWire(this@AstryxNativeButtonView.size)
          set(value) {
            this@AstryxNativeButtonView.size = value.wire
          }

        override var buttonStyle: AstryxNativeButtonSeamButtonStyle
          get() = AstryxNativeButtonSeamButtonStyle.fromWire(this@AstryxNativeButtonView.buttonStyle)
          set(value) {
            this@AstryxNativeButtonView.buttonStyle = value.wire
          }

        // Android draws no SF Symbol; the icon is a README gap.
        override var systemImage: String? = null

        override var loading: Boolean
          get() = this@AstryxNativeButtonView.loading
          set(value) {
            this@AstryxNativeButtonView.loading = value
          }

        override var enabledProp: Boolean
          get() = this@AstryxNativeButtonView.enabledProp
          set(value) {
            this@AstryxNativeButtonView.enabledProp = value
          }

        override var appearance: AstryxNativeButtonSeamAppearance? = null
          set(value) {
            field = value
            this@AstryxNativeButtonView.appearance = value?.let { NativeAppearance.from(it.colorScheme, it.themeName, it.accent, it.radius) }
          }

        override var tint: Int? = null
          set(value) {
            field = value
            if (value != null) legacyTint = AstryxSeamColor.toArgb(value)
          }

        override var tintForeground: Int? = null
          set(value) {
            field = value
            this@AstryxNativeButtonView.tintForeground = value?.let { AstryxSeamColor.toArgb(it) }
          }

        override var destructiveTint: Int? = null
          set(value) {
            field = value
            if (value != null) this@AstryxNativeButtonView.destructiveTint = AstryxSeamColor.toArgb(value)
          }

        override var dark: Boolean
          get() = legacyDark
          set(value) {
            legacyDark = value
          }

        // Android's click handling decides; the slop is the iOS button's.
        override var pressSlop: Double = 0.0

        // iOS-only accessibility props: the MaterialButton is the host view itself, so React Native's own handling of
        // accessible, accessibilityState, accessibilityValue and accessibilityLanguage applies on Android.
        override var axLabel: String? = null
        override var axHint: String? = null
        override var axLink: Boolean = false
        override var axBusy: Boolean = false
        override var axAccessible: Boolean = true
        override var axSelected: Boolean = false
        override var axValue: String? = null
        override var axLanguage: String? = null

        override var eventSink: AstryxNativeButtonEvents? = null

        override fun didUpdateProps() {
          this@AstryxNativeButtonView.resolveAppearance()
          this@AstryxNativeButtonView.apply()
        }
      }

  /** The events sink React Native's manager installs: each event becomes the component's direct event. */
  internal inner class ReactEvents : AstryxNativeButtonEvents {
    override fun onNativePress(count: Int) = dispatch(NativePressEvent(reactContext.surfaceId, id, count))

    override fun onIntrinsicSize(width: Double, height: Double) = dispatch(IntrinsicSizeEvent(reactContext.surfaceId, id, width, height))
  }

  private fun dp(value: Float): Int = PixelUtil.toPixelFromDIP(value).toInt()

  /** The inputs of this transaction's props and the current configuration. */
  internal fun inputs(): NativeButtonInputs {
    val configuration = resources.configuration
    return NativeButtonInputs(
        title = title,
        variant = variant,
        size = size,
        buttonStyle = buttonStyle,
        loading = loading,
        enabled = enabledProp,
        tint = tint,
        tintForeground = tintForeground,
        destructiveTint = destructiveTint,
        dark = dark,
        radius = appearance?.radius ?: 0f,
        fontScale = configuration.fontScale,
        densityDpi = configuration.densityDpi,
        locales = configuration.locales.toLanguageTags(),
    )
  }

  private val updater = NativeButtonUpdater()
  private val target =
      object : NativeButtonTarget {
        override fun applyPart(part: NativeButtonPart, inputs: NativeButtonInputs) = applyPart(part)

        override fun measureFittingSize(): Pair<Float, Float> {
          val unspecified = MeasureSpec.makeMeasureSpec(0, MeasureSpec.UNSPECIFIED)
          measure(unspecified, unspecified)
          return Pair(PixelUtil.toDIPFromPixel(measuredWidth.toFloat()), PixelUtil.toDIPFromPixel(measuredHeight.toFloat()))
        }

        override fun reportFittingSize(size: Pair<Float, Float>) {
          host.eventSink?.onIntrinsicSize(size.first.toDouble(), size.second.toDouble())
        }
      }

  // Props arrive on every re-render of the JS Button (a parent's update re-sends them even when nothing changed). Only the
  // parts whose inputs changed are re-applied, and the fitting size is measured only when the label, size, loading state
  // or configuration changed and no button measured the same before (NativeButtonUpdates).
  // A button in a clipped list row can be laid out and measured while unparented (no layout params); setting its text
  // then threw in TextView's relayout check, so it gets the params a parent would give first (DetachedTextView).
  internal fun apply() {
    DetachedTextView.ensureLayoutParams(this)
    updater.update(inputs(), target)
  }

  /** The container and label colours of the current props. */
  private fun colours(): Pair<Int, Int> {
    val surface = if (dark) Color.rgb(0x1C, 0x1B, 0x1F) else Color.WHITE
    val accent = if (variant == "destructive") destructiveTint else tint
    val contrasting = if (ColorUtils.calculateLuminance(accent) > 0.5) Color.BLACK else Color.WHITE
    val onAccent = if (variant == "primary") tintForeground ?: contrasting else contrasting
    val elevated = buttonStyle == "glass"
    return when {
      variant == "primary" || variant == "destructive" -> accent to onAccent
      elevated -> ColorUtils.blendARGB(surface, accent, 0.08f) to accent
      variant == "secondary" -> ColorUtils.blendARGB(surface, accent, if (dark) 0.30f else 0.16f) to accent
      else -> Color.TRANSPARENT to accent
    }
  }

  /** Height (dp), text size (sp) and horizontal padding (dp) of the current size. */
  private fun metrics(): Triple<Float, Float, Float> =
      when (size) {
        "sm" -> Triple(32f, 12f, 12f)
        "lg" -> Triple(48f, 16f, 24f)
        else -> Triple(40f, 14f, 16f)
      }

  private fun applyPart(part: NativeButtonPart) {
    val elevated = buttonStyle == "glass"
    when (part) {
      NativeButtonPart.TEXT -> text = title
      NativeButtonPart.ENABLED -> isEnabled = enabledProp
      NativeButtonPart.COLOURS -> {
        val onSurface = if (dark) Color.rgb(0xE6, 0xE1, 0xE5) else Color.rgb(0x1C, 0x1B, 0x1F)
        val (container, label) = colours()
        val disabled = intArrayOf(-android.R.attr.state_enabled)
        val states = arrayOf(disabled, intArrayOf())
        val disabledContainer = if (container == Color.TRANSPARENT) Color.TRANSPARENT else ColorUtils.setAlphaComponent(onSurface, 31)
        backgroundTintList = ColorStateList(states, intArrayOf(disabledContainer, container))
        val labels = ColorStateList(states, intArrayOf(ColorUtils.setAlphaComponent(onSurface, 97), label))
        setTextColor(labels)
        iconTint = labels
        rippleColor = ColorStateList.valueOf(ColorUtils.setAlphaComponent(label, 41))
        strokeWidth = 0
      }
      NativeButtonPart.ELEVATION -> elevation = if (elevated && enabledProp) PixelUtil.toPixelFromDIP(3f) else 0f
      NativeButtonPart.METRICS -> {
        val (height, textSp, padding) = metrics()
        minHeight = dp(height)
        minimumHeight = dp(height)
        minWidth = 0
        minimumWidth = 0
        setTextSize(TypedValue.COMPLEX_UNIT_SP, textSp)
        setPaddingRelative(dp(padding), 0, dp(padding), 0)
      }
      NativeButtonPart.SHAPE -> {
        val radiusDp = ControlShape.buttonCornerRadiusDp(appearance?.radius ?: 0f, elevated, metrics().first)
        if (radiusDp > 0f) cornerRadius = dp(radiusDp)
        else if (shapeAppearanceModel != defaultShape) shapeAppearanceModel = defaultShape
      }
      NativeButtonPart.ICON -> {
        icon =
            if (loading) {
              val label = colours().second
              val spec = CircularProgressIndicatorSpec(context, null).apply {
                indicatorSize = dp(metrics().second + 2f)
                trackThickness = dp(2f)
                indicatorInset = 0
                indicatorColors = intArrayOf(label)
              }
              IndeterminateDrawable.createCircularDrawable(context, spec)
            } else {
              null
            }
        iconGravity = ICON_GRAVITY_TEXT_START
        iconPadding = dp(8f)
      }
    }
  }

  // Events carry the surface id of the ThemedReactContext the manager created this view with. The view's own context is a
  // Material ContextThemeWrapper, so UIManagerHelper.getSurfaceId(view) finds no surface and logs a soft exception
  // ("does not have SurfaceId") on every event, the first intrinsic size report on mount included.
  private fun dispatch(event: Event<*>) {
    UIManagerHelper.getEventDispatcher(reactContext)?.dispatchEvent(event)
  }

  override fun requestLayout() {
    super.requestLayout()
    relayout?.let { post(it) }
  }

  private class NativePressEvent(surfaceId: Int, viewId: Int, private val count: Int) : Event<NativePressEvent>(surfaceId, viewId) {
    override fun getEventName(): String = "topNativePress"
    override fun getEventData(): WritableMap = Arguments.createMap().apply { putInt("count", count) }
  }

  private class IntrinsicSizeEvent(surfaceId: Int, viewId: Int, private val width: Double, private val height: Double) :
      Event<IntrinsicSizeEvent>(surfaceId, viewId) {
    override fun getEventName(): String = "topIntrinsicSize"
    override fun getEventData(): WritableMap =
        Arguments.createMap().apply {
          putDouble("width", width)
          putDouble("height", height)
        }
  }
}

/** Public: the view manager of the native component `AstryxNativeButton`, created by name through the package; its contract is the component spec. */
@ReactModule(name = AstryxNativeButtonManager.NAME)
public class AstryxNativeButtonManager : SimpleViewManager<AstryxNativeButtonView>(), AstryxNativeButtonManagerInterface<AstryxNativeButtonView> {
  private val delegate: ViewManagerDelegate<AstryxNativeButtonView> = AstryxNativeButtonManagerDelegate(this)

  override fun getDelegate(): ViewManagerDelegate<AstryxNativeButtonView> = delegate

  override fun getName(): String = NAME

  override fun createViewInstance(reactContext: ThemedReactContext): AstryxNativeButtonView =
      AstryxNativeButtonView(reactContext).also { it.host.eventSink = it.ReactEvents() }

  // React Native sends the changed props through the setters below; each writes its seam member, and the update ends with
  // the seam's didUpdateProps (the button applies its changed parts there).
  override fun onAfterUpdateTransaction(view: AstryxNativeButtonView) {
    super.onAfterUpdateTransaction(view)
    view.host.didUpdateProps()
  }

  override fun getExportedCustomDirectEventTypeConstants(): MutableMap<String, Any> =
      mutableMapOf(
          "topNativePress" to mapOf("registrationName" to "onNativePress"),
          "topIntrinsicSize" to mapOf("registrationName" to "onIntrinsicSize"),
      )

  override fun setTitle(view: AstryxNativeButtonView, value: String?) {
    view.host.title = value
  }

  override fun setVariant(view: AstryxNativeButtonView, value: String?) {
    view.host.variant = AstryxNativeButtonSeamVariant.fromWire(value ?: "secondary")
  }

  override fun setSize(view: AstryxNativeButtonView, value: String?) {
    view.host.size = AstryxNativeButtonSeamSize.fromWire(value ?: "md")
  }

  override fun setButtonStyle(view: AstryxNativeButtonView, value: String?) {
    view.host.buttonStyle = AstryxNativeButtonSeamButtonStyle.fromWire(value ?: "standard")
  }

  override fun setSystemImage(view: AstryxNativeButtonView, value: String?) {
    view.host.systemImage = value
  }

  override fun setLoading(view: AstryxNativeButtonView, value: Boolean) {
    view.host.loading = value
  }

  override fun setEnabled(view: AstryxNativeButtonView, value: Boolean) {
    view.host.enabledProp = value
  }

  // Colours keep their resolved Android colour path (a PlatformColor or resource resolves here); the seam's 0xRRGGBBAA
  // members write the same fields for an engine that sends bits.
  override fun setTint(view: AstryxNativeButtonView, value: Int?) {
    if (value != null) view.legacyTint = value
  }

  override fun setTintForeground(view: AstryxNativeButtonView, value: Int?) {
    view.tintForeground = value
  }

  override fun setDestructiveTint(view: AstryxNativeButtonView, value: Int?) {
    if (value != null) view.destructiveTint = value
  }

  override fun setDark(view: AstryxNativeButtonView, value: Boolean) {
    view.host.dark = value
  }

  override fun setAppearance(view: AstryxNativeButtonView, value: ReadableMap?) {
    view.host.appearance = NativeAppearance.seamRecord(value, view.context)?.let {
      AstryxNativeButtonSeamAppearance(it.colorScheme, it.themeName, it.accent, it.radius)
    }
  }

  override fun setPressSlop(view: AstryxNativeButtonView, value: Float) {
    view.host.pressSlop = value.toDouble()
  }

  override fun setAxLabel(view: AstryxNativeButtonView, value: String?) {
    view.host.axLabel = value
  }

  override fun setAxHint(view: AstryxNativeButtonView, value: String?) {
    view.host.axHint = value
  }

  override fun setAxLink(view: AstryxNativeButtonView, value: Boolean) {
    view.host.axLink = value
  }

  override fun setAxBusy(view: AstryxNativeButtonView, value: Boolean) {
    view.host.axBusy = value
  }

  override fun setAxAccessible(view: AstryxNativeButtonView, value: Boolean) {
    view.host.axAccessible = value
  }

  override fun setAxSelected(view: AstryxNativeButtonView, value: Boolean) {
    view.host.axSelected = value
  }

  override fun setAxValue(view: AstryxNativeButtonView, value: String?) {
    view.host.axValue = value
  }

  override fun setAxLanguage(view: AstryxNativeButtonView, value: String?) {
    view.host.axLanguage = value
  }

  internal companion object {
    const val NAME = "AstryxNativeButton"
  }
}

