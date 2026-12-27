// Copyright (c) Meta Platforms, Inc. and affiliates.

// The seam between the Android tabs host (navigation/tabs) and the Android stack host: when a tab
// screen's only child is a stack host, a re-select of that tab asks the stack (the specs'
// `tabBarRepeatedPressBehavior`, `popToRootEnabled`, onBackPrevented `reselect`). The stack host implements it; the
// tabs host finds it as the tab screen's only child (through layout-only single-child wrappers) and knows nothing else
// about the stack. A tab without a stack scrolls its own scroll target instead.
package org.astryx.platform.navigation

/**
 * The nearest ancestor a stack host tells when it settles on a different stack (a push or pop finished, its exit
 * transition included). The Android tab screen is one: the tab's scroll target re-resolves and a scroll-hidden bar shows
 * again, as iOS expands the bar after a pop. Fragment transitions end without a layout pass (the leaving view goes in
 * endViewTransition, the entering one turns visible through its transition visibility), so a target resolved while the
 * transition ran would otherwise stay on the leaving page's list, or on the same root list object popped back to.
 */
internal interface AstryxNestedStackObserver {
  fun onNestedStackSettled()
}

/**
 * An ancestor that follows a nested stack's top screen's
 * `appearance` (a tab screen, for its tabs host's bar): told at the moment the stack's chrome takes it (ScreenAppearance).
 */
internal interface AstryxScreenAppearanceObserver {
  fun onNestedStackAppearance(appearance: String)
}

internal interface AstryxTabReselectTarget {
  /** The stack's depth (1 = at its root). */
  fun depth(): Int

  /** Whether the stack is mid-transition (a re-select pop is then skipped, as on iOS). */
  fun isTransitioning(): Boolean = false

  /** The router-published `popToRootEnabled` (no route above the root guards removal). */
  fun popToRootEnabled(): Boolean

  /**
   * Pops to the root natively (reported by the stack as `onNativePop`) and returns true; when `popToRootEnabled` is off
   * the stack instead reports `onBackPrevented {source: 'reselect'}` and returns false.
   */
  fun popToRootForReselect(): Boolean

  /** Scrolls the stack's top screen's scroll target to the top (a re-select at the root). */
  fun scrollToTopForReselect()
}
