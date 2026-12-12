// Copyright (c) Meta Platforms, Inc. and affiliates.

// AstryxScrollTarget (Android): core's one scroll registration (shared by the native navigation hosts and drawn chrome), the Android twin
// of the iOS resolver. A consumer — the tabs host's hide-on-scroll and re-select scroll-to-top, the stack
// host's app bar collapse — names a scroll view by its React `nativeID` (the library's `useChromeScroll()` /
// `ScreenScroll` id, `astryx-scroll-<routeKey>`), falling back to the first vertical scroll view under its root
// (breadth-first, shown views only), re-resolved on every layout of that root (React mounts the list later than the
// screen). Scroll offsets arrive on the UI thread in px through one multiplexed listener per scroll view (View's
// OnScrollChangeListener has one slot; React Native's ScrollView does not use it, and several consumers may follow one
// scroll view). Horizontal scroll views are never targets. Not a nested-scrolling client: React Native's scroll views do
// not nested-scroll reliably, so nothing here depends on it.
package org.astryx.platform.scroll

import android.view.View
import android.view.ViewGroup
import android.view.ViewTreeObserver
import android.widget.ScrollView
import androidx.core.widget.NestedScrollView
import com.facebook.react.R
import com.facebook.react.views.scroll.ReactScrollView
import java.util.ArrayDeque

/** One scroll step (px, UI thread). `deltaY` > 0: the content moved up (scrolling down). */
internal data class AstryxScrollSample(val offsetY: Int, val deltaY: Int, val contentHeight: Int, val viewportHeight: Int)

internal object AstryxScrollTargets {
  /** The React `nativeID` of a view (React Native keeps it in a view tag). */
  fun nativeIdOf(view: View): String? = view.getTag(R.id.view_tag_native_id) as? String

  /** Whether [view] scrolls vertically (React Native's ScrollView/FlatList, a platform ScrollView or NestedScrollView). */
  fun isVerticalScrollView(view: View): Boolean = view is ScrollView || view is NestedScrollView

  /**
   * The scroll view [nativeId] names under [root] (the view itself, or a vertical scroll view under it — an id spread on
   * a wrapper), else the first shown vertical scroll view under [root] (breadth-first), else null.
   */
  fun resolve(root: View, nativeId: String?): View? {
    if (!nativeId.isNullOrEmpty()) {
      val named = findByNativeId(root, nativeId)
      if (named != null) return if (isVerticalScrollView(named)) named else firstVertical(named)
    }
    return firstVertical(root)
  }

  private fun findByNativeId(root: View, nativeId: String): View? {
    if (nativeIdOf(root) == nativeId) return root
    if (root is ViewGroup) {
      for (i in 0 until root.childCount) findByNativeId(root.getChildAt(i), nativeId)?.let { return it }
    }
    return null
  }

  private fun firstVertical(root: View): View? {
    val queue = ArrayDeque<View>()
    queue.add(root)
    while (queue.isNotEmpty()) {
      val view = queue.removeFirst()
      if (view.visibility != View.VISIBLE) continue
      if (isVerticalScrollView(view)) return view
      if (view is ViewGroup) for (i in 0 until view.childCount) queue.add(view.getChildAt(i))
    }
    return null
  }

  fun offsetOf(view: View): Int = view.scrollY

  fun contentHeightOf(view: View): Int = (view as? ViewGroup)?.takeIf { it.childCount > 0 }?.getChildAt(0)?.height ?: view.height

  fun viewportHeightOf(view: View): Int = view.height - view.paddingTop - view.paddingBottom

  /** Scrolls [view] to its top (React Native's own smooth scroll for its ScrollView, so its onScroll events follow). */
  fun scrollToTop(view: View, animated: Boolean = true) = scrollToY(view, 0, animated)

  /** Scrolls [view] to [y] (React Native's own smooth scroll for its ScrollView, so its onScroll events follow). */
  fun scrollToY(view: View, y: Int, animated: Boolean = true) {
    when {
      view is ReactScrollView && animated -> view.reactSmoothScrollTo(view.scrollX, y)
      view is ScrollView && animated -> view.smoothScrollTo(view.scrollX, y)
      view is NestedScrollView && animated -> view.smoothScrollTo(view.scrollX, y)
      else -> view.scrollTo(view.scrollX, y)
    }
  }

  /** How far [view] can scroll (content less the viewport, never below 0). */
  fun maxScrollOf(view: View): Int = (contentHeightOf(view) - viewportHeightOf(view)).coerceAtLeast(0)

