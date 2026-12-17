// Copyright (c) Meta Platforms, Inc. and affiliates.

// AstryxKeyboardDockController (Android): the keyboard dock's work, free of any engine (React Native's
// AstryxKeyboardDockView in AstryxKeyboardDock.kt drives it). The keyboard dock's Android host (revision 3; the spec
// platform/src/specs/AstryxKeyboardDockNativeComponent.ts, iOS's ios/keyboard/AstryxKeyboardDockView.mm). React lays the
// dock out and pads its bottom from JavaScript at the start and end of a keyboard change only (`bottomInset`, with the
// resting inset beside it, `restingInset`); this view makes the motion the IME's own: it follows the IME's animated inset
// frame by frame through WindowInsetsAnimationCompat and moves itself by `translationY` on the UI thread, so the children
// stand on the IME's drawn top on every frame of a show or a hide — no JavaScript per frame, no fixed curve. Before
// React's padding of a change arrives the children rise from their laid-out rest with the IME; after it they are held
// where the IME has got to; when the IME has settled and React's padding matches, the translation is 0 (the laid-out rest
// and raised positions are unchanged). The arithmetic is KeyboardDockMath (JVM-tested).
//
// Events: `onKeyboardDockChange {height, overlap, settled}` (dp) at an IME animation's start (`settled` false, its end
// state) and its end (`settled` true), and once for a change that came with no animation; never per frame. `height` is
// the IME's bottom inset, `overlap` how much of the dock's own frame it covers. `followsKeyboard` false parks the dock at
// its laid-out place and sends nothing.
//
// `transcriptNativeID` (Android: the transcript's drag-down rule; iOS insets that transcript instead): the first scroll
// view inside the view with that `nativeID` (the engine's finder, `findViewByID`; found within the dock's nearest three
// ancestors, as on iOS, looked up again at
// each layout pass) hides the IME when a finger drags it DOWN, once per gesture, keeping the focused field's focus
// (TranscriptDragDismiss; Google Messages' rule). Watched on the UI thread through the scroll view's touch listener,
// which sees a gesture once the scroll view took it as a drag; nothing reaches JavaScript. Omitted: nothing is watched.
// Engine-neutral: the controller adopts the generated AstryxKeyboardDockHost and moves any Android view (its
// `translationY`); the engine passes the view's attach, detach and layout (`onAttached`, `onDetached`, `onLayout`).
package org.astryx.platform.keyboard

import android.content.Context
import android.view.MotionEvent
import android.view.View
import android.view.ViewConfiguration
import android.view.ViewGroup
import android.view.ViewTreeObserver
import android.view.inputmethod.InputMethodManager
import android.widget.ScrollView
import androidx.core.view.ViewCompat
import androidx.core.view.WindowInsetsAnimationCompat
import androidx.core.view.WindowInsetsCompat
import org.astryx.platform.seam.AstryxKeyboardDockEvents
import org.astryx.platform.seam.AstryxKeyboardDockHost

/**
 * Public: the keyboard dock's React-free work behind the generated seam (AstryxKeyboardDockHost) — the class another
 * engine binds to its own view. `findViewByID` finds the view an engine id names under a root (React Native's
 * ReactFindViewUtil and `nativeID`); null: no transcript is watched.
 */
