// Copyright (c) Meta Platforms, Inc. and affiliates.

// AstryxKeyboardDock (Android): React Native's component of the keyboard dock (revision 3; the spec
// platform/src/specs/AstryxKeyboardDockNativeComponent.ts, iOS's ios/keyboard/AstryxKeyboardDockView.mm). React lays the
// dock out and pads its bottom from JavaScript at the start and end of a keyboard change only (`bottomInset`, with the
// resting inset beside it, `restingInset`); this view makes the motion the IME's own: it follows the IME's animated inset
// frame by frame through WindowInsetsAnimationCompat and moves itself by `translationY` on the UI thread, so the children
// stand on the IME's drawn top on every frame of a show or a hide — no JavaScript per frame, no fixed curve. Before
// React's padding of a change arrives the children rise from their laid-out rest with the IME; after it they are held
// where the IME has got to; when the IME has settled and React's padding matches, the translation is 0 (the laid-out rest
// and raised positions are unchanged). The arithmetic is KeyboardDockMath (JVM-tested). The work lives in
// AstryxKeyboardDockController (AstryxKeyboardDockController.kt, no React Native type); this view hands it its attach,
// detach and layout, finds the transcript by React Native's nativeID, and turns its report into the direct event.
//
// Events: `onKeyboardDockChange {height, overlap, settled}` (dp) at an IME animation's start (`settled` false, its end
// state) and its end (`settled` true), and once for a change that came with no animation; never per frame. `height` is
// the IME's bottom inset, `overlap` how much of the dock's own frame it covers. `followsKeyboard` false parks the dock at
// its laid-out place and sends nothing.
//
// `transcriptNativeID` (Android: the transcript's drag-down rule; iOS insets that transcript instead): the first scroll
// view inside the view with that `nativeID` (found within the dock's nearest three ancestors, as on iOS, looked up again at
// each layout pass) hides the IME when a finger drags it DOWN, once per gesture, keeping the focused field's focus
// (TranscriptDragDismiss; Google Messages' rule). Watched on the UI thread through the scroll view's touch listener,
// which sees a gesture once the scroll view took it as a drag; nothing reaches JavaScript. Omitted: nothing is watched.
package org.astryx.platform.keyboard

import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.ReactContext
import com.facebook.react.bridge.WritableMap
import com.facebook.react.module.annotations.ReactModule
import com.facebook.react.uimanager.ThemedReactContext
import com.facebook.react.uimanager.UIManagerHelper
import com.facebook.react.uimanager.annotations.ReactProp
import com.facebook.react.uimanager.util.ReactFindViewUtil
import com.facebook.react.uimanager.events.Event
import com.facebook.react.views.view.ReactViewGroup
import com.facebook.react.views.view.ReactViewManager
import org.astryx.platform.seam.AstryxKeyboardDockEvents
import org.astryx.platform.seam.AstryxKeyboardDockHost

/** Public: the view `AstryxKeyboardDockManager` creates; its type is in that manager's public signature (React Native's component contract, not a host API). */
public class AstryxKeyboardDockView(private val reactContext: ThemedReactContext) : ReactViewGroup(reactContext) {
  private val controller = AstryxKeyboardDockController(this) { root, nativeId -> ReactFindViewUtil.findView(root, nativeId) }

  /** The engine-neutral seam (org.astryx.platform.seam): the React-free controller that does the dock's work. */
  internal val host: AstryxKeyboardDockHost
    get() = controller

  override fun onAttachedToWindow() {
    super.onAttachedToWindow()
    controller.onAttached()
  }

  override fun onDetachedFromWindow() {
    super.onDetachedFromWindow()
    controller.onDetached()
  }

  override fun onLayout(changed: Boolean, left: Int, top: Int, right: Int, bottom: Int) {
    super.onLayout(changed, left, top, right, bottom)
    controller.onLayout()
  }

  // A drag inside (AstryxDragSnap) keeps its hold against the IME through these (the controller's).
  internal fun addImeFrameListener(listener: () -> Unit) = controller.addImeFrameListener(listener)

  internal fun removeImeFrameListener(listener: () -> Unit) = controller.removeImeFrameListener(listener)

  internal fun isImeShowing(): Boolean = controller.isImeShowing()

  internal fun imeClearancePx(): Float? = controller.imeClearancePx()

  /** The events sink React Native's manager installs: each report becomes the component's direct event. */
  internal inner class ReactEvents : AstryxKeyboardDockEvents {
    override fun onKeyboardDockChange(height: Double, overlap: Double, settled: Boolean) {
      val surfaceId = UIManagerHelper.getSurfaceId(this@AstryxKeyboardDockView)
      UIManagerHelper.getEventDispatcher(reactContext as ReactContext)?.dispatchEvent(DockChangeEvent(surfaceId, id, height.toFloat(), overlap.toFloat(), settled))
    }
  }

  private class DockChangeEvent(surfaceId: Int, viewId: Int, private val height: Float, private val overlap: Float, private val settled: Boolean) : Event<DockChangeEvent>(surfaceId, viewId) {
    override fun getEventName(): String = EVENT

    override fun canCoalesce(): Boolean = false

    override fun getEventData(): WritableMap =
        Arguments.createMap().apply {
          putDouble("height", height.toDouble())
          putDouble("overlap", overlap.toDouble())
          putBoolean("settled", settled)
        }
  }

  internal companion object {
    const val EVENT = "topKeyboardDockChange"
  }
}

/**
 * The view manager: a ReactViewManager (every View prop kept) with the dock's props and its change event.
 *
 * Public: the view manager of the native component `AstryxKeyboardDock`, created by name through the package; its contract is the component spec.
 */
@ReactModule(name = AstryxKeyboardDockManager.NAME)
public class AstryxKeyboardDockManager : ReactViewManager() {
  override fun getName(): String = NAME

  override fun createViewInstance(context: ThemedReactContext): ReactViewGroup =
      AstryxKeyboardDockView(context).also { it.host.eventSink = it.ReactEvents() }

  /** Never recycled: a reused view would keep another dock's IME state. */
  override fun prepareToRecycleView(reactContext: ThemedReactContext, view: ReactViewGroup): ReactViewGroup? = null

  private fun dock(view: ReactViewGroup): AstryxKeyboardDockView? = view as? AstryxKeyboardDockView

  @ReactProp(name = "followsKeyboard", defaultBoolean = true)
  public fun setFollowsKeyboard(view: ReactViewGroup, value: Boolean) {
    dock(view)?.host?.followsKeyboard = value
  }

  @ReactProp(name = "bottomInset", defaultDouble = 0.0)
  public fun setBottomInset(view: ReactViewGroup, value: Double) {
    dock(view)?.host?.bottomInset = value
  }

  @ReactProp(name = "restingInset", defaultDouble = 0.0)
  public fun setRestingInset(view: ReactViewGroup, value: Double) {
    dock(view)?.host?.restingInset = value
  }

  /** Android: the transcript whose downward drag hides the IME (the iOS dock insets it instead). */
  @ReactProp(name = "transcriptNativeID")
  public fun setTranscriptNativeID(view: ReactViewGroup, value: String?) {
    dock(view)?.host?.transcriptNativeID = value
  }

  override fun getExportedCustomDirectEventTypeConstants(): MutableMap<String, Any> {
    val base = super.getExportedCustomDirectEventTypeConstants() ?: mutableMapOf()
    return (base + mapOf(AstryxKeyboardDockView.EVENT to mapOf("registrationName" to "onKeyboardDockChange"))).toMutableMap()
  }

  internal companion object {
    const val NAME = "AstryxKeyboardDock"
  }
}
