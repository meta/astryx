// Copyright (c) Meta Platforms, Inc. and affiliates.

// The native swipe row's gesture decisions as pure functions (no Android dependency), the Kotlin twin of
// common/cpp/AstryxControls/AstryxSwipeRowRules.h (iOS); SwipeRowRulesTest.kt holds the same cases. Sides are logical:
// the leading side is uncovered by a drag toward the inline end, the back direction. Rules per side (the view's
// `leadingDrag` / `trailingDrag`, revision 2): PANEL — a closed row takes a drag toward the side when it has a panel;
// NONE — a closed row never takes it (the parent keeps it; snapTo still opens the side and a row open on it drags
// closed); HOLD — taken even without a panel, and the row only rubber-bands. An open row takes either direction (closes
// first); a drag is bound to one side and never crosses past closed. Android's system back gesture is an edge gesture
// with its own exclusion rects, unchanged by these rules.
package org.astryx.platform.gestures

import kotlin.math.abs
import kotlin.math.max
import kotlin.math.min

internal object SwipeRowRules {
  enum class DragRule { PANEL, NONE, HOLD }

  data class Sides(
    val leadingWidth: Double,
    val trailingWidth: Double,
    val leading: DragRule = DragRule.PANEL,
    val trailing: DragRule = DragRule.PANEL,
    val isRTL: Boolean = false,
  )

  enum class Release { CLOSED, OPEN, OUT }

  const val CLOSED_EPSILON = 0.5

  fun leadingSign(isRTL: Boolean): Double = if (isRTL) -1.0 else 1.0

  /** The prop's value ('panel', 'none', 'hold'); anything else is PANEL. */
  fun ruleOf(value: String?): DragRule =
    when (value) {
      "none" -> DragRule.NONE
      "hold" -> DragRule.HOLD
      else -> DragRule.PANEL
    }

  /** The side a drag is bound to (true: leading): where an open row is, else the drag's horizontal direction. */
  fun dragIsLeading(offset: Double, dx: Double, isRTL: Boolean): Boolean =
    if (abs(offset) > CLOSED_EPSILON) offset * leadingSign(isRTL) > 0 else dx * leadingSign(isRTL) > 0

  /** Whether the row takes a drag of (dx, dy) past the axis lock: horizontal, then an open row takes it, else the side's rule. */
  fun panBegins(dx: Double, dy: Double, offset: Double, isMoving: Boolean, sides: Sides): Boolean {
    if (abs(dx) <= abs(dy)) return false
    if (abs(offset) > CLOSED_EPSILON || isMoving) return true
    val leading = dx * leadingSign(sides.isRTL) > 0
    return when (if (leading) sides.leading else sides.trailing) {
      DragRule.NONE -> false
      DragRule.HOLD -> true
      DragRule.PANEL -> (if (leading) sides.leadingWidth else sides.trailingWidth) > 0
    }
  }

  /** Whether a drag bound to `leading` that began `base` open on that side may open the row. */
  fun dragOpens(leading: Boolean, base: Double, sides: Sides): Boolean {
    val width = if (leading) sides.leadingWidth else sides.trailingWidth
    if (width <= 0) return false
    return when (if (leading) sides.leading else sides.trailing) {
      DragRule.PANEL -> true
      DragRule.NONE -> base > CLOSED_EPSILON
      DragRule.HOLD -> false
    }
  }

  /** Whether a drag bound to `leading` from closed rubber-bands in place (HOLD). */
  fun dragHolds(leading: Boolean, base: Double, sides: Sides): Boolean =
    (if (leading) sides.leading else sides.trailing) == DragRule.HOLD && base <= CLOSED_EPSILON

  /** The row's travel toward its bound side (≥ 0): free to the commit point, resisted past it; a held side rubber-bands. */
  fun dragTravel(fingerTowardSide: Double, base: Double, opens: Boolean, holds: Boolean, commitPoint: Double, resistance: Double, holdCap: Double): Double {
    if (holds) return min(max(0.0, fingerTowardSide) * resistance, holdCap)
    if (!opens) return 0.0
    val raw = max(0.0, fingerTowardSide + base)
    return if (raw <= commitPoint) raw else commitPoint + (raw - commitPoint) * resistance
  }

  /** Where a released drag goes: out past the commit point or on a fling, open past the rest fraction, else closed. */
  fun release(opens: Boolean, panelWidth: Double, raw: Double, commitPoint: Double, velocityTowardSide: Double, flingVelocity: Double, flingMin: Double, reveal: Boolean, restFraction: Double): Release {
    if (!opens || panelWidth <= 0) return Release.CLOSED
    val flung = velocityTowardSide >= flingVelocity && raw >= flingMin
    if (raw >= commitPoint || flung) return Release.OUT
    if (reveal && raw >= panelWidth * restFraction) return Release.OPEN
    return Release.CLOSED
  }
}
