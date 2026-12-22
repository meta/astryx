// Copyright (c) Meta Platforms, Inc. and affiliates.

// Lab code: not a support claim. AstryxWindowStatusBar (platform/src/specs/AstryxWindowStatusBarNativeComponent.ts),
// Android only: a zero-size view whose `barStyle` (light | dark | auto) and `barVisibility` (hidden | shown | auto) are
// the status bar ask of the window it is drawn in, when that window is a Dialog's (React Native's Modal: the drawn
// full-screen modal route renders one with the route's own `statusBarStyle` / `statusBarHidden`).
// AstryxWindowStatusBars applies it on that dialog window's own insets controller, under any stack host inside the same
// window; in the activity's own window it does nothing (StatusBarOwner and the app's appearance own that one). It asks
// again when it attaches (React Native builds a new dialog on some prop changes and moves the content into it) and once
// more on the next frame, after React Native's copy of the activity's look into a dialog it has just shown; it lets go
// when it detaches (the route left).
package org.astryx.platform.appearance

import android.view.View
import com.facebook.react.module.annotations.ReactModule
import com.facebook.react.uimanager.SimpleViewManager
import com.facebook.react.uimanager.ThemedReactContext
import com.facebook.react.uimanager.annotations.ReactProp
import org.astryx.platform.seam.AstryxWindowStatusBarHost

/** Public: the view `AstryxWindowStatusBarManager` creates; its type is in that manager's public signature (React Native's component contract, not a host API). */
public class AstryxWindowStatusBarView(context: ThemedReactContext) : View(context) {
  internal var barStyle: String = "auto"
  internal var barVisibility: String = "auto"

  /**
   * The engine-neutral seam (org.astryx.platform.seam): the bar style and visibility write this view's request, and
   * `didUpdateProps` asks again on its dialog window once per update (while attached).
   */
  internal val host: AstryxWindowStatusBarHost =
      object : AstryxWindowStatusBarHost {
        override var barStyle: String?
          get() = this@AstryxWindowStatusBarView.barStyle
          set(value) {
            this@AstryxWindowStatusBarView.barStyle = value ?: "auto"
          }

        override var barVisibility: String?
          get() = this@AstryxWindowStatusBarView.barVisibility
          set(value) {
            this@AstryxWindowStatusBarView.barVisibility = value ?: "auto"
          }

        override fun didUpdateProps() {
          if (isAttachedToWindow) update()
        }
      }
  /** The decor view of the dialog window this view asked on, while it holds an ask there. */
  private var askedOn: View? = null

  override fun onAttachedToWindow() {
    super.onAttachedToWindow()
    update()
    post { update() }
  }

  override fun onDetachedFromWindow() {
    askedOn?.let { AstryxWindowStatusBars.clearBase(it) }
    askedOn = null
    super.onDetachedFromWindow()
  }

  /** Asks (again) on the dialog window this view is drawn in, with the current props. */
  internal fun update() {
    val window = AstryxWindowStatusBars.dialogWindowOf(this)
    val decor = window?.decorView
    askedOn?.takeIf { it !== decor }?.let { AstryxWindowStatusBars.clearBase(it) }
    askedOn = decor
    if (window != null) AstryxWindowStatusBars.setBase(window, WindowBarRequest(barStyle, barVisibility))
  }
}

/**
 * The view manager.
 *
 * Public: the view manager of the native component `AstryxWindowStatusBar`, created by name through the package; its contract is the component spec.
 */
@ReactModule(name = AstryxWindowStatusBarManager.NAME)
public class AstryxWindowStatusBarManager : SimpleViewManager<AstryxWindowStatusBarView>() {
  override fun getName(): String = NAME

  override fun createViewInstance(context: ThemedReactContext): AstryxWindowStatusBarView = AstryxWindowStatusBarView(context)

  @ReactProp(name = "barStyle")
  public fun setBarStyle(view: AstryxWindowStatusBarView, value: String?) {
    view.host.barStyle = value
  }

  @ReactProp(name = "barVisibility")
  public fun setBarVisibility(view: AstryxWindowStatusBarView, value: String?) {
    view.host.barVisibility = value
  }

  override fun onAfterUpdateTransaction(view: AstryxWindowStatusBarView) {
    super.onAfterUpdateTransaction(view)
    view.host.didUpdateProps()
  }

  internal companion object {
    const val NAME = "AstryxWindowStatusBar"
  }
}
