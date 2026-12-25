// Copyright (c) Meta Platforms, Inc. and affiliates.

// AstryxCoverRowView (Android): a list row that gives TalkBack only its parts a pinned sticky header does not cover.
//
// A pinned sticky header is drawn over the rows scrolled under it. Android's accessibility tree has every view in the
// window, so TalkBack reaches the parts of a row that lie behind the header, and it orders the screen heading after a
// row whose bounds start above it. While `coverBottom` is 0 or more (the header's bottom edge in this row's
// coordinates), the row answers for its own accessibility tree through an AccessibilityNodeProvider of its own:
//  - a view inside that ends at or above the edge is not in the tree;
//  - a view with an accessibility node that crosses the edge is a virtual node of this row: a copy of the node the view
//    builds itself, with its bounds clipped to the part below the edge; its actions go to the view;
//  - a view below the edge is in the tree as itself, with everything inside it;
//  - an edge at or below the row's bottom leaves the whole row out.
// It changes nothing on the views inside, their delegates included. A crossing view that scrolls, edits text, is a live
// region or has a node provider of its own stays in the tree as itself, uncovered. A row with more than MAX_NODES views
// is not covered (one log line).
//
// TalkBack scrolls the list itself as its focus moves, and a tree that takes nodes away under that scroll sends its focus
// back to the header and skips rows. So once TalkBack's focus is on a row of a list, that list's rows only give nodes
// back: a request that covers less than the tree does now (−1, or an edge higher up) applies at once, and one that covers
// more waits until a finger touches a row of the list or explores it (a hover). −2 (the screen is not focused) clears at
// once and ends the hold. A detached or recycled row covers nothing.
package org.astryx.platform.accessibility

import android.graphics.Rect
import android.os.Build
import android.os.Bundle
import android.util.Log
import android.view.MotionEvent
import android.view.View
import android.view.ViewGroup
import android.view.accessibility.AccessibilityEvent
import android.view.accessibility.AccessibilityManager
import android.view.accessibility.AccessibilityNodeInfo
import android.view.accessibility.AccessibilityNodeProvider
import android.widget.AbsListView
import android.widget.HorizontalScrollView
import android.widget.ScrollView
import com.facebook.react.uimanager.PixelUtil
import com.facebook.react.uimanager.ThemedReactContext
import com.facebook.react.uimanager.annotations.ReactProp
import com.facebook.react.views.view.ReactViewGroup
import com.facebook.react.views.view.ReactViewManager
import java.util.WeakHashMap
import org.astryx.platform.R
import org.astryx.platform.seam.AstryxCoverRowViewHost

/** Public: the view `AstryxCoverRowViewManager` creates; its type is in that manager's public signature (React Native's component contract, not a host API). */
public class AstryxCoverRowView(context: ThemedReactContext) : ReactViewGroup(context) {
  /** The edge asked for, in this row's coordinates, in px; −1: none; −2: clear at once. */
  internal var requestedPx: Float = -1f
    private set

  /** The edge the tree follows now (px; −1: none). */
  internal var appliedPx: Float = -1f
    private set

  /** One node of the covered tree: a view kept as itself, or a virtual node (a crossing view, clipped). */
  private class Entry(val view: View, val virtualId: Int, val children: List<Entry>)

  /** The covered tree's top level, null while uncovered; empty: the whole row is out. */
  private var tree: List<Entry>? = null
  private val virtuals = HashMap<Int, Entry>()
  private val virtualParents = HashMap<Int, Int>()
  /** One virtual id per view for the row's life, so TalkBack's focus stays on its view when the tree is rebuilt. */
  private val idOf = WeakHashMap<View, Int>()
  private var nextId = 0
  private var focusedVirtual = INVALID
  private val provider = CoverProvider()
  private val rect = Rect()
  private var loggedLimit = false

  /** Whether the last walk stopped at the limit (nothing covered). */
  internal var overLimit = false
    private set

