// Copyright (c) Meta Platforms, Inc. and affiliates.

package org.astryx.platform.navigation

import android.content.res.Configuration
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

/** The hosts' `colorScheme`: the night bits it forces on the bars' Material context, and the values it accepts. */
class NavigationThemeTest {
  @Test
  fun lightAndDarkForceTheNightBitsAndUnspecifiedFollowsTheSystem() {
    assertEquals(Configuration.UI_MODE_NIGHT_NO, NavigationTheme.nightBits("light"))
    assertEquals(Configuration.UI_MODE_NIGHT_YES, NavigationTheme.nightBits("dark"))
    assertNull(NavigationTheme.nightBits("unspecified"))
    assertNull(NavigationTheme.nightBits(null))
    assertNull(NavigationTheme.nightBits("sepia"))
  }

  @Test
  fun anUnknownSchemeReadsAsUnspecified() {
    assertEquals("dark", NavigationTheme.schemeOf("dark"))
    assertEquals("light", NavigationTheme.schemeOf("light"))
    assertEquals("unspecified", NavigationTheme.schemeOf("system"))
    assertEquals("unspecified", NavigationTheme.schemeOf(null))
  }

  // A live light/dark switch (AstryxAppearance.setOverride, or the system's dark mode) while the stack's screens stay:
  // Material app bars keep the colours they were built with, so bars that follow the system are built again.
  @Test
  fun aSystemNightSwitchRebuildsOnlyBarsThatFollowTheSystem() {
    val day = Configuration.UI_MODE_NIGHT_NO
    val night = Configuration.UI_MODE_NIGHT_YES
    assertTrue(NavigationTheme.rebuildsForNight(day, night, "unspecified"))
    assertTrue(NavigationTheme.rebuildsForNight(night, day, "unspecified"))
    // An unknown scheme reads as unspecified (schemeOf).
    assertTrue(NavigationTheme.rebuildsForNight(day, night, "system"))
    // A forced scheme draws its own mode whatever the system's.
    assertFalse(NavigationTheme.rebuildsForNight(day, night, "light"))
    assertFalse(NavigationTheme.rebuildsForNight(night, day, "dark"))
    // No change (a second check of the same switch, a font-size-only change): nothing rebuilt.
    assertFalse(NavigationTheme.rebuildsForNight(night, night, "unspecified"))
  }

  // The stack's app bars are recoloured in place (never built again: a new bar was missing for 2–7 frames). The App's
  // link-mode Back (API 36, 87377925) carries the scheme prop in the commit that pops; AstryxAppearance.setOverride's
  // AppCompat switch is applied on the main thread and may land after that commit mounts: bars coloured in the old mode
  // first must end in the new one when the switch lands.
  @Test
  fun aSchemePropThatLandsBeforeTheAppCompatSwitchStillEndsInTheNewMode() {
    val day = Configuration.UI_MODE_NIGHT_NO
    val night = Configuration.UI_MODE_NIGHT_YES
    // Linked dark over a saved System (system dark meanwhile) → leaving restores System while the switch is not applied yet.
    val tracker = BarModeTracker("dark", night)
    assertTrue(tracker.schemeChanged("unspecified", night))
    assertEquals(night, tracker.colouredNight)
    // The AppCompat switch to day lands a frame later: the bars take day's colours.
    assertTrue(tracker.nightChanged(day))
    assertEquals(day, tracker.colouredNight)
    // Its second check (AstryxNightMode re-checks on the next main-loop turn) changes nothing.
    assertFalse(tracker.nightChanged(day))
  }

  @Test
  fun theTrackerRecoloursOnSchemeChangesAndOnSwitchesOnlyWhileFollowingTheSystem() {
    val day = Configuration.UI_MODE_NIGHT_NO
    val night = Configuration.UI_MODE_NIGHT_YES
    val tracker = BarModeTracker("unspecified", day)
    // The same scheme (or an unknown one, read as unspecified): nothing.
    assertFalse(tracker.schemeChanged("unspecified", day))
    assertFalse(tracker.schemeChanged("system", day))
    // A plain in-app Light/Dark flip in a system-following app: the switch recolours.
    assertTrue(tracker.nightChanged(night))
    // Forced light: a recolour; a later system switch leaves the forced bars alone, but is remembered.
    assertTrue(tracker.schemeChanged("light", night))
    assertFalse(tracker.nightChanged(day))
    assertEquals(day, tracker.colouredNight)
    // Back to following the system: a recolour (in the system's current mode).
    assertTrue(tracker.schemeChanged("unspecified", day))
    assertEquals("unspecified", tracker.scheme)
  }
}