public class AstryxKeyboardDockController(
    private val view: View,
    private val findViewByID: ((root: View, id: String) -> View?)? = null,
) : AstryxKeyboardDockHost {
  override var followsKeyboard: Boolean = true
    set(value) {
      if (field == value) return
      field = value
      update()
    }

  /** The bottom padding the engine lays the dock out with now (dp). */
  override var bottomInset: Double = 0.0
    set(value) {
      if (field == value) return
      field = value
      update()
    }

  /** The bottom padding the children rest at with the keyboard hidden (dp). */
  override var restingInset: Double = 0.0
    set(value) {
      if (field == value) return
      field = value
      update()
    }

  /** The id of the view whose first scroll view is the transcript (the drag-down rule); null: none watched. */
  override var transcriptNativeID: String? = null
    set(value) {
      if (field == value) return
      field = value
      watchedScroll?.setOnTouchListener(null)
      watchedScroll = null
      watchTranscript()
    }

  // iOS: the dock's side insets follow the keyboard's frame; Android's IME has no side insets.
  override var animatesSideInsets: Boolean = false

  override var eventSink: AstryxKeyboardDockEvents? = null

  private val bottomInsetDp: Float get() = bottomInset.toFloat()
  private val restingInsetDp: Float get() = restingInset.toFloat()

  /** The transcript scroll view this dock's touch listener is on, if any. */
  private var watchedScroll: ScrollView? = null
  private val dragDismiss = TranscriptDragDismiss(ViewConfiguration.get(view.context).scaledTouchSlop.toFloat())
  private val transcriptTouch =
      View.OnTouchListener { touched, event ->
        val action =
            when (event.actionMasked) {
              MotionEvent.ACTION_DOWN -> TranscriptDragDismiss.Action.DOWN
              MotionEvent.ACTION_MOVE -> TranscriptDragDismiss.Action.MOVE
              MotionEvent.ACTION_UP -> TranscriptDragDismiss.Action.UP
              MotionEvent.ACTION_CANCEL -> TranscriptDragDismiss.Action.CANCEL
              else -> null
            }
        if (action != null && touched === watchedScroll && dragDismiss.onTouch(action, event.rawY, isImeVisible(), touched.scrollY)) hideIme()
        false
      }

  private fun isImeVisible(): Boolean = ViewCompat.getRootWindowInsets(view)?.isVisible(IME) == true

  /** Hides the IME and leaves focus where it is (the IME's own back does the same; an engine's dismiss would blur the field). */
  private fun hideIme() {
    val imm = view.context.getSystemService(Context.INPUT_METHOD_SERVICE) as? InputMethodManager ?: return
    imm.hideSoftInputFromWindow(view.windowToken, 0)
  }

  /** Finds the transcript's scroll view (within the nearest three ancestors) and moves the touch listener onto it. */
  private fun watchTranscript() {
    val id = transcriptNativeID
    // Still on screen: kept (a layout pass is no reason to search again); unmounted or never found: looked up again.
    if (id != null && view.isAttachedToWindow && watchedScroll?.isAttachedToWindow == true) return
    val next = if (id != null && view.isAttachedToWindow) findTranscriptScroll(id) else null
    if (next === watchedScroll) return
    watchedScroll?.setOnTouchListener(null)
    watchedScroll = next
    next?.setOnTouchListener(transcriptTouch)
  }

  private fun findTranscriptScroll(id: String): ScrollView? {
    val find = findViewByID ?: return null
    var ancestor = view.parent as? View
    repeat(TRANSCRIPT_ANCESTORS) {
      val root = ancestor ?: return null
      val host = find(root, id)
      if (host != null) return firstScrollView(host)
      ancestor = root.parent as? View
    }
    return null
  }

  private fun firstScrollView(candidate: View): ScrollView? {
    if (candidate is ScrollView) return candidate
    if (candidate !is ViewGroup) return null
    for (index in 0 until candidate.childCount) firstScrollView(candidate.getChildAt(index))?.let { return it }
    return null
  }

  private val density: Float get() = view.resources.displayMetrics.density
  private val location = IntArray(2)
  private var isAnimating = false
  /** The IME's bottom inset as drawn this frame (px). */
  private var imeNow = 0f
  /** The fully shown IME's bottom inset (px; the last one known, kept while it is hidden). */
  private var imeFull = 0f
  private var lastReport: Triple<Int, Int, Boolean>? = null

  private val callback =
      object : WindowInsetsAnimationCompat.Callback(DISPATCH_MODE_CONTINUE_ON_SUBTREE) {
        override fun onPrepare(animation: WindowInsetsAnimationCompat) {
          if (animation.typeMask and IME == 0) return
          isAnimating = true
        }

        override fun onStart(animation: WindowInsetsAnimationCompat, bounds: WindowInsetsAnimationCompat.BoundsCompat): WindowInsetsAnimationCompat.BoundsCompat {
          if (animation.typeMask and IME == 0) return bounds
          isAnimating = true
          val full = bounds.upperBound.bottom.toFloat()
          if (full > 0f) imeFull = full
          // The end state: shown → the full IME, hidden → none (the root insets already carry the end visibility here).
          val shown = ViewCompat.getRootWindowInsets(view)?.isVisible(IME) == true
          report(if (shown) imeFull else 0f, settled = false)
          return bounds
        }

        override fun onProgress(insets: WindowInsetsCompat, runningAnimations: MutableList<WindowInsetsAnimationCompat>): WindowInsetsCompat {
          if (runningAnimations.none { it.typeMask and IME != 0 }) return insets
          imeNow = insets.getInsets(IME).bottom.toFloat()
          update()
          return insets
        }

        override fun onEnd(animation: WindowInsetsAnimationCompat) {
          if (animation.typeMask and IME == 0) return
          isAnimating = false
          readRootInsets()
          update()
          report(imeNow, settled = true)
        }
      }

  /** An inset change that came with no animation (a height change, rotation, an older OS): read and report it. */
  private val layoutListener =
      ViewTreeObserver.OnGlobalLayoutListener {
        // A transcript mounted after the dock (the list replacing an empty state) is found on the next layout.
        watchTranscript()
        if (isAnimating) return@OnGlobalLayoutListener
        readRootInsets()
        update()
        report(imeNow, settled = true)
      }

  private fun readRootInsets() {
    val ime = ViewCompat.getRootWindowInsets(view)?.getInsets(IME)?.bottom?.toFloat() ?: return
    imeNow = ime
    if (ime > 0f) imeFull = ime
  }

  /** The dock's view entered a window. */
  public fun onAttached() {
    ViewCompat.setWindowInsetsAnimationCallback(view, callback)
    view.viewTreeObserver.addOnGlobalLayoutListener(layoutListener)
    readRootInsets()
    update()
    watchTranscript()
  }

  /** The dock's view left its window. */
  public fun onDetached() {
    watchedScroll?.setOnTouchListener(null)
    watchedScroll = null
    ViewCompat.setWindowInsetsAnimationCallback(view, null)
    view.viewTreeObserver.removeOnGlobalLayoutListener(layoutListener)
    isAnimating = false
    view.translationY = 0f
  }

  /** The dock's view was laid out. */
  public fun onLayout() {
    update()
    watchTranscript()
  }

  /** The dock's laid-out bottom edge in window pixels (its own translation taken out). */
  private fun dockBottom(): Float {
    view.getLocationInWindow(location)
    return location[1] - view.translationY + view.height
  }

  private fun windowHeight(): Float = (view.rootView?.height ?: 0).toFloat()

  private fun update() {
    if (!followsKeyboard || !view.isAttachedToWindow || view.height == 0) {
      if (view.translationY != 0f) view.translationY = 0f
      notifyImeFrame()
      return
    }
    val bottom = dockBottom()
    val window = windowHeight()
    val now = KeyboardDockMath.overlap(bottom, window, imeNow)
    val full = KeyboardDockMath.overlap(bottom, window, imeFull)
    val desired = KeyboardDockMath.desiredInset(restingInsetDp * density, now, full)
    val next = KeyboardDockMath.translation(bottomInsetDp * density, desired, isAnimating, SNAP_DP * density)
    if (view.translationY != next) view.translationY = next
    notifyImeFrame()
  }

  /** Told after every frame the dock places its children (an IME frame, a layout): a drag inside keeps its hold (imeClearancePx). */
  private val imeFrameListeners = ArrayList<() -> Unit>()

  internal fun addImeFrameListener(listener: () -> Unit) {
    if (!imeFrameListeners.contains(listener)) imeFrameListeners.add(listener)
  }

  internal fun removeImeFrameListener(listener: () -> Unit) {
    imeFrameListeners.remove(listener)
  }

  private fun notifyImeFrame() {
    if (imeFrameListeners.isEmpty()) return
    for (listener in imeFrameListeners.toTypedArray()) listener()
  }

  /** The IME is drawn over the window now, or is animating (shown, rising or going). */
  internal fun isImeShowing(): Boolean = imeNow > 0f || isAnimating

  /**
   * How far (px) the children's bottom edge may move down before it meets the IME's drawn top this frame
   * (KeyboardDockMath.clearance); null when the dock is not following the keyboard. AstryxDragSnap holds a sheet's drag
   * within it while the IME is up or coming, so the sheet's content (its composer) never goes under the IME.
   */
  internal fun imeClearancePx(): Float? {
    if (!followsKeyboard || !view.isAttachedToWindow || view.height == 0) return null
    val bottom = dockBottom()
    val window = windowHeight()
    val now = KeyboardDockMath.overlap(bottom, window, imeNow)
    val full = KeyboardDockMath.overlap(bottom, window, imeFull)
    return KeyboardDockMath.clearance(KeyboardDockMath.desiredInset(restingInsetDp * density, now, full), now)
  }

  private fun report(imeBottom: Float, settled: Boolean) {
    if (!followsKeyboard || !view.isAttachedToWindow) return
    val overlap = KeyboardDockMath.overlap(dockBottom(), windowHeight(), imeBottom)
    val key = Triple(Math.round(imeBottom / density), Math.round(overlap / density), settled)
    // A settled report repeats only a settled one (the layout listener fires on every layout pass); the settled report
    // that ends an animation is always sent, even with the start report's numbers: the engine lands a show's padding on it.
    if (settled && lastReport == key) return
    lastReport = key
    eventSink?.onKeyboardDockChange((imeBottom / density).toDouble(), (overlap / density).toDouble(), settled)
  }

  internal companion object {
    val IME: Int = WindowInsetsCompat.Type.ime()
    /** Rounding between the engine's dp and the pixels measured here, outside an animation. */
    const val SNAP_DP = 1.5f
    /** How far up the dock's ancestors the transcript is looked for (iOS: the same three). */
    const val TRANSCRIPT_ANCESTORS = 3
  }
}