  internal fun setCoverBottom(dp: Double) {
    val px =
        when {
          dp == CLEAR_DP -> CLEAR_PX
          dp < 0 -> -1f
          else -> PixelUtil.toPixelFromDIP(dp)
        }
    if (px == requestedPx && px != CLEAR_PX) return
    requestedPx = px
    if (px == CLEAR_PX) {
      listState()?.frozen = false
      uncover()
      return
    }
    if (listState()?.frozen == true && !coversLess(px)) {
      if (Log.isLoggable(TAG, Log.DEBUG)) Log.d(TAG, "held edge=$px (applied $appliedPx)")
      return
    }
    apply()
  }

  /** Whether an edge covers less of this row than the tree does now: it only gives nodes back. */
  private fun coversLess(px: Float): Boolean = tree != null && (px < 0 || px < appliedPx)

  /** Builds the tree for the requested edge (at most MAX_NODES views). */
  internal fun apply() {
    val edge = requestedPx
    if (edge < 0 || !isAttachedToWindow) {
      uncover()
      return
    }
    overLimit = false
    val built = ArrayList<Entry>()
    val focusedBefore = virtuals[focusedVirtual]
    virtuals.clear()
    virtualParents.clear()
    if (edge < height) {
      val walk = Walk(edge)
      walk.children(this, HOST, built)
      if (walk.count > MAX_NODES) {
        overLimit = true
        if (!loggedLimit) {
          loggedLimit = true
          Log.i(TAG, "a row with more than $MAX_NODES views is not covered")
        }
        uncover()
        return
      }
    }
    if (focusedBefore != null && focusedVirtual !in virtuals) {
      // The focused view is no longer a virtual node: TalkBack's focus on it ends.
      sendVirtualEvent(focusedVirtual, AccessibilityEvent.TYPE_VIEW_ACCESSIBILITY_FOCUS_CLEARED, focusedBefore.view)
      focusedVirtual = INVALID
    }
    setTree(built, edge)
    if (Log.isLoggable(TAG, Log.DEBUG)) Log.d(TAG, "cover edge=$edge height=$height tree=${describeTree()}")
  }

  /** Covers nothing: the row's own children are its accessibility children again. */
  internal fun uncover() {
    if (tree == null) return
    if (focusedVirtual != INVALID) {
      sendVirtualEvent(focusedVirtual, AccessibilityEvent.TYPE_VIEW_ACCESSIBILITY_FOCUS_CLEARED)
      focusedVirtual = INVALID
    }
    virtuals.clear()
    virtualParents.clear()
    setTree(null, -1f)
  }

  private fun setTree(next: List<Entry>?, edge: Float) {
    tree = next
    appliedPx = edge
    if (focusedVirtual != INVALID && focusedVirtual !in virtuals) focusedVirtual = INVALID
    notifyChanged()
  }

  private inner class Walk(val edge: Float) {
    var count = 0

    /** Adds the entries under `group` (this row or a crossing view) to `out`, in child order. */
    fun children(group: ViewGroup, parentVirtual: Int, out: MutableList<Entry>) {
      for (i in 0 until group.childCount) {
        if (count > MAX_NODES) return
        visit(group.getChildAt(i), parentVirtual, out)
      }
    }

    private fun visit(view: View, parentVirtual: Int, out: MutableList<Entry>) {
      count++
      if (view.visibility != View.VISIBLE) return
      if (view.importantForAccessibility == View.IMPORTANT_FOR_ACCESSIBILITY_NO_HIDE_DESCENDANTS) return
      rect.set(0, 0, view.width, view.height)
      offsetDescendantRectToMyCoords(view, rect)
      if (rect.bottom <= edge) return
      val important = view.isImportantForAccessibility
      val keeps = rect.top < edge && keepsItself(view)
      if (keeps && Log.isLoggable(TAG, Log.DEBUG)) Log.d(TAG, "keeps ${view.contentDescription ?: view.javaClass.simpleName} as itself")
      if (rect.top >= edge || keeps) {
        if (important || view !is ViewGroup) out.add(Entry(view, INVALID, emptyList()))
        else children(view, parentVirtual, out)
        return
      }
      if (!important) {
        if (view is ViewGroup) children(view, parentVirtual, out)
        return
      }
      val id = idOf.getOrPut(view) { nextId++ }
      val inner = ArrayList<Entry>()
      val entry = Entry(view, id, inner)
      virtuals[id] = entry
      virtualParents[id] = parentVirtual
      if (view is ViewGroup) children(view, id, inner)
      out.add(entry)
    }
  }

