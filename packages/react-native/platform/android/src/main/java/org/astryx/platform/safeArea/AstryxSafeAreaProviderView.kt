// Copyright (c) Meta Platforms, Inc. and affiliates.

// AstryxSafeAreaProvider (Android): a plain container that reports its own safe area (design note §6) —
// the window's `systemBars | displayCutout` insets (WindowInsetsCompat; the keyboard excluded) that fall inside its
// frame, in dp — and its frame in its window. It reads them when attached, when insets are applied
// (ViewCompat.setOnApplyWindowInsetsListener; the insets pass on to its children unchanged) and before each draw (a
// moved frame), and reports a change bigger than a pixel to JavaScript (`onInsetsChange`, SafeAreaProvider's context)
// and to the AstryxSafeAreaViews inside it (which update their shadow-node state). The pre-draw check compares raw numbers
// and allocates nothing unless one changed; views are never recycled. As iOS: not root-kind, no state of
// its own. With edge-to-edge (React Native 0.88's default) the root insets are the system's; an ancestor that lowers
// the insets it dispatches (a translucent status bar's padding) cannot shrink them: each edge is the larger of the
// root's and the dispatched.
package org.astryx.platform.safeArea

import android.content.Context
import android.view.ViewTreeObserver
import androidx.core.view.ViewCompat
import com.facebook.react.bridge.ReactContext
import com.facebook.react.bridge.WritableMap
import com.facebook.react.uimanager.ThemedReactContext
import com.facebook.react.uimanager.UIManagerHelper
import com.facebook.react.uimanager.events.Event
import com.facebook.react.views.view.ReactViewGroup
import com.facebook.react.views.view.ReactViewManager
import java.lang.ref.WeakReference
import org.astryx.platform.seam.AstryxSafeAreaProviderEvents
import org.astryx.platform.seam.AstryxSafeAreaProviderHost
import org.astryx.platform.seam.AstryxSafeAreaProviderSeamSafeAreaInsetsChangeEventFrame
import org.astryx.platform.seam.AstryxSafeAreaProviderSeamSafeAreaInsetsChangeEventInsets

/** Public: the view `AstryxSafeAreaProviderViewManager` creates; its type is in that manager's public signature (React Native's component contract, not a host API). */
public class AstryxSafeAreaProviderView(context: Context) : ReactViewGroup(context), ViewTreeObserver.OnPreDrawListener {
  /** The insets last reported, in dp; null before the first report. */
  internal var currentInsets: SafeAreaEdges? = null
    private set
  private var lastFrame: SafeAreaFrame? = null
  private var dispatched: SafeAreaEdges? = null

  /** The engine-neutral seam (org.astryx.platform.seam): the provider has no props; it sends its insets to `eventSink`. */
  internal val host: AstryxSafeAreaProviderHost =
      object : AstryxSafeAreaProviderHost {
        override var eventSink: AstryxSafeAreaProviderEvents? = null
      }

  /** The events sink React Native's manager installs: each report becomes the component's direct event. */
  internal inner class ReactEvents : AstryxSafeAreaProviderEvents {
    override fun onInsetsChange(insets: AstryxSafeAreaProviderSeamSafeAreaInsetsChangeEventInsets, frame: AstryxSafeAreaProviderSeamSafeAreaInsetsChangeEventFrame) {
      val reactContext = context as? ReactContext ?: return
      val dispatcher = UIManagerHelper.getEventDispatcher(reactContext) ?: return
      dispatcher.dispatchEvent(
          InsetsChangeEvent(
              UIManagerHelper.getSurfaceId(reactContext),
              id,
              SafeAreaEdges(insets.top.toFloat(), insets.right.toFloat(), insets.bottom.toFloat(), insets.left.toFloat()),
              SafeAreaFrame(frame.x.toFloat(), frame.y.toFloat(), frame.width.toFloat(), frame.height.toFloat())))
    }
  }
  /** The window's root insets (pixels), read on attach, layout and every insets dispatch — not per frame. */
  private var rootInsets: SafeAreaEdges? = null
  private val listeners = mutableListOf<WeakReference<AstryxSafeAreaView>>()
  // The pre-draw check compares raw numbers first and allocates nothing unless one changed.
  private val location = IntArray(2)
  private val key = IntArray(KEY_SIZE)
  private val lastKey = IntArray(KEY_SIZE) { Int.MIN_VALUE }

  init {
    ViewCompat.setOnApplyWindowInsetsListener(this) { _, insets ->
      dispatched = SafeAreaWindow.insets(insets)
      rootInsets = SafeAreaWindow.insets(this)
      update()
      insets
    }
  }

  override fun onAttachedToWindow() {
    super.onAttachedToWindow()
    viewTreeObserver.addOnPreDrawListener(this)
    rootInsets = SafeAreaWindow.insets(this)
    // A view attached after the last dispatch gets insets only with the next one.
    ViewCompat.requestApplyInsets(this)
    update()
  }

  override fun onDetachedFromWindow() {
    super.onDetachedFromWindow()
    viewTreeObserver.removeOnPreDrawListener(this)
    dispatched = null
    rootInsets = null
    lastKey.fill(Int.MIN_VALUE)
  }

