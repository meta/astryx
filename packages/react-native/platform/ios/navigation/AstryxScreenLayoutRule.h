// Copyright (c) Meta Platforms, Inc. and affiliates.

// Whether a stack screen's content lays out under the navigation bar or starts below it (the navigation design; React Native
// Screens parity for an opaque header). Pure C between the markers, compiled and run by
// src/__tests__/stackDecisions.test.ts.
#pragma once

#include <stdbool.h>

// BEGIN AstryxScreenLayoutRule
/**
 * Whether the screen's controller extends under the top bar (UIKit's `edgesForExtendedLayout` with `.top`). A shown,
 * non-transparent header with an opaque background and no large title puts the content below the bar, as
 * react-native-screens does (its content starts at the bar's bottom; a ScrollView there has no top inset, and a
 * full-height layout ends at the screen's bottom, not a bar's height past it). Content stays under the bar for a hidden
 * bar, a transparent header, the system (glass) background, which content scrolls under by design, and a bar whose
 * height follows the scroll (a large title's collapse; a native search bar that hides when scrolling, should one return:
 * today the header's search field is drawn by the router under the bar): below such a bar the controller would resize,
 * and React relayout, on every frame.
 */
static inline bool AstryxScreenExtendsUnderBar(bool headerShown, bool headerTransparent, bool opaqueBackground, bool barResizesWithScroll)
{
  return !headerShown || headerTransparent || !opaqueBackground || barResizesWithScroll;
}

/**
 * Whether the bar's bottom edge goes to JavaScript (onBarEdge): on the screen's appearance (`force`, so the router knows
 * the binary emits it, even unchanged), else only when it moved by at least half a point.
 */
static inline bool AstryxBarEdgeShouldEmit(double reported, double current, bool force)
{
  return force || current - reported >= 0.5 || reported - current >= 0.5;
}

/** The longest the bar's edge is followed after its last trigger, whatever animations the bar carries (an iOS 26 glass
 *  bar can run long or looping material animations). */
static const double AstryxBarEdgeFollowCeiling = 1.0;

/** Whether the bar's edge is followed frame by frame: shortly after a trigger, or while the bar animates or a push/pop
 *  runs — within the ceiling after the last trigger. */
static inline bool AstryxBarEdgeKeepsFollowing(double now, double activeUntil, double lastTrigger, bool barAnimating, bool transitioning)
{
  return now < activeUntil || ((barAnimating || transitioning) && now - lastTrigger < AstryxBarEdgeFollowCeiling);
}

/**
 * Whether the expanded (scroll-edge) bar is drawn transparent although the header asks for an opaque background. On
 * iOS 26 the large title is drawn outside the navigation bar's view tree, beneath its background, so an opaque
 * scroll-edge background hides it entirely (simulator, iOS 26.2: the title is laid out and white, yet not one pixel of it
 * shows). With a large title on an opaque coloured bar the expanded state is therefore transparent; the collapsed
 * (standard and compact) bar stays opaque with the colour, and the router paints the colour behind the expanded bar's
 * region in the screen's own content (the router's band: the same rule, from the same options) (scrolling away under the collapsing title), so it still looks opaque.
 */
static inline bool AstryxExpandedBarIsTransparent(bool headerShown, bool headerTransparent, bool opaqueBackground, bool largeTitle)
{
  return headerShown && !headerTransparent && opaqueBackground && largeTitle;
}

/** How far a drag scrolls the content before the toolbar hides or shows (`toolbarHidesOnScroll`, revision 11). */
static const double AstryxToolbarScrollSlop = 8;

/**
 * Whether the toolbar is hidden after a drag moved the content from `anchor` to `offset` (down = offset grows): hidden
 * past the slop downwards, shown past the slop upwards, and always shown at the top rest or the end of the content.
 */
static inline bool AstryxToolbarScrollHides(bool hidden, double offset, double anchor, double rest, double end)
{
  if (offset <= rest + 0.5 || offset >= end - 0.5) return false;
  if (offset - anchor > AstryxToolbarScrollSlop) return true;
  if (anchor - offset > AstryxToolbarScrollSlop) return false;
  return hidden;
}

/**
 * Whether a screen gets the first-show large-title expand (UIKit leaves a large title collapsed when a stack's top screen
 * first shows without a push animation): the top screen only, when it is the stack's root (a tab's root) or it first
 * appeared without an animated transition (a stack mounted with several screens: a cold-start deep link). A screen
 * pushed or popped to with an animation is UIKit's to lay out. `appearance`: -1 not appeared yet, 0 appeared without
 * an animation, 1 appeared with one. Returns -1 while it cannot tell yet (look again on a later layout).
 */
static inline int AstryxLargeTitleFirstShowEligible(bool isTop, bool isRoot, int appearance)
{
  if (!isTop) return 0;
  if (isRoot) return 1;
  if (appearance < 0) return -1;
  return appearance == 0 ? 1 : 0;
}
// END AstryxScreenLayoutRule