  /** A crossing view that stays as itself: one whose node a copy cannot stand for. */
  private fun keepsItself(view: View): Boolean =
      view is ScrollView ||
          view is HorizontalScrollView ||
          view is AbsListView ||
          view.canScrollHorizontally(1) ||
          view.canScrollHorizontally(-1) ||
          view.canScrollVertically(1) ||
          view.canScrollVertically(-1) ||
          view.onCheckIsTextEditor() ||
          view.accessibilityLiveRegion != View.ACCESSIBILITY_LIVE_REGION_NONE ||
          view.accessibilityNodeProvider != null

  override fun getAccessibilityNodeProvider(): AccessibilityNodeProvider? =
      if (tree != null) provider else super.getAccessibilityNodeProvider()

  override fun addChildrenForAccessibility(outChildren: ArrayList<View>) {
    if (tree == null) super.addChildrenForAccessibility(outChildren)
  }

  /**
   * Gives a virtual node the view's own bounds, clipped to the part below the edge: on screen, in its parent (this
   * row) and, from API 34, in the window (TalkBack reads each).
   */
  private fun clipBounds(view: View, source: AccessibilityNodeInfo, info: AccessibilityNodeInfo) {
    val at = IntArray(2)
    val bounds = Rect()
    getLocationOnScreen(at)
    source.getBoundsInScreen(bounds)
    bounds.top = maxOf(bounds.top, at[1] + appliedPx.toInt())
    info.setBoundsInScreen(bounds)
    // The view's own node gives its parent bounds in its own coordinates: the edge there is the edge less its top in the row.
    val inRow = Rect(0, 0, view.width, view.height)
    offsetDescendantRectToMyCoords(view, inRow)
    @Suppress("DEPRECATION") source.getBoundsInParent(bounds)
    bounds.top = maxOf(bounds.top, appliedPx.toInt() - inRow.top)
    @Suppress("DEPRECATION") info.setBoundsInParent(bounds)
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.UPSIDE_DOWN_CAKE) {
      getLocationInWindow(at)
      source.getBoundsInWindow(bounds)
      bounds.top = maxOf(bounds.top, at[1] + appliedPx.toInt())
      info.setBoundsInWindow(bounds)
    }
    if (Log.isLoggable(TAG, Log.DEBUG)) Log.d(TAG, "clip ${source.contentDescription}: ${bounds.toShortString()}")
  }

  private fun addEntries(info: AccessibilityNodeInfo, entries: List<Entry>) {
    for (entry in entries) {
      if (entry.virtualId == INVALID) info.addChild(entry.view) else info.addChild(this, entry.virtualId)
    }
  }

  private inner class CoverProvider : AccessibilityNodeProvider() {
    override fun createAccessibilityNodeInfo(virtualViewId: Int): AccessibilityNodeInfo? {
      val entries = tree ?: return null
      if (virtualViewId == HOST_VIEW_ID) {
        val info = AccessibilityNodeInfo.obtain(this@AstryxCoverRowView)
        onInitializeAccessibilityNodeInfo(info)
        addEntries(info, entries)
        return info
      }
      val entry = virtuals[virtualViewId] ?: return null
      val source = entry.view.createAccessibilityNodeInfo()
      val info = AccessibilityNodeInfo.obtain(this@AstryxCoverRowView, virtualViewId)
      copyNode(source, info)
      val parent = virtualParents[virtualViewId] ?: HOST
      if (parent == HOST) info.setParent(this@AstryxCoverRowView) else info.setParent(this@AstryxCoverRowView, parent)
      clipBounds(entry.view, source, info)
      info.isVisibleToUser = true
      val focused = focusedVirtual == virtualViewId
      info.isAccessibilityFocused = focused
      info.addAction(
          if (focused) AccessibilityNodeInfo.AccessibilityAction.ACTION_CLEAR_ACCESSIBILITY_FOCUS
          else AccessibilityNodeInfo.AccessibilityAction.ACTION_ACCESSIBILITY_FOCUS)
      addEntries(info, entry.children)
      return info
    }

    override fun performAction(virtualViewId: Int, action: Int, arguments: Bundle?): Boolean {
      if (virtualViewId == HOST_VIEW_ID) return performAccessibilityAction(action, arguments)
      val entry = virtuals[virtualViewId] ?: return false
      return when (action) {
        AccessibilityNodeInfo.ACTION_ACCESSIBILITY_FOCUS -> {
          if (focusedVirtual == virtualViewId) return false
          if (focusedVirtual != INVALID) {
            sendVirtualEvent(focusedVirtual, AccessibilityEvent.TYPE_VIEW_ACCESSIBILITY_FOCUS_CLEARED)
          }
          focusedVirtual = virtualViewId
          listState()?.frozen = true
          sendVirtualEvent(virtualViewId, AccessibilityEvent.TYPE_VIEW_ACCESSIBILITY_FOCUSED)
          true
        }
        AccessibilityNodeInfo.ACTION_CLEAR_ACCESSIBILITY_FOCUS -> {
          if (focusedVirtual != virtualViewId) return false
          focusedVirtual = INVALID
          sendVirtualEvent(virtualViewId, AccessibilityEvent.TYPE_VIEW_ACCESSIBILITY_FOCUS_CLEARED)
          true
        }
        else -> entry.view.performAccessibilityAction(action, arguments)
      }
    }

    override fun findFocus(focus: Int): AccessibilityNodeInfo? =
        if (focus == AccessibilityNodeInfo.FOCUS_ACCESSIBILITY && focusedVirtual != INVALID) {
          createAccessibilityNodeInfo(focusedVirtual)
        } else {
          null
        }
  }

  private fun sendVirtualEvent(virtualId: Int, type: Int, view: View? = virtuals[virtualId]?.view) {
    if (!accessibilityEnabled()) return
    val event = newEvent(type)
    event.setSource(this, virtualId)
    event.packageName = context.packageName
    view?.let { event.className = it.accessibilityClassName }
    parent?.requestSendAccessibilityEvent(this, event)
  }

  private fun notifyChanged() {
    if (!accessibilityEnabled()) return
    val event = newEvent(AccessibilityEvent.TYPE_WINDOW_CONTENT_CHANGED)
    event.contentChangeTypes = AccessibilityEvent.CONTENT_CHANGE_TYPE_SUBTREE
    parent?.requestSendAccessibilityEvent(this, event)
  }

  /** The public constructor is API 30; `obtain` serves the platform floor (API 24) below it. */
  private fun newEvent(type: Int): AccessibilityEvent =
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) AccessibilityEvent(type)
      else @Suppress("DEPRECATION") AccessibilityEvent.obtain(type)

  private fun accessibilityEnabled(): Boolean =
      (context.getSystemService(android.content.Context.ACCESSIBILITY_SERVICE) as? AccessibilityManager)?.isEnabled ==
          true

  /** TalkBack's focus entered a view inside: this list's rows add no cover until a finger touches or explores a row. */
  override fun onRequestSendAccessibilityEvent(child: View, event: AccessibilityEvent): Boolean {
    if (event.eventType == AccessibilityEvent.TYPE_VIEW_ACCESSIBILITY_FOCUSED) listState()?.frozen = true
    return super.onRequestSendAccessibilityEvent(child, event)
  }

  override fun dispatchTouchEvent(event: MotionEvent): Boolean {
    if (event.actionMasked == MotionEvent.ACTION_DOWN) listState()?.thaw()
    return super.dispatchTouchEvent(event)
  }

  /** TalkBack's touch exploration comes as hover events: a finger on the list ends the hold too. */
  override fun dispatchHoverEvent(event: MotionEvent): Boolean {
    if (event.actionMasked == MotionEvent.ACTION_HOVER_ENTER) listState()?.thaw()
    return super.dispatchHoverEvent(event)
  }

  override fun onAttachedToWindow() {
    super.onAttachedToWindow()
    listState()?.rows?.put(this, true)
    if (requestedPx >= 0 && listState()?.frozen != true) apply()
  }

  override fun onDetachedFromWindow() {
    cachedList?.rows?.remove(this)
    cachedList = null
    uncover()
    super.onDetachedFromWindow()
  }

  /** The rows of one list (the nearest scroll view around them), and whether TalkBack's focus holds their trees. */
  internal class ListState {
    val rows = WeakHashMap<AstryxCoverRowView, Boolean>()
    var frozen = false

    fun thaw() {
      if (!frozen) return
      frozen = false
      for (row in rows.keys.toList()) row.apply()
    }
  }

  private var cachedList: ListState? = null

  internal fun listState(): ListState? {
    cachedList?.let { return it }
    var at = parent
    while (at != null && at !is ScrollView) at = at.parent
    val list = at as? View ?: return null
    val state = (list.getTag(R.id.astryx_cover_list) as? ListState) ?: ListState().also { list.setTag(R.id.astryx_cover_list, it) }
    state.rows[this] = true
    cachedList = state
    return state
  }

  /** The covered tree as text (null: uncovered): a virtual node as `v<id>(label)[children]`, a view kept as itself by its label. */
  internal fun describeTree(): String? = tree?.joinToString(",") { describe(it) }

  private fun describe(entry: Entry): String {
    val label = entry.view.contentDescription ?: entry.view.javaClass.simpleName
    return if (entry.virtualId == INVALID) "$label" else "v${entry.virtualId}($label)[${entry.children.joinToString(",") { describe(it) }}]"
  }

  /** The engine-neutral seam (org.astryx.platform.seam): `coverBottom` writes this view's state. */
  internal val host: AstryxCoverRowViewHost =
      object : AstryxCoverRowViewHost {
        override var coverBottom: Double
          get() = if (requestedPx < 0) requestedPx.toDouble() else PixelUtil.toDIPFromPixel(requestedPx).toDouble()
          set(value) {
            this@AstryxCoverRowView.setCoverBottom(value)
          }
      }

  internal companion object {
    const val TAG = "AstryxCoverRow"
    /** The most views a covered row walks; a larger row is not covered. */
    const val MAX_NODES = 300
    const val CLEAR_DP = -2.0
    const val CLEAR_PX = -2f
    const val INVALID = -1
    const val HOST = AccessibilityNodeProvider.HOST_VIEW_ID

    /** Copies what TalkBack reads from a view's own node to the virtual node that stands for it. */
    fun copyNode(source: AccessibilityNodeInfo, info: AccessibilityNodeInfo) {
      info.packageName = source.packageName
      info.className = source.className
      info.text = source.text
      info.contentDescription = source.contentDescription
      info.error = source.error
      info.isEnabled = source.isEnabled
      info.isCheckable = source.isCheckable
      info.isChecked = source.isChecked
      info.isFocusable = source.isFocusable
      info.isFocused = source.isFocused
      info.isClickable = source.isClickable
      info.isLongClickable = source.isLongClickable
      info.isSelected = source.isSelected
      info.isScrollable = source.isScrollable
      info.isPassword = source.isPassword
      info.isEditable = source.isEditable
      info.isMultiLine = source.isMultiLine
      info.isDismissable = source.isDismissable
      info.isContentInvalid = source.isContentInvalid
      info.isContextClickable = source.isContextClickable
      info.inputType = source.inputType
      info.liveRegion = source.liveRegion
      info.collectionInfo = source.collectionInfo
      info.collectionItemInfo = source.collectionItemInfo
      info.rangeInfo = source.rangeInfo
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) info.hintText = source.hintText
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
        info.isHeading = source.isHeading
        info.isScreenReaderFocusable = source.isScreenReaderFocusable
        info.paneTitle = source.paneTitle
        info.tooltipText = source.tooltipText
      }
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) info.stateDescription = source.stateDescription
      info.isImportantForAccessibility = true
      info.extras.putAll(source.extras)
      for (action in source.actionList) {
        if (action.id == AccessibilityNodeInfo.ACTION_ACCESSIBILITY_FOCUS ||
            action.id == AccessibilityNodeInfo.ACTION_CLEAR_ACCESSIBILITY_FOCUS) {
          continue
        }
        info.addAction(action)
      }
    }
  }
}

/** Public: view manager of the native component `AstryxCoverRowView`, created through the package; its contract is the component spec. */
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
      it.uncover()
    }
  }

  internal companion object {
    const val NAME = "AstryxCoverRowView"
  }
}
