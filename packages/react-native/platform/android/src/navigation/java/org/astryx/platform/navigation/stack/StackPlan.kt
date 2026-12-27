// Copyright (c) Meta Platforms, Inc. and affiliates.

// Lab code: not a support claim. The Android stack host's decisions as pure functions (the navigation host contract),
// the twin of the iOS host's AstryxStackDecisions block (ios/navigation/AstryxStackHostView.mm) so both platforms classify
// a JavaScript change the same way. JVM-tested (src/navigation/test): no Android types here.
package org.astryx.platform.navigation.stack

/** How the native stack goes from what it shows to what the router lists. */
internal enum class StackChange {
  NONE,
  /** desired = current + one more on top */
  PUSH,
  /** desired is a shorter, non-empty prefix of current */
  POP,
  /** same depth, same screens below, a new top that was not in the stack */
  REPLACE,
  /** anything else (a reset): rebuilt from the common prefix without animation */
  SET,
}

/** The transition a screen's `animation` asks for. */
internal enum class StackAnimation {
  /** Material shared axis X (seekable on androidx.transition 1.5+: predictive back scrubs it). */
  DEFAULT,
  FADE,
  NONE;

  companion object {
    fun of(value: String?): StackAnimation =
        when (value) {
          "fade" -> FADE
          "none" -> NONE
          else -> DEFAULT
        }
  }
}

/** One fragment transition slot, as data (the host turns it into a Material/AndroidX transition). */
internal enum class TransitionKind {
  AXIS_FORWARD,
  AXIS_BACKWARD,
  FADE,
  /** `backPreview: 'shrink'`: the leaving top shrinks toward the trailing side over the screen it reveals (BackPreview). */
  SHRINK,
  /** The screen a shrink reveals: still, but with a seekable transition (HoldTransition) so the pop can be seeked. */
  HOLD,
  NONE;

  companion object {
    fun of(animation: StackAnimation, forward: Boolean): TransitionKind =
        when (animation) {
          StackAnimation.DEFAULT -> if (forward) AXIS_FORWARD else AXIS_BACKWARD
          StackAnimation.FADE -> FADE
          StackAnimation.NONE -> NONE
        }
  }
}

/**
 * The four fragment transition slots one change sets (FragmentManager reads `enter`/`exit` on a push and
 * `return`/`reenter` on a pop). `incoming*` belong to the screen arriving (or kept on top), `outgoing*` to the one it
 * covers or replaces.
 */
internal data class TransitionPlan(
    val incomingEnter: TransitionKind,
    val incomingReturn: TransitionKind,
    val outgoingExit: TransitionKind,
    val outgoingReenter: TransitionKind,
)

internal object StackPlan {
  /**
   * The app bar's laid-out height: its measured height while shown, none while hidden. React Native's touch targeting
   * ignores visibility, so a hidden bar with a frame would take the taps meant for the screen under it.
   */
  fun barFrameHeight(shown: Boolean, measuredHeight: Int): Int = if (shown) measuredHeight else 0

  /** One view's place in its parent for [layoutOrigin]: its laid-out left/top and the parent's scroll offsets. */
  data class LaidOut(val left: Int, val top: Int, val parentScrollX: Int = 0, val parentScrollY: Int = 0)

  /**
   * Where a view lies in its window by layout alone, from the view up to the window's root ([chain]: the view first):
   * the sum of each laid-out left/top less the parent's scroll. Translations are left out on purpose: an ancestor in an
   * enter animation (a presented route sliding up) is still on its way, and a safe area measured from where it is
   * mid-flight — getLocationInWindow — kept the part still below the window as a bottom inset for good. Trade-off: an
   * ancestor RESTING at a translated position (a sheet or drawer placed with a transform, a drag-to-dismiss held part
   * way) counts at its layout position; nothing in the stack places screens by transform at rest today. If one ever
   * does, keep getLocationInWindow and remeasure once the translation settles (a pre-draw check of the window location).
   */
  fun layoutOrigin(chain: List<LaidOut>): Pair<Int, Int> {
    var x = 0
    var y = 0
    for (view in chain) {
      x += view.left - view.parentScrollX
      y += view.top - view.parentScrollY
    }
    return x to y
  }

