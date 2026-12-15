// Copyright (c) Meta Platforms, Inc. and affiliates.

// Who answers the status bar for a presentation host's controller (revision 3: `statusBarHidden`, `statusBarStyle`).
// UIKit asks a full-screen presentation (or one that captures the status bar) instead of the controllers under it, so
// a full-screen route's own request must be answered there. The same inside a namespaced runtime: its presentations are in
// the project's own window, whose status bar is the project's. Pure C (the XCTest checks the rule).
#ifndef AstryxPresentationStatusBar_h
#define AstryxPresentationStatusBar_h

#include <stdbool.h>

typedef enum {
  /** The presentation's own props answer (the route asked for a hidden bar or a style). */
  AstryxPresentationStatusBarSelf = 0,
  /** A navigation host inside the presented content (its controller is the presentation's child) answers. */
  AstryxPresentationStatusBarChild = 1,
  /** UIKit's default (a visible bar, the default style). */
  AstryxPresentationStatusBarDefault = 2,
} AstryxPresentationStatusBarSource;

/**
 * Who answers whether the bar is hidden: the route hiding it wins (a full-screen viewer); else a navigation host inside
 * the content (its top screen's `statusBarHidden`); else the default.
 */
static inline AstryxPresentationStatusBarSource AstryxPresentationStatusBarHiddenSource(bool routeHides, bool hasChild)
{
  if (routeHides) return AstryxPresentationStatusBarSelf;
  return hasChild ? AstryxPresentationStatusBarChild : AstryxPresentationStatusBarDefault;
}

/**
 * Who answers the bar's style: the route's own style (an explicit request: the router passes a route's status-bar
 * options to the host only when the route itself sets them, never the theme's defaults); else a navigation host inside
 * the content (its shown screen's `statusBarStyle`); else the default.
 */
static inline AstryxPresentationStatusBarSource AstryxPresentationStatusBarStyleSource(bool routeStyles, bool hasChild)
{
  if (routeStyles) return AstryxPresentationStatusBarSelf;
  return hasChild ? AstryxPresentationStatusBarChild : AstryxPresentationStatusBarDefault;
}

/** The home indicator: a navigation host inside the content answers (its top screen's `autoHideHomeIndicator`). */
static inline AstryxPresentationStatusBarSource AstryxPresentationHomeIndicatorSource(bool hasChild)
{
  return hasChild ? AstryxPresentationStatusBarChild : AstryxPresentationStatusBarDefault;
}

/** Whether an over-full-screen presentation takes the status bar from the screens under it: only when the route asks
 *  (a full-screen one is asked by UIKit anyway). Re-read whenever the route's status-bar props change. */
static inline bool AstryxPresentationCapturesStatusBar(bool overFullScreen, bool routeRequests)
{
  return overFullScreen && routeRequests;
}

#endif
