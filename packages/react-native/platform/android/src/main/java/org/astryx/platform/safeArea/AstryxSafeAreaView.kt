// Copyright (c) Meta Platforms, Inc. and affiliates.

// AstryxSafeAreaView (Android): the native half of `SafeAreaView`. As on iOS the padding is applied by the
// shared C++ shadow node (common/cpp/AstryxSafeArea), whose first state is the JavaScript context's insets
// (`initialInsets`); this view keeps the state equal to the nearest AstryxSafeAreaProviderView's insets (found by
// walking parents when attached, then its change callbacks) through the StateWrapper. Without a provider above it, it
// measures the window's insets within its own frame in padding mode, and within its parent's frame in margin mode (its
// own frame moves with the margins it applies, so measuring itself there would feed back into itself forever). Android's StateWrapper has no synchronous mode: a correction lands on the next
// commit, which the `initialInsets` seed keeps off the first frame.
package org.astryx.platform.safeArea

import android.content.Context
import androidx.core.view.ViewCompat
import com.facebook.react.bridge.Arguments
import com.facebook.react.uimanager.ReactStylesDiffMap
import com.facebook.react.uimanager.StateWrapper
import com.facebook.react.uimanager.ThemedReactContext
import com.facebook.react.uimanager.annotations.ReactProp
import com.facebook.react.views.view.ReactViewGroup
import com.facebook.react.views.view.ReactViewManager
import org.astryx.platform.seam.AstryxSafeAreaViewHost
import org.astryx.platform.seam.AstryxSafeAreaViewSeamEdges
import org.astryx.platform.seam.AstryxSafeAreaViewSeamInitialInsets
import org.astryx.platform.seam.AstryxSafeAreaViewSeamMode

/** Public: the view `AstryxSafeAreaViewManager` creates; its type is in that manager's public signature (React Native's component contract, not a host API). */
public class AstryxSafeAreaView(context: Context) : ReactViewGroup(context) {
  private var stateWrapper: StateWrapper? = null
  private var provider: AstryxSafeAreaProviderView? = null
  private val location = IntArray(2)

  /** `margin` mode (the prop): without a provider, measure the parent's frame. */
  internal var isMarginMode: Boolean = false
    set(value) {
      if (field == value) return
      field = value
      if (provider == null) sync()
    }

  /**
   * The engine-neutral seam (org.astryx.platform.seam). `mode` picks which view's insets are measured; the edges, the
   * first insets and the RTL swap are applied by the shared shadow node, so they are kept here for an engine and change
   * nothing in this view.
   */
  internal val host: AstryxSafeAreaViewHost =
      object : AstryxSafeAreaViewHost {
        override var mode: AstryxSafeAreaViewSeamMode
          get() = if (isMarginMode) AstryxSafeAreaViewSeamMode.MARGIN else AstryxSafeAreaViewSeamMode.PADDING
          set(value) {
            isMarginMode = value == AstryxSafeAreaViewSeamMode.MARGIN
          }

        override var edges: AstryxSafeAreaViewSeamEdges? = null
        override var initialInsets: AstryxSafeAreaViewSeamInitialInsets? = null
        override var isRTL: Boolean = false
        override var swapLeftAndRightInRTL: Boolean = false
      }

  init {
    // Without a provider the view measures the window itself: a new insets dispatch (navigation mode, rotation) must
    // re-read it, after the layout it causes.
    ViewCompat.setOnApplyWindowInsetsListener(this) { _, insets ->
      if (provider == null) post { sync() }
      insets
    }
  }

  internal fun setStateWrapper(wrapper: StateWrapper?) {
    stateWrapper = wrapper
    sync()
  }

  override fun onAttachedToWindow() {
    super.onAttachedToWindow()
    var parentView = parent
    var found: AstryxSafeAreaProviderView? = null
    while (parentView != null) {
      if (parentView is AstryxSafeAreaProviderView) {
        found = parentView
        break
      }
      parentView = parentView.parent
    }
    provider = found
    found?.addListener(this)
    if (found == null) ViewCompat.requestApplyInsets(this)
    sync()
  }

  override fun onDetachedFromWindow() {
    super.onDetachedFromWindow()
    provider?.removeListener(this)
    provider = null
  }

  override fun onLayout(changed: Boolean, left: Int, top: Int, right: Int, bottom: Int) {
    super.onLayout(changed, left, top, right, bottom)
    // Its own position matters only when it is its own provider.
    if (provider == null) sync()
  }

  internal fun providerDidChange() = sync()

  /**
   * The insets this view applies (dp): its provider's; with none, the window's insets within its own frame (padding) or
   * its parent's frame (margin).
   */
  private fun currentInsets(): SafeAreaEdges? {
    provider?.let { return it.insetsForViews() }
    val measured: android.view.View = if (isMarginMode) (parent as? android.view.View ?: this) else this
    if (!isAttachedToWindow || measured.width == 0 || measured.height == 0) return null
    val root = rootView ?: return null
    val window = SafeAreaWindow.insets(this) ?: return null
    measured.getLocationInWindow(location)
    return SafeAreaMath.insetsWithin(window, root.width.toFloat(), root.height.toFloat(), SafeAreaFrame(location[0].toFloat(), location[1].toFloat(), measured.width.toFloat(), measured.height.toFloat())).toDp()
  }

  private var sent: SafeAreaEdges? = null

  private fun sync() {
    val wrapper = stateWrapper ?: return
    if (!isAttachedToWindow) return
    val insets = currentInsets() ?: return
    val state = wrapper.stateData?.getMap("insets")
    val current = state?.let { SafeAreaEdges(it.getDouble("top").toFloat(), it.getDouble("right").toFloat(), it.getDouble("bottom").toFloat(), it.getDouble("left").toFloat()) } ?: sent
    if (!insets.differsFrom(current, 0.5f)) return
    sent = insets
    wrapper.updateState(Arguments.createMap().apply { putMap("insets", insets.toMap()) })
  }
}

/** Public: the view manager of the native component `AstryxSafeAreaView`, created by name through the package; its contract is the component spec. */
public class AstryxSafeAreaViewManager : ReactViewManager() {
  override fun getName(): String = NAME

  override fun createViewInstance(context: ThemedReactContext): ReactViewGroup = AstryxSafeAreaView(context)

  /** Never recycled: a reused view would keep another subtree's provider and state. */
  override fun prepareToRecycleView(reactContext: ThemedReactContext, view: ReactViewGroup): ReactViewGroup? = null

  @ReactProp(name = "mode")
  public fun setMode(view: ReactViewGroup, value: String?) {
    (view as? AstryxSafeAreaView)?.host?.mode = if (value == "margin") AstryxSafeAreaViewSeamMode.MARGIN else AstryxSafeAreaViewSeamMode.PADDING
  }

  override fun updateState(view: ReactViewGroup, props: ReactStylesDiffMap?, stateWrapper: StateWrapper?): Any? {
    (view as? AstryxSafeAreaView)?.setStateWrapper(stateWrapper)
    return null
  }

  internal companion object {
    const val NAME = "AstryxSafeAreaView"
  }
}