  /**
   * Where a screen's container lays its React screen view (px from the container's top): below a shown opaque small app
   * bar, the bar's height; otherwise at the container's top (a transparent or hidden bar, a large title: the content lies
   * under the bar).
   */
  fun screenTop(contentBelowBar: Boolean, barHeight: Int): Int = if (contentBelowBar) barHeight.coerceAtLeast(0) else 0

  /**
   * The app bar's live bottom edge in the React screen view's coordinates (px), what `onBarEdge` reports: the bar's laid-out
   * bottom moved by its translation (the large title's collapse translates the bar up by the collapsed amount), less where
   * the screen view lies in the container. Null when there is nothing to anchor to: no shown bar ([barShown] false or no
   * frame), or the content laid out below an opaque small bar ([contentBelowBar]: the bar never moves over it and its edge
   * is the screen view's top).
   */
  fun barEdgeInScreen(barShown: Boolean, contentBelowBar: Boolean, barTop: Int, barHeight: Int, barTranslationY: Float, screenTop: Int): Int? {
    if (!barShown || barHeight <= 0 || contentBelowBar) return null
    return (barTop + barHeight + kotlin.math.round(barTranslationY).toInt() - screenTop).coerceAtLeast(0)
  }

  /**
   * The React screen view's origin in the window (px): the container's layout origin ([containerChain]: the container
   * first, up to the window's root, as for [layoutOrigin]) plus [screenTop] inside it. The screen's shadow node is a
   * measuring root (RootNodeKind), so Fabric's measureInWindow inside it adds this (the shared state's contentOffset) to
   * the offset within the screen; without it a view below an opaque bar measured the bar's height short of the screen.
   */
  fun screenOriginInWindow(containerChain: List<LaidOut>, screenTop: Int): Pair<Int, Int> {
    val (x, y) = layoutOrigin(containerChain)
    return x to y + screenTop
  }

  /** The length of the common prefix of two stacks. */
  fun <T> commonPrefix(current: List<T>, desired: List<T>): Int {
    var common = 0
    while (common < current.size && common < desired.size && current[common] == desired[common]) common++
    return common
  }

  /** The same rule as iOS's AstryxStackClassify. */
  fun <T> classify(current: List<T>, desired: List<T>): StackChange {
    val common = commonPrefix(current, desired)
    if (common == current.size && common == desired.size) return StackChange.NONE
    if (desired.size == current.size + 1 && common == current.size) return StackChange.PUSH
    if (desired.isNotEmpty() && desired.size < current.size && common == desired.size) return StackChange.POP
    if (desired.isNotEmpty() && desired.size == current.size && common == desired.size - 1 && desired.last() !in current) {
      return StackChange.REPLACE
    }
    return StackChange.SET
  }

  /** A position of the stack for [remounted]: its tag, the route the screen there shows, and whether React still has it. */
  data class Slot(val tag: String, val routeKey: String, val mounted: Boolean)

  /**
   * The positions where React mounted a NEW screen view for the route the stack already shows there (a parent element
   * of the screen changed, so React replaced the native screen; its route key, order and the stack are the same). The
   * stack's fragment there adopts the new view in place instead of the change being read as a reset: a reset removed
   * and re-added every screen, the top one included. A position counts when its tags differ, the routes are the same,
   * the screen in the stack is no longer mounted, and the new view is not in the stack somewhere else. Pure.
   */
  fun remounted(current: List<Slot>, desired: List<Slot>): List<Int> {
    val inStack = current.map { it.tag }.toSet()
    return (0 until minOf(current.size, desired.size)).filter { i ->
      val shown = current[i]
      val wanted = desired[i]
      shown.tag != wanted.tag && shown.routeKey.isNotEmpty() && shown.routeKey == wanted.routeKey && !shown.mounted && wanted.tag !in inStack
    }
  }

  /**
   * Whether a screen fragment's view must be put back in the stack's container: the fragment is still in the stack
   * (added, not being removed) and its view has no parent. A screen's view is its container, one per screen, so when a
   * newer fragment of the same screen took it over, the older fragment's removal took it out of the container under the
   * newer one; the newer fragment then resumed with nothing on screen (a blank page). Pure.
   */
  fun needsReattach(hasView: Boolean, viewHasParent: Boolean, added: Boolean, removing: Boolean): Boolean = hasView && !viewHasParent && added && !removing

