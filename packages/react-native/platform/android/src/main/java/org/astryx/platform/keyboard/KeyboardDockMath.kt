// Copyright (c) Meta Platforms, Inc. and affiliates.

package org.astryx.platform.keyboard

import kotlin.math.abs
import kotlin.math.max
import kotlin.math.min

/**
 * The keyboard dock's arithmetic on Android (AstryxKeyboardDock.kt), pure so the JVM tests pin it. Every length is in
 * pixels of one window; "inset" is how far the dock's children stand above the dock's bottom edge (its bottom padding).
 *
 * React lays the dock out with a bottom padding (`bottomInset`, set from JavaScript at a keyboard change's start and end,
 * never per frame); the dock moves itself by `translationY` so its children stand where the IME's ANIMATED top puts them
 * on every frame of WindowInsetsAnimationCompat, whatever React's padding is at that instant — before the padding of a
 * show arrives (the children rise with the IME from their rest), and after it (the padding is already the end overlap:
 * the dock is held down by what the IME has not yet risen). Once the IME has settled and React's padding matches, the
 * translation is 0: the laid-out position is the rest (keyboard hidden) or raised one (keyboard up), as before.
 */
internal object KeyboardDockMath {
  /** How much of the dock's frame an IME whose bottom inset is [imeBottom] covers: its bottom against the IME's top. */
  fun overlap(dockBottom: Float, windowHeight: Float, imeBottom: Float): Float {
    if (imeBottom <= 0f || windowHeight <= 0f) return 0f
    return max(0f, dockBottom - (windowHeight - imeBottom))
  }

  /**
   * Where the children stand now: above the IME's current top where it covers more than the rest, else at the rest.
   * [overlapNow] is the overlap of the IME as drawn this frame, [overlapFull] the overlap of the fully shown IME (0 when
   * none is known). Where the shown IME covers less than the rest (a dock already lifted part of the way: JavaScript pads
   * by the overlap, not the rest, while a docked IME is up) the floor eases from the rest to that overlap with the IME's
   * progress, so both ends meet React's layout exactly.
   */
  fun desiredInset(rest: Float, overlapNow: Float, overlapFull: Float): Float {
    val safeRest = max(0f, rest)
    val now = max(0f, overlapNow)
    if (overlapFull <= 0f) return max(safeRest, now)
    val floor = min(safeRest, overlapFull)
    val progress = (now / overlapFull).coerceIn(0f, 1f)
    return max(floor + (safeRest - floor) * (1f - progress), now)
  }

  /**
   * How far the children's bottom edge may move DOWN before it meets the IME's drawn top: the inset they stand at now
   * ([desiredInset]) less the overlap of the IME as drawn this frame. A drag inside the dock that carries the content
   * down (a sheet's grabber) stays within it, so the content never goes under the IME (AstryxDragSnap's IME hold).
   */
  fun clearance(desiredInset: Float, overlapNow: Float): Float = max(0f, desiredInset - max(0f, overlapNow))

  /**
   * The dock's translation: React's laid-out inset minus the wanted one (positive moves down). Outside an IME animation
   * a difference within [snap] is rounding between the dp JavaScript laid out and the pixels measured here: 0.
   */
  fun translation(laidOutInset: Float, desiredInset: Float, isAnimating: Boolean, snap: Float): Float {
    val t = laidOutInset - desiredInset
    if (!isAnimating && abs(t) <= snap) return 0f
    return t
  }
}
