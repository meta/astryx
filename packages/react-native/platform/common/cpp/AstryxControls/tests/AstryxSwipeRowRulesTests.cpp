// Copyright (c) Meta Platforms, Inc. and affiliates.

// Plain-program tests of the native swipe row's decisions (../AstryxSwipeRowRules.h): row state (closed, open on either
// side, moving) × drag direction × the two sides' rules (panel, none, hold) × left-to-right and right-to-left; a drag
// never crosses into the other side; a held side only rubber-bands; a `none` side opened by snapTo drags closed. Run by
// scripts/safe-area-test-native-cpp.sh (`npm run platform:test:native-cpp` in packages/react-native); exits non-zero on
// the first failure.
#include "../AstryxSwipeRowRules.h"

#include <cmath>
#include <cstdio>
#include <cstdlib>

using namespace astryx::controls;

namespace {
int failures = 0;

void expect(bool condition, const char *what)
{
  if (!condition) {
    std::printf("FAIL: %s\n", what);
    failures++;
  }
}

SwipeRowSides sides(double leadingWidth, double trailingWidth, SwipeDragRule leading, SwipeDragRule trailing, bool isRTL)
{
  SwipeRowSides s;
  s.leadingWidth = leadingWidth;
  s.trailingWidth = trailingWidth;
  s.leading = leading;
  s.trailing = trailing;
  s.isRTL = isRTL;
  return s;
}

constexpr double kRight = 20, kLeft = -20;

bool near(double a, double b) { return std::fabs(a - b) < 1e-9; }
}  // namespace

