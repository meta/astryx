// Copyright (c) Meta Platforms, Inc. and affiliates.

// The content-scroll-view lookup rule shared by the stack and tab screens (the navigation design §7): where a screen looks for
// the scroll view UIKit's large title, scroll-edge effects, tab-bar minimize and re-select-to-top follow, and when the
// stack screen takes React Native's right-to-left mirror off it. Pure C between
// the markers, compiled and run by src/__tests__/stackDecisions.test.ts.
#pragma once

#include <stdbool.h>

// BEGIN AstryxContentScrollRule
typedef enum {
  AstryxContentScrollInTarget, /* inside the view carrying the screen's scrollViewNativeID: any scroll view */
  AstryxContentScrollInScreen, /* the whole screen: the first scroll view that is not a pager */
} AstryxContentScrollSearch;

/**
 * Where to look. A screen that names a scroll target (`scrollViewNativeID`) looks inside it when it is mounted; when it
 * is not (the id belongs to a source that never mounted, or not yet), the screen falls back to the whole-screen search
 * rather than losing large-title collapse, scroll-edge effects and re-select-to-top.
 */
static inline AstryxContentScrollSearch AstryxContentScrollWhere(bool hasNativeID, bool targetFound)
{
  return hasNativeID && targetFound ? AstryxContentScrollInTarget : AstryxContentScrollInScreen;
}

/** Whether a scroll view the search meets is the content scroll view: in the target any; screen-wide not a pager. */
static inline bool AstryxContentScrollAccepts(AstryxContentScrollSearch where, bool horizontalShape)
{
  return where == AstryxContentScrollInTarget || !horizontalShape;
}

/**
 * Whether the screen looks again, given what it holds: nothing (or a view that left the screen) — yes; a fallback while
 * the screen names a target it has not looked for since the last mount — yes (the target may have mounted since);
 * otherwise no (the subtree changes only in a mount transaction).
 */
static inline bool AstryxContentScrollLooksAgain(bool holdsOne, bool fromFallback, bool hasNativeID, bool targetLookedUpSinceMount)
{
  if (!holdsOne) return true;
  return fromFallback && hasNativeID && !targetLookedUpSinceMount;
}
/**
 * Whether the screen still holds its content scroll view as the target's: a held scroll view that is no longer inside
 * the view carrying the screen's `scrollViewNativeID` (the target moved to another list: a feed switch moves the id
 * from one list to the other) is not held any more, so the screen looks again. A fallback (no target found) and a
 * screen without an id keep what they hold.
 */
static inline bool AstryxContentScrollStillHeld(bool holdsOne, bool hasNativeID, bool fromFallback, bool inTarget)
{
  if (!holdsOne) return false;
  return !hasNativeID || fromFallback || inTarget;
}

/**
 * Whether the content scroll view changed: another scroll view, or the same view mounted again for another component
 * (the engine recycles a list's views: its React tag is new). The tabs host then follows it (tab-bar expansion at the
 * page's top).
 */
static inline bool AstryxContentScrollChanged(bool sameView, long heldTag, long tag)
{
  return !sameView || heldTag != tag;
}

/** What a search that found nothing does (a target with no scroll view showing content yet, or none anywhere). */
typedef enum {
  AstryxContentScrollKeepHeld,       /* keep the scroll view held (UIKit's registration and the screen's agree) */
  AstryxContentScrollNoneUntilMount, /* no content scroll view; nothing changes until the next mount transaction */
} AstryxContentScrollMiss;

/**
 * A held fallback stays until the next mount looks again — never UIKit's registration cleared while the screen still
 * holds the fallback (the tab bar's minimize/scroll-edge and re-select-to-top would disagree).
 */
static inline AstryxContentScrollMiss AstryxContentScrollOnMiss(bool holdsOne)
{
  return holdsOne ? AstryxContentScrollKeepHeld : AstryxContentScrollNoneUntilMount;
}

/**
 * Whether a transform is React Native's right-to-left mirror (Fabric's scroll view sets CGAffineTransformMakeScale(-1, 1)
 * on its UIScrollView and on the content container in a right-to-left layout), from its a, b, c, d entries.
 */
static inline bool AstryxContentScrollIsMirror(double a, double b, double c, double d)
{
  const double e = 0.001;
  return a < -1 + e && a > -1 - e && d > 1 - e && d < 1 + e && b < e && b > -e && c < e && c > -e;
}

/**
 * Whether the screen takes React Native's right-to-left mirror off its content scroll view: UIKit lays the iOS 26+ large
 * title out against that scroll view, so the flip drew the title mirrored on the leading side. Only a mirrored scroll view
 * that scrolls vertically (content no wider than the view, `alwaysBounceHorizontal` off: React Native derives it from
 * `horizontal`, which iOS never sends to native); a horizontal one keeps the flip it needs to start at its right edge.
 */
static inline bool AstryxContentScrollUnmirrors(bool mirrored, bool bouncesHorizontally, double contentWidth, double boundsWidth)
{
  return mirrored && !bouncesHorizontally && contentWidth <= boundsWidth + 1;
}
// END AstryxContentScrollRule
