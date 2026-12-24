// Copyright (c) Meta Platforms, Inc. and affiliates.

// AstryxCoverRowView (Android): a list row that leaves its covered parts out of the accessibility tree.
//
// A pinned sticky header is drawn over the rows scrolled under it. Android's accessibility tree has every view in the
// window, so TalkBack reaches the parts of a row that lie behind the header: a swipe back from the first row in view
// passes them before it reaches the header, and TalkBack orders the screen heading after them. While `coverBottom` is 0
// or more (the header's bottom edge in this row's coordinates, in px here), a view inside whose bounds end at or above
// that edge is left out of the accessibility tree. It changes nothing on the view: it is left out of this row's own
// accessibility children (addChildrenForAccessibility) and, where its nearest ancestor with an accessibility node is
// inside the row, out of that ancestor's node children (a delegate that wraps the ancestor's own delegate and removes
// the covered children after it built the node). Off (−1), detached or recycled, every delegate goes back; attached
// again, the row covers again.
//
// Bounded: a row with more than MAX_NODES views is not covered (one log line), so the walk never stalls the UI thread.
// The screen's list cell renderer sets the edge only while the scroll rests, and only on the rows that cross it.
package org.astryx.platform.accessibility

import android.graphics.Rect
import android.os.Build
import android.util.Log
import android.view.View
import android.view.ViewGroup
import android.view.accessibility.AccessibilityEvent
import android.view.accessibility.AccessibilityManager
import android.view.accessibility.AccessibilityNodeInfo
import android.view.accessibility.AccessibilityNodeProvider
import android.os.Bundle
import com.facebook.react.module.annotations.ReactModule
import com.facebook.react.uimanager.PixelUtil
import com.facebook.react.uimanager.ThemedReactContext
import com.facebook.react.uimanager.annotations.ReactProp
import com.facebook.react.views.view.ReactViewGroup
import com.facebook.react.views.view.ReactViewManager
import java.lang.ref.WeakReference
import org.astryx.platform.seam.AstryxCoverRowViewHost

/** Public: the view `AstryxCoverRowViewManager` creates; its type is in that manager's public signature (React Native's component contract, not a host API). */
public class AstryxCoverRowView(context: ThemedReactContext) : ReactViewGroup(context) {
  /** The covering edge in this row's coordinates, in px; negative: off. */
  internal var coverBottomPx: Float = -1f
    private set

  internal fun setCoverBottom(dp: Double) {
    val px = if (dp < 0) -1f else PixelUtil.toPixelFromDIP(dp)
    if (px == coverBottomPx) return
    coverBottomPx = px
    apply()
  }

  /** Views left out of this row's own accessibility children. */
  private val coveredHere = HashSet<View>()

  /** Ancestors inside the row whose node children lose covered views: each holds its own delegate and the covered children. */
  private val pruned = HashMap<View, CoverDelegate>()

  private val rect = Rect()

  /** Whether this row said once that it is too large to cover. */
  private var loggedLimit = false

  /** Whether the last walk stopped at the limit (nothing covered). */
  internal var overLimit = false
    private set

  /** Recomputes which views the edge covers: at most MAX_NODES views, on a prop change (the scroll at rest). */
  internal fun apply() {
    restore()
    overLimit = false
    if (coverBottomPx < 0 || !isAttachedToWindow) return
    val covered = HashMap<View, View?>() // covered view -> its nearest ancestor with a node inside the row (null: this row)
    var count = 0
    val stack = ArrayDeque<Pair<View, View?>>()
    for (i in childCount - 1 downTo 0) stack.addLast(getChildAt(i) to null)
    while (stack.isNotEmpty()) {
      val (view, axParent) = stack.removeLast()
      count++
      if (count > MAX_NODES) {
        overLimit = true
        if (!loggedLimit) {
          loggedLimit = true
          Log.w(TAG, "a covered row has more than $MAX_NODES views; its covered parts stay in the accessibility tree")
        }
        return
      }
      if (view.visibility != View.VISIBLE) continue
      rect.set(0, 0, view.width, view.height)
      offsetDescendantRectToMyCoords(view, rect)
      val important = view.isImportantForAccessibility
      if (rect.bottom <= coverBottomPx && (important || view !is ViewGroup)) {
        covered[view] = axParent
        continue
      }
      if (view is ViewGroup) {
        val parentForChildren = if (important) view else axParent
        for (i in view.childCount - 1 downTo 0) stack.addLast(view.getChildAt(i) to parentForChildren)
      }
    }
    for ((view, axParent) in covered) {
      if (axParent == null) {
        coveredHere.add(view)
      } else {
        // Below Android 10 a view's own delegate cannot be read through public API, so it is never replaced there: a
        // covered child of a view with its own node stays in the tree.
        val delegate = pruned[axParent] ?: CoverDelegate.install(axParent, this)?.also { pruned[axParent] = it } ?: continue
        delegate.covered.add(WeakReference(view))
      }
    }
    if (covered.isNotEmpty()) notifyChanged()
  }

