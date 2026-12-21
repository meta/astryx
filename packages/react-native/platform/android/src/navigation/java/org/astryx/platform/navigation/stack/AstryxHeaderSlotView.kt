// Copyright (c) Meta Platforms, Inc. and affiliates.

// Lab code: not a support claim. A header slot: the React subtree of `headerTitle`/`headerLeft`/`headerRight` given as
// React, a child of `AstryxStackScreen` that the screen's app bar hosts (`title` in place of the title, `left` after
// the navigation icon and left items, `right` before the action items). Its size is its content's (the router lays it
// out absolutely at the screen's origin with no size of its own); the app bar shows it at that size. Its shared C++
// shadow node
// (common/cpp/AstryxNavigation) keeps `contentOffset` as state: where the bar shows the content minus where the slot lays
// out, so `measure` and press regions of its descendants are the bar's. The app bar reports it on every layout.
package org.astryx.platform.navigation.stack

import org.astryx.platform.seam.AstryxHeaderSlotHost
import org.astryx.platform.seam.AstryxHeaderSlotSeamSlot
import android.content.Context
import android.view.View
import com.facebook.react.bridge.Arguments
import com.facebook.react.uimanager.PixelUtil
import com.facebook.react.uimanager.ReactStylesDiffMap
import com.facebook.react.uimanager.StateWrapper
import com.facebook.react.uimanager.ThemedReactContext
import com.facebook.react.uimanager.annotations.ReactProp
import com.facebook.react.views.view.ReactViewGroup
import com.facebook.react.views.view.ReactViewManager
import org.astryx.platform.navigation.StateFeedbackGate

public class AstryxHeaderSlotView(context: Context) : ReactViewGroup(context), AstryxHeaderSlotHost {
  /** The slot (AstryxHeaderSlotHost's prop). */
  override var slot: AstryxHeaderSlotSeamSlot = AstryxHeaderSlotSeamSlot.TITLE
    set(value) {
      field = value
      slotName = value.wire
    }

  /** `title`, `left` or `right`. */
  internal var slotName: String = "title"
    private set(value) {
      val next = if (value == "left" || value == "right") value else "title"
      if (field == next) return
      field = next
      hostedBy?.slotKindChanged(this)
    }

  /** The app bar hosting it (set when the screen hands it over). */
  internal var hostedBy: AstryxScreenAppBar? = null

  private var stateWrapper: StateWrapper? = null
  private val offsets = SlotOffsetSender()

  internal fun setStateWrapper(wrapper: StateWrapper?) {
    stateWrapper = wrapper
    offsets.wrapperArrived(wrapper != null)?.let { send(it) }
  }

  /** Where the bar shows the slot, in px relative to the screen (its laid-out origin: the router puts it at 0, 0). */
  internal fun reportContentOffset(xPx: Float, yPx: Float) {
    offsets.report(ContentOffset(PixelUtil.toDIPFromPixel(xPx), PixelUtil.toDIPFromPixel(yPx)))?.let { send(it) }
  }

  private fun send(offset: ContentOffset) {
    stateWrapper?.updateState(
        Arguments.createMap().apply {
          putMap("contentOffset", Arguments.createMap().apply {
            putDouble("x", offset.x.toDouble())
            putDouble("y", offset.y.toDouble())
          })
        })
  }

  override fun onSizeChanged(w: Int, h: Int, oldw: Int, oldh: Int) {
    super.onSizeChanged(w, h, oldw, oldh)
    // Fabric laid the slot out at a new size: its holder in the toolbar measures again.
    (parent as? View)?.requestLayout()
  }
}

internal class AstryxHeaderSlotManager : ReactViewManager() {
  override fun getName(): String = NAME

  override fun createViewInstance(context: ThemedReactContext): ReactViewGroup = AstryxHeaderSlotView(context)

  override fun prepareToRecycleView(reactContext: ThemedReactContext, view: ReactViewGroup): ReactViewGroup? = null

  override fun updateState(view: ReactViewGroup, props: ReactStylesDiffMap?, stateWrapper: StateWrapper?): Any? {
    (view as? AstryxHeaderSlotView)?.setStateWrapper(stateWrapper)
    return null
  }

  @ReactProp(name = "slot")
  fun setSlot(view: ReactViewGroup, value: String?) {
    (view as? AstryxHeaderSlotView)?.slot = AstryxHeaderSlotSeamSlot.fromWire(value)
  }

  override fun onAfterUpdateTransaction(view: ReactViewGroup) {
    super.onAfterUpdateTransaction(view)
    (view as? AstryxHeaderSlotView)?.didUpdateProps()
  }

  companion object {
    const val NAME = "AstryxHeaderSlot"
  }
}

/** A header slot's content offset (dp), as sent to its shadow node's state. */
internal data class ContentOffset(val x: Float, val y: Float) {
  /** Half a dp or more on either axis (smaller is rounding between px and dp). */
  fun differsFrom(other: ContentOffset): Boolean = kotlin.math.abs(x - other.x) >= 0.5f || kotlin.math.abs(y - other.y) >= 0.5f
}

/**
 * Decides which content offset a header slot sends to its shadow node's state, and when. Every UPDATE_STATE mount hands
 * the view a new wrapper, including the echo of its own send; sending again on each one kept an idle Android Home
 * committing once per frame. So the offset is sent on the first wrapper since the view had none (a fresh shadow node)
 * and when the bar moves the slot by half a dp or more (large title, rotation, insets), never on each wrapper.
 */
internal class SlotOffsetSender {
  private val gate = StateFeedbackGate<ContentOffset> { sent, next -> next.differsFrom(sent) }
  /** The bar's latest offset (dp), or null before its first layout. */
  private var latest: ContentOffset? = null

  /** A mount delivered the view's wrapper ([present] false: it was dropped). Returns the offset to send now, or null. */
  fun wrapperArrived(present: Boolean): ContentOffset? {
    if (!gate.wrapperArrived(present)) return null
    return latest?.takeIf { gate.offer(it) }
  }

  /** The bar laid the slot out at [offset]. Returns it when it is to be sent now. */
  fun report(offset: ContentOffset): ContentOffset? {
    latest = offset
    return offset.takeIf { gate.offer(it) }
  }
}