  /** Adds [listener] to [view]'s multiplexed scroll listener. */
  internal fun addListener(view: View, listener: (AstryxScrollSample) -> Unit) {
    val hub = (view.getTag(org.astryx.platform.R.id.astryx_scroll_hub) as? Hub) ?: Hub(view).also {
      view.setTag(org.astryx.platform.R.id.astryx_scroll_hub, it)
      view.setOnScrollChangeListener(it)
    }
    hub.listeners.add(listener)
  }

  internal fun removeListener(view: View, listener: (AstryxScrollSample) -> Unit) {
    val hub = view.getTag(org.astryx.platform.R.id.astryx_scroll_hub) as? Hub ?: return
    hub.listeners.remove(listener)
    if (hub.listeners.isEmpty()) {
      view.setOnScrollChangeListener(null)
      view.setTag(org.astryx.platform.R.id.astryx_scroll_hub, null)
    }
  }

  private class Hub(private val view: View) : View.OnScrollChangeListener {
    val listeners = LinkedHashSet<(AstryxScrollSample) -> Unit>()

    override fun onScrollChange(v: View, scrollX: Int, scrollY: Int, oldScrollX: Int, oldScrollY: Int) {
      if (scrollY == oldScrollY) return
      val sample = AstryxScrollSample(scrollY, scrollY - oldScrollY, contentHeightOf(view), viewportHeightOf(view))
      for (listener in listeners.toList()) listener(sample)
    }
  }
}

/**
 * A consumer's scroll target under [root]: resolves [nativeId] (or the fallback) now and on every layout of [root] while
 * attached, follows the resolved view's scroll with [listener], and reports a change of view with [onTargetChanged]
 * (null = none). Call [attach] when the consumer is in the window and [detach] when it leaves.
 */
internal class AstryxScrollTarget(
    private val root: View,
    private val listener: (AstryxScrollSample) -> Unit,
    private val onTargetChanged: (View?) -> Unit = {},
) {
  var nativeId: String? = null
    set(value) {
      if (field == value) return
      field = value
      if (attached) resolveNow()
    }

  /** The resolved scroll view, if any. */
  var view: View? = null
    private set

  private var attached = false
  private val layoutListener = ViewTreeObserver.OnGlobalLayoutListener { resolveNow() }
  private val resolveLater = Runnable { resolveNow() }
  /** One deferred re-resolve per attach (a view that stays detached must not turn it into a post every frame). */
  private var retryPosted = false

  fun attach() {
    if (attached) return
    attached = true
    retryPosted = false
    root.viewTreeObserver.addOnGlobalLayoutListener(layoutListener)
    resolveNow()
  }

  fun detach() {
    if (!attached) return
    attached = false
    root.removeCallbacks(resolveLater)
    if (root.viewTreeObserver.isAlive) root.viewTreeObserver.removeOnGlobalLayoutListener(layoutListener)
    setView(null)
  }

  /** Re-resolves now (a tab became visible, content mounted). */
  fun resolveNow() {
    if (!attached) return
    val next = AstryxScrollTargets.resolve(root, nativeId)
    // A view that left the window or the root no longer counts. One not attached yet is a root attached before its
    // children (a ViewGroup's onAttachedToWindow runs before its children's: a pushed screen arrives with its content
    // already mounted, and no later layout pass may come to resolve it): resolve again once this attach has finished.
    if (next != null && !next.isAttachedToWindow && !retryPosted) {
      retryPosted = true
      root.post(resolveLater)
    }
    setView(if (next != null && next.isAttachedToWindow) next else null)
  }

  fun scrollToTop(animated: Boolean = true) {
    resolveNow()
    view?.let { AstryxScrollTargets.scrollToTop(it, animated) }
  }

  /**
   * The resolved view left the window: resolve again on the next frame. A fragment transition ends without a layout pass
   * of [root] (the leaving page's view goes in endViewTransition), so a view resolved while the transition ran (the
   * leaving page's list, still shown then) would otherwise stay the target after it is gone.
   */
  private val viewAttachListener =
      object : View.OnAttachStateChangeListener {
        override fun onViewAttachedToWindow(v: View) = Unit

        override fun onViewDetachedFromWindow(v: View) {
          if (!attached || v !== view) return
          root.removeCallbacks(resolveLater)
          root.post(resolveLater)
        }
      }

  private fun setView(next: View?) {
    val previous = view
    if (previous === next) return
    previous?.let {
      AstryxScrollTargets.removeListener(it, listener)
      it.removeOnAttachStateChangeListener(viewAttachListener)
    }
    view = next
    next?.let {
      AstryxScrollTargets.addListener(it, listener)
      it.addOnAttachStateChangeListener(viewAttachListener)
    }
    onTargetChanged(next)
  }
}