int main()
{
  const auto P = SwipeDragRule::Panel, N = SwipeDragRule::None, H = SwipeDragRule::Hold;

  for (bool rtl : {false, true}) {
    // The back direction (it uncovers the leading side): rightward in LTR, leftward in RTL.
    const double back = rtl ? kLeft : kRight, forward = -back;
    const double leadingOpen = swipeLeadingSign(rtl) * 80, trailingOpen = -swipeLeadingSign(rtl) * 80;

    // Revision 1's rule (panel, panel): a closed row takes a drag toward a side with a panel only.
    auto both = sides(80, 80, P, P, rtl);
    expect(swipePanBegins(back, 2, 0, false, both) && swipePanBegins(forward, 2, 0, false, both), "panel: both sides with panels begin");
    auto trailingOnly = sides(0, 80, P, P, rtl);
    expect(!swipePanBegins(back, 2, 0, false, trailingOnly), "panel: no leading panel, the back direction is not taken");
    expect(swipePanBegins(forward, 2, 0, false, trailingOnly), "panel: the trailing side still begins");

    // A vertical drag is never the row's, whatever the rules or state.
    expect(!swipePanBegins(3, 10, 0, false, sides(80, 80, H, H, rtl)), "vertical: hold does not take it");
    expect(!swipePanBegins(3, 10, trailingOpen, false, both), "vertical: an open row does not take it");

    // backGesture 'always' / 'atLeadingEdge' → leading none: a closed row yields the back direction (fails at once).
    auto yields = sides(80, 80, N, P, rtl);
    expect(!swipePanBegins(back, 2, 0, false, yields), "none: closed row fails the back-direction drag");
    expect(swipePanBegins(forward, 2, 0, false, yields), "none: the other side still swipes open");
    // Close first: an open trailing row takes the back-direction drag (it closes), bound to the trailing side.
    expect(swipePanBegins(back, 2, trailingOpen, false, yields), "none: an open trailing row takes the back direction (closes first)");
    expect(!swipeDragIsLeading(trailingOpen, back, rtl), "none: that drag is bound to the trailing side");
    // A moving (settling) row also takes it, but a drag bound to the none side from closed does not open it.
    expect(swipePanBegins(back, 2, 0, true, yields), "none: a moving row takes either direction");
    expect(swipeDragIsLeading(0, back, rtl) && !swipeDragOpens(true, 0, yields), "none: a drag toward it from closed does not open");
    expect(swipeDragTravel(60, 0, false, false, 128, 0.35, 24) == 0, "none: travel stays at closed");
    expect(swipeRelease(false, 80, 200, 128, 2, 0.6, 44, true, 0.5) == SwipeRelease::Closed, "none: a long fast release still closes");
    // snapTo opened the none side (an accessibility action holding an entry out): it drags on and closed.
    expect(swipePanBegins(forward, 2, leadingOpen, false, yields) && swipeDragIsLeading(leadingOpen, forward, rtl), "none: a row snapped open on it takes a drag, bound to it");
    expect(swipeDragOpens(true, 80, yields), "none: a row snapped open on it may move");
    expect(near(swipeDragTravel(-60, 80, true, false, 128, 0.35, 24), 20), "none: dragging it toward closed reduces the travel");
    expect(swipeDragTravel(-200, 80, true, false, 128, 0.35, 24) == 0, "none: it never crosses past closed into the other side");

    // backGesture 'never' → leading hold: a closed row takes the back direction even without a panel and only rubber-bands.
    auto holds = sides(0, 80, H, P, rtl);
    expect(swipePanBegins(back, 2, 0, false, holds), "hold: taken without a panel (no enclosing gesture begins)");
    expect(swipeDragHolds(true, 0, holds) && !swipeDragOpens(true, 0, holds), "hold: it holds and never opens");
    expect(swipeDragTravel(100, 0, false, true, 128, 0.35, 24) == 24, "hold: the rubber band is capped");
    expect(near(swipeDragTravel(20, 0, false, true, 128, 0.35, 24), 7), "hold: the rubber band is resisted");
    expect(swipeRelease(false, 0, 200, 128, 2, 0.6, 44, true, 0.5) == SwipeRelease::Closed, "hold: a release always closes");
    auto holdsWithPanel = sides(80, 80, H, P, rtl);
    expect(!swipeDragOpens(true, 0, holdsWithPanel), "hold: even with a panel the drag never opens it");

    // Open rows: a drag is bound to the open side; its travel never goes below zero (never crosses into the other side).
    expect(swipeDragIsLeading(leadingOpen, forward, rtl), "open leading: a forward drag is still bound to leading");
    expect(swipeDragTravel(-500, 80, true, false, 128, 0.35, 24) == 0, "open: travel floors at zero");

    // Releases on a panel side: out past the commit point or on a fling, open past the rest fraction, else closed.
    expect(swipeRelease(true, 80, 130, 128, 0, 0.6, 44, true, 0.5) == SwipeRelease::Out, "release: past the commit point fires");
    expect(swipeRelease(true, 80, 50, 128, 0.7, 0.6, 44, true, 0.5) == SwipeRelease::Out, "release: a fling fires");
    expect(swipeRelease(true, 80, 45, 128, 0, 0.6, 44, true, 0.5) == SwipeRelease::Open, "release: past the rest fraction rests open (reveal)");
    expect(swipeRelease(true, 80, 45, 128, 0, 0.6, 44, false, 0.5) == SwipeRelease::Closed, "release: commit behaviour does not rest open");
    expect(swipeRelease(true, 80, 30, 128, 0, 0.6, 44, true, 0.5) == SwipeRelease::Closed, "release: short of the rest fraction closes");

    // The leading screen-edge strip: a back-direction drag from it is the back swipe's while a pop can begin.
    double width = 400;
    double inStrip = rtl ? width - 4 : 4;
    double pastStrip = rtl ? width - 30 : 30;
    expect(swipeYieldsToEdge(inStrip, width, back, rtl, true), "edge strip: a back-direction drag from it yields to the back swipe");
    expect(!swipeYieldsToEdge(inStrip, width, -back, rtl, true), "edge strip: a drag away from the back direction stays the row's");
    expect(!swipeYieldsToEdge(pastStrip, width, back, rtl, true), "edge strip: a drag starting past it stays the row's");
    expect(!swipeYieldsToEdge(inStrip, width, back, rtl, false), "edge strip: with no pop possible (a root screen) the row keeps it");
    expect(!swipeYieldsToEdge(rtl ? 4 : width - 4, width, back, rtl, true), "edge strip: the trailing screen edge is not the back swipe's");
  }

  if (failures == 0) std::printf("swipe row rules: PASS\n");
  return failures == 0 ? EXIT_SUCCESS : EXIT_FAILURE;
}