  /** Puts every delegate back and forgets the covered views. */
  internal fun restore() {
    val had = coveredHere.isNotEmpty() || pruned.isNotEmpty()
    coveredHere.clear()
    for ((view, delegate) in pruned) delegate.uninstall(view)
    pruned.clear()
    if (had) notifyChanged()
  }

  override fun addChildrenForAccessibility(outChildren: ArrayList<View>) {
    val start = outChildren.size
    super.addChildrenForAccessibility(outChildren)
    if (coveredHere.isEmpty()) return
    var i = outChildren.size - 1
    while (i >= start) {
      if (outChildren[i] in coveredHere) outChildren.removeAt(i)
      i--
    }
  }

  override fun onAttachedToWindow() {
    super.onAttachedToWindow()
    if (coverBottomPx >= 0) apply()
  }

  override fun onDetachedFromWindow() {
    restore()
    super.onDetachedFromWindow()
  }

  /** Whether `view` is inside this row now (a covered view the row still holds). */
  internal fun holds(view: View): Boolean {
    var at = view.parent
    while (at != null) {
      if (at === this) return true
      at = at.parent
    }
    return false
  }

  private fun notifyChanged() {
    val manager = context.getSystemService(android.content.Context.ACCESSIBILITY_SERVICE) as? AccessibilityManager
    if (manager?.isEnabled != true) return
    val event = AccessibilityEvent.obtain(AccessibilityEvent.TYPE_WINDOW_CONTENT_CHANGED)
    event.contentChangeTypes = AccessibilityEvent.CONTENT_CHANGE_TYPE_SUBTREE
    parent?.requestSendAccessibilityEvent(this, event)
  }

  /** The engine-neutral seam (org.astryx.platform.seam): `coverBottom` writes this view's state. */
  internal val host: AstryxCoverRowViewHost =
      object : AstryxCoverRowViewHost {
        override var coverBottom: Double
          get() = if (coverBottomPx < 0) -1.0 else PixelUtil.toDIPFromPixel(coverBottomPx).toDouble()
          set(value) {
            this@AstryxCoverRowView.setCoverBottom(value)
          }
      }

  internal companion object {
    const val TAG = "AstryxCoverRow"
    /** The most views a covered row walks; a larger row is not covered. */
    const val MAX_NODES = 300
  }
}

/**
 * The delegate a covering row puts on an ancestor inside it: everything goes to the ancestor's own delegate (or the
 * default), and the node it builds loses the covered children while the row still covers them.
 */