  /** A push, pop or replace animates when the host is on screen and already showed a screen; a reset never does. */
  fun animates(change: StackChange, onScreen: Boolean, currentCount: Int): Boolean {
    if (!onScreen || currentCount == 0) return false
    return change == StackChange.PUSH || change == StackChange.POP || change == StackChange.REPLACE
  }

  /**
   * The transitions of a push of a screen whose `animation` is [animation]. The pushed screen's animation governs the
   * push and its later pop (React Navigation's rule); a push that does not animate still sets the pop's slots, so the
   * later back animates.
   */
  fun push(animation: StackAnimation, animated: Boolean, shrinkBack: Boolean = false): TransitionPlan =
      TransitionPlan(
          incomingEnter = if (animated) TransitionKind.of(animation, true) else TransitionKind.NONE,
          // backPreview 'shrink' (Android): the later back shrinks this screen and reveals the one under it, which stays still.
          incomingReturn = if (shrinkBack) TransitionKind.SHRINK else TransitionKind.of(animation, false),
          outgoingExit = if (animated) TransitionKind.of(animation, true) else TransitionKind.NONE,
          outgoingReenter = if (shrinkBack) TransitionKind.HOLD else TransitionKind.of(animation, false),
      )

  /**
   * The transitions of a pop whose leaving top was pushed with [animation]: `incoming*` = the screen revealed
   * (`outgoingReenter` is unused), `outgoing*` = the leaving top (`outgoingExit` unused): the pop reads the top's
   * `return` and the revealed screen's `reenter`.
   */
  fun pop(animation: StackAnimation, animated: Boolean, shrinkBack: Boolean = false): TransitionPlan {
    if (!animated) return TransitionPlan(TransitionKind.NONE, TransitionKind.NONE, TransitionKind.NONE, TransitionKind.NONE)
    if (shrinkBack) return TransitionPlan(incomingEnter = TransitionKind.NONE, incomingReturn = TransitionKind.SHRINK, outgoingExit = TransitionKind.NONE, outgoingReenter = TransitionKind.HOLD)
    val kind = TransitionKind.of(animation, false)
    return TransitionPlan(incomingEnter = TransitionKind.NONE, incomingReturn = kind, outgoingExit = TransitionKind.NONE, outgoingReenter = kind)
  }

  /**
   * The transitions of a replace of the top by a screen with [animation]: as a push (`animationTypeForReplace: 'push'`)
   * or as a pop (`'pop'`: the new top comes in from the leading side while the old one leaves toward the trailing side).
   * `outgoingExit` is the old top's leaving slot whichever way FragmentManager removes it (its `exit` at the root, its
   * `return` above it: the host sets both from this value); `incomingReturn` is the new top's later pop.
   */
  fun replace(animation: StackAnimation, asPop: Boolean, animated: Boolean): TransitionPlan {
    val forward = !asPop
    return TransitionPlan(
        incomingEnter = if (animated) TransitionKind.of(animation, forward) else TransitionKind.NONE,
        incomingReturn = TransitionKind.of(animation, false),
        outgoingExit = if (animated) TransitionKind.of(animation, forward) else TransitionKind.NONE,
        outgoingReenter = TransitionKind.NONE,
    )
  }

  /**
   * The screens the stack showed at the last settle that are gone now, which the router still lists and has not been
   * told about: popped natively (system back, predictive back, the app bar's back button). Reported together in one
   * `onNativePop`, bottom to top.
   */
  fun <T> nativelyPopped(shown: List<T>, actual: List<T>, stillListed: (T) -> Boolean): List<T> =
      shown.filter { it !in actual && stillListed(it) }