  override fun onLayout(changed: Boolean, left: Int, top: Int, right: Int, bottom: Int) {
    super.onLayout(changed, left, top, right, bottom)
    if (changed) rootInsets = SafeAreaWindow.insets(this)
  }

  override fun onPreDraw(): Boolean {
    update()
    return true
  }

  /** The insets this provider's views should apply now, in dp (the current measurement before the first report). */
  internal fun insetsForViews(): SafeAreaEdges? = currentInsets ?: measure()?.first

  internal fun addListener(view: AstryxSafeAreaView) {
    listeners.removeAll { it.get() == null || it.get() === view }
    listeners += WeakReference(view)
  }

  internal fun removeListener(view: AstryxSafeAreaView) {
    listeners.removeAll { it.get() == null || it.get() === view }
  }

  /** Fills `key` with the raw inputs of a measurement; false while detached or without a size. */
  private fun fillKey(): Boolean {
    if (!isAttachedToWindow || width == 0 || height == 0) return false
    val root = rootView ?: return false
    val window = rootInsets ?: return false
    getLocationInWindow(location)
    val d = dispatched
    key[0] = location[0]; key[1] = location[1]; key[2] = width; key[3] = height; key[4] = root.width; key[5] = root.height
    key[6] = window.top.toInt(); key[7] = window.right.toInt(); key[8] = window.bottom.toInt(); key[9] = window.left.toInt()
    key[10] = d?.top?.toInt() ?: -1; key[11] = d?.right?.toInt() ?: -1; key[12] = d?.bottom?.toInt() ?: -1; key[13] = d?.left?.toInt() ?: -1
    return true
  }

  /** Insets and frame in dp from the current key. */
  private fun measure(): Pair<SafeAreaEdges, SafeAreaFrame>? {
    if (!fillKey()) return null
    val window = SafeAreaMath.max(rootInsets ?: return null, dispatched)
    val frame = SafeAreaFrame(key[0].toFloat(), key[1].toFloat(), key[2].toFloat(), key[3].toFloat())
    return SafeAreaMath.insetsWithin(window, key[4].toFloat(), key[5].toFloat(), frame).toDp() to frame.toDp()
  }

  private fun update() {
    if (!fillKey() || key.contentEquals(lastKey)) return
    // Keep the module's live window metrics current (the next provider to mount starts from them).
    SafeAreaSnapshot.record(this)
    key.copyInto(lastKey)
    val (insets, frame) = measure() ?: return
    val threshold = 0.5f
    val insetsChanged = insets.differsFrom(currentInsets, threshold)
    val previousFrame = lastFrame
    val frameChanged = previousFrame == null || SafeAreaEdges(frame.x, frame.y, frame.width, frame.height).differsFrom(SafeAreaEdges(previousFrame.x, previousFrame.y, previousFrame.width, previousFrame.height), threshold)
    if (!insetsChanged && !frameChanged) return
    currentInsets = insets
    lastFrame = frame
    if (insetsChanged) listeners.toList().forEach { it.get()?.providerDidChange() }
    emit(insets, frame)
  }

  private fun emit(insets: SafeAreaEdges, frame: SafeAreaFrame) {
    host.eventSink?.onInsetsChange(
        AstryxSafeAreaProviderSeamSafeAreaInsetsChangeEventInsets(insets.top.toDouble(), insets.right.toDouble(), insets.bottom.toDouble(), insets.left.toDouble()),
        AstryxSafeAreaProviderSeamSafeAreaInsetsChangeEventFrame(frame.x.toDouble(), frame.y.toDouble(), frame.width.toDouble(), frame.height.toDouble()))
  }

  private class InsetsChangeEvent(surfaceId: Int, viewTag: Int, private val insets: SafeAreaEdges, private val frame: SafeAreaFrame) : Event<InsetsChangeEvent>(surfaceId, viewTag) {
    override fun getEventName(): String = EVENT_NAME

    override fun getEventData(): WritableMap =
        com.facebook.react.bridge.Arguments.createMap().apply {
          putMap("insets", insets.toMap())
          putMap("frame", frame.toMap())
        }
  }

  internal companion object {
    const val EVENT_NAME = "topInsetsChange"
    private const val KEY_SIZE = 14
  }
}

/** Public: the view manager of the native component `AstryxSafeAreaProvider`, created by name through the package; its contract is the component spec. */
public class AstryxSafeAreaProviderViewManager : ReactViewManager() {
  override fun getName(): String = NAME

  override fun createViewInstance(context: ThemedReactContext): ReactViewGroup =
      AstryxSafeAreaProviderView(context).also { it.host.eventSink = it.ReactEvents() }

  /** Never recycled: a reused provider would start from another subtree's numbers and listeners. */
  override fun prepareToRecycleView(reactContext: ThemedReactContext, view: ReactViewGroup): ReactViewGroup? = null

  override fun getExportedCustomDirectEventTypeConstants(): MutableMap<String, Any> =
      (super.getExportedCustomDirectEventTypeConstants() ?: mutableMapOf()).apply {
        put(AstryxSafeAreaProviderView.EVENT_NAME, mapOf("registrationName" to "onInsetsChange"))
      }

  internal companion object {
    const val NAME = "AstryxSafeAreaProvider"
  }
}