internal class CoverDelegate private constructor(
    private val original: View.AccessibilityDelegate?,
    row: AstryxCoverRowView,
) : View.AccessibilityDelegate() {
  private val row = WeakReference(row)
  val covered = ArrayList<WeakReference<View>>()

  override fun onInitializeAccessibilityNodeInfo(host: View, info: AccessibilityNodeInfo) {
    if (original != null) original.onInitializeAccessibilityNodeInfo(host, info)
    else super.onInitializeAccessibilityNodeInfo(host, info)
    val row = row.get() ?: return
    if (row.coverBottomPx < 0 || !row.holds(host)) return
    for (ref in covered) {
      val view = ref.get() ?: continue
      if (row.holds(view)) info.removeChild(view)
    }
  }

  override fun sendAccessibilityEvent(host: View, eventType: Int) {
    if (original != null) original.sendAccessibilityEvent(host, eventType) else super.sendAccessibilityEvent(host, eventType)
  }

  override fun sendAccessibilityEventUnchecked(host: View, event: AccessibilityEvent) {
    if (original != null) original.sendAccessibilityEventUnchecked(host, event)
    else super.sendAccessibilityEventUnchecked(host, event)
  }

  override fun dispatchPopulateAccessibilityEvent(host: View, event: AccessibilityEvent): Boolean =
      original?.dispatchPopulateAccessibilityEvent(host, event) ?: super.dispatchPopulateAccessibilityEvent(host, event)

  override fun onPopulateAccessibilityEvent(host: View, event: AccessibilityEvent) {
    if (original != null) original.onPopulateAccessibilityEvent(host, event) else super.onPopulateAccessibilityEvent(host, event)
  }

  override fun onInitializeAccessibilityEvent(host: View, event: AccessibilityEvent) {
    if (original != null) original.onInitializeAccessibilityEvent(host, event)
    else super.onInitializeAccessibilityEvent(host, event)
  }

  override fun onRequestSendAccessibilityEvent(host: ViewGroup, child: View, event: AccessibilityEvent): Boolean =
      original?.onRequestSendAccessibilityEvent(host, child, event)
          ?: super.onRequestSendAccessibilityEvent(host, child, event)

  override fun performAccessibilityAction(host: View, action: Int, args: Bundle?): Boolean =
      original?.performAccessibilityAction(host, action, args) ?: super.performAccessibilityAction(host, action, args)

  override fun getAccessibilityNodeProvider(host: View): AccessibilityNodeProvider? =
      if (original != null) original.getAccessibilityNodeProvider(host) else super.getAccessibilityNodeProvider(host)

  override fun addExtraDataToAccessibilityNodeInfo(
      host: View,
      info: AccessibilityNodeInfo,
      extraDataKey: String,
      arguments: Bundle?,
  ) {
    if (original != null) original.addExtraDataToAccessibilityNodeInfo(host, info, extraDataKey, arguments)
    else super.addExtraDataToAccessibilityNodeInfo(host, info, extraDataKey, arguments)
  }

  /** Puts the ancestor's own delegate back, unless something replaced this one since. */
  fun uninstall(view: View) {
    covered.clear()
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q && view.accessibilityDelegate === this) {
      view.accessibilityDelegate = original
    }
  }

  companion object {
    /**
     * Wraps the view's own delegate, read through public API (Android 10 and later). Earlier there is no public read, and
     * the view keeps its own delegate (null: not installed).
     */
    fun install(view: View, row: AstryxCoverRowView): CoverDelegate? {
      if (Build.VERSION.SDK_INT < Build.VERSION_CODES.Q) return null
      val delegate = CoverDelegate(view.accessibilityDelegate, row)
      view.accessibilityDelegate = delegate
      return delegate
    }
  }
}

/**
 * The view manager: a ReactViewManager (every View prop kept) with `coverBottom`.
 *
 * Public: the view manager of the native component `AstryxCoverRowView`, created by name through the package; its contract is the component spec.
 */
@ReactModule(name = AstryxCoverRowViewManager.NAME)
public class AstryxCoverRowViewManager : ReactViewManager() {
  override fun getName(): String = NAME

  override fun createViewInstance(context: ThemedReactContext): ReactViewGroup = AstryxCoverRowView(context)

  @ReactProp(name = "coverBottom", defaultDouble = -1.0)
  public fun setCoverBottom(view: ReactViewGroup, value: Double) {
    (view as? AstryxCoverRowView)?.host?.coverBottom = value
  }

  override fun prepareToRecycleView(reactContext: ThemedReactContext, view: ReactViewGroup): ReactViewGroup? {
    uncover(view)
    return super.prepareToRecycleView(reactContext, view)
  }

  /** A row going back to the pool covers nothing (its next use sets its own edge). */
  internal fun uncover(view: ReactViewGroup) {
    (view as? AstryxCoverRowView)?.let {
      it.setCoverBottom(-1.0)
      it.restore()
    }
  }

  internal companion object {
    const val NAME = "AstryxCoverRowView"
  }
}