  /**
   * Whether the host takes system back (the back button, the predictive back gesture, TalkBack's back) itself:
   * depth > 1 AND the router's `backEnabled` (`canPop` and no JavaScript back consumer) AND the top screen's
   * `gestureEnabled` (`gestureEnabled: false` also leaves back to JavaScript, which pops without the gesture) AND the
   * host is on screen (a stack in an unselected tab never takes back) AND no transition is running. Otherwise React
   * Native's back handling (JavaScript's BackHandler and the router) gets it.
   */
  fun hostTakesBack(depth: Int, backEnabled: Boolean, topGestureEnabled: Boolean, shown: Boolean, transitioning: Boolean): Boolean =
      depth > 1 && backEnabled && topGestureEnabled && shown && !transitioning

  /**
   * Nested stacks (a stack in a screen of another stack): the innermost open stack takes back — an outer host gives it to
   * a stack in its top screen that takes it, whatever order their callbacks were added in.
   */
  fun innermostTakesBack(ownGate: Boolean, innerTakesBack: Boolean): Boolean = ownGate && !innerTakesBack

  /**
   * The host's back callback is on while the stack takes back and the software keyboard is down (with the keyboard up
   * the first back only hides it, as everywhere on Android: the IME's own callback answers, with no pop and no preview),
   * and always while a gesture it began is running (its end must reach it).
   */
  fun backCallbackEnabled(takesBack: Boolean, imeVisible: Boolean, inGesture: Boolean): Boolean = inGesture || (takesBack && !imeVisible)

  /** The app bar's back arrow shows on every screen above the root whose `headerBackVisible` is on. */
  fun showsBackArrow(index: Int, headerBackVisible: Boolean): Boolean = index > 0 && headerBackVisible

  /**
   * The app bar's back arrow (and TalkBack's activation of it): pops natively iff `canPop`; otherwise reports
   * `onBackPrevented {source: 'button'}`; ignored mid-transition or when the tapped screen is not the top.
   */
  fun backButtonOutcome(canPop: Boolean, isTop: Boolean, depth: Int, transitioning: Boolean): BackButtonOutcome =
      when {
        !isTop || depth < 2 || transitioning -> BackButtonOutcome.IGNORE
        !canPop -> BackButtonOutcome.PREVENTED
        else -> BackButtonOutcome.POP
      }

  /** Where a focusable view is seen, px: its top edge and its horizontal extent. */
  data class FocusFrame(val top: Int, val left: Int, val right: Int)

  /**
   * The view a screen brought on top out of touch mode focuses first (the host's focusNewTop): the one nearest the
   * screen's top, then nearest its start edge (left, or right in a right-to-left layout). Null when nothing is focusable.
   */
  fun initialFocus(frames: List<FocusFrame>, rtl: Boolean): Int? =
      frames.indices.minWithOrNull(compareBy<Int> { frames[it].top }.thenBy { if (rtl) -frames[it].right else frames[it].left })
}

/**
 * `backPreview: 'shrink'` (a native reference app's predictive back): at the transition's fraction f (the back
 * gesture's progress while it is held, then the rest of the way on commit; back to 0 on cancel) the leaving screen scales
 * to 1 − 0.1·f, moves toward the trailing side by 6% of its width·f, rounds its corners (full radius by f = 0.25) and,
 * past f = 0.6, fades out, so a commit finishes it; the screen it reveals stays still behind it.
 */
internal object BackPreview {
  fun scale(f: Float): Float = 1f - 0.1f * f.coerceIn(0f, 1f)

  /** The trailing shift as a share of the screen's width (right; left under RTL). */
  fun shift(f: Float): Float = 0.06f * f.coerceIn(0f, 1f)

  /** The corner radius as a share of the full radius. */
  fun corner(f: Float): Float = (f * 4f).coerceIn(0f, 1f)

  fun alpha(f: Float): Float = if (f <= 0.6f) 1f else (1f - (f - 0.6f) / 0.4f).coerceIn(0f, 1f)
}

internal enum class BackButtonOutcome {
  POP,
  PREVENTED,
  IGNORE,
}

/**
 * Process death and activity re-creation: JavaScript state is the source of truth, so a host fragment the
 * FragmentManager re-created from saved state (no host view bound to it) removes itself and its back stack, and the
 * remounted JavaScript tree builds the stack again. Apps need no MainActivity change.
 */
internal object StackRestore {
  fun removesItself(boundToHost: Boolean): Boolean = !boundToHost
}
