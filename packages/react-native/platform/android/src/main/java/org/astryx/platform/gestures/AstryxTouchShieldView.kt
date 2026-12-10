// Copyright (c) Meta Platforms, Inc. and affiliates.

// AstryxTouchShieldView (Android): while `isShielding`, a tap inside it reaches no native view; a drag passes through.
// The twin of ios/AstryxTouchShieldView.mm. The doc site's Component Inspector wraps the inspected app in one, so a tap
// only selects: a native text field does not focus, a switch does not toggle, a menu button does not open.
//
// React Native's root view dispatches the JavaScript touch itself (its interceptor sees every event before the views
// inside), so the inspector's capture responder still gets the lift. The views inside get the touch as usual until it
// ends; if it ended as a tap (no move past the touch slop, shorter than a long press), its lift reaches them as a
// cancel, so no click, focus or toggle fires. A drag is never changed: a scroll view inside scrolls as before. A hold
// past the long-press timeout is left alone (a hold is not a tap). Emulator evidence only.
package org.astryx.platform.gestures

import android.view.MotionEvent
import android.view.ViewConfiguration
import com.facebook.react.module.annotations.ReactModule
import com.facebook.react.uimanager.ThemedReactContext
import com.facebook.react.uimanager.annotations.ReactProp
import com.facebook.react.views.view.ReactViewGroup
import com.facebook.react.views.view.ReactViewManager
import kotlin.math.hypot
import org.astryx.platform.seam.AstryxTouchShieldViewHost

/** Public: the view `AstryxTouchShieldViewManager` creates; its type is in that manager's public signature (React Native's component contract, not a host API). */
public class AstryxTouchShieldView(context: ThemedReactContext) : ReactViewGroup(context) {
  internal var isShielding = false

  /** The engine-neutral seam (org.astryx.platform.seam): `isShielding` writes this view's state. */
  internal val host: AstryxTouchShieldViewHost =
      object : AstryxTouchShieldViewHost {
        override var isShielding: Boolean
          get() = this@AstryxTouchShieldView.isShielding
          set(value) {
            this@AstryxTouchShieldView.isShielding = value
          }
      }

  private val slop = ViewConfiguration.get(context).scaledTouchSlop.toFloat()
  private var downX = 0f
  private var downY = 0f
  private var moved = false

  override fun dispatchTouchEvent(event: MotionEvent): Boolean {
    if (!isShielding) return super.dispatchTouchEvent(event)
    when (event.actionMasked) {
      MotionEvent.ACTION_DOWN -> {
        downX = event.x
        downY = event.y
        moved = false
      }
      MotionEvent.ACTION_POINTER_DOWN -> moved = true
      MotionEvent.ACTION_MOVE -> if (hypot(event.x - downX, event.y - downY) > slop) moved = true
      MotionEvent.ACTION_UP -> {
        val isTap = !moved && event.eventTime - event.downTime < ViewConfiguration.getLongPressTimeout()
        if (isTap) {
          val cancel = MotionEvent.obtain(event)
          cancel.action = MotionEvent.ACTION_CANCEL
          super.dispatchTouchEvent(cancel)
          cancel.recycle()
          return true
        }
      }
    }
    return super.dispatchTouchEvent(event)
  }
}

/**
 * The view manager: a ReactViewManager (every View prop kept) with `isShielding`.
 *
 * Public: the view manager of the native component `AstryxTouchShieldView`, created by name through the package; its contract is the component spec.
 */
@ReactModule(name = AstryxTouchShieldViewManager.NAME)
public class AstryxTouchShieldViewManager : ReactViewManager() {
  override fun getName(): String = NAME

  override fun createViewInstance(context: ThemedReactContext): ReactViewGroup = AstryxTouchShieldView(context)

  @ReactProp(name = "isShielding", defaultBoolean = false)
  public fun setIsShielding(view: ReactViewGroup, value: Boolean) {
    (view as? AstryxTouchShieldView)?.host?.isShielding = value
  }

  internal companion object {
    const val NAME = "AstryxTouchShieldView"
  }
}
