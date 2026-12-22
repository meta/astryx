// Copyright (c) Meta Platforms, Inc. and affiliates.

package org.astryx.platform.navigation.tabs

import org.astryx.platform.navigation.tabs.TabColorPairing.Shown
import org.astryx.platform.navigation.tabs.TabColorPairing.Timer
import org.junit.Assert.assertEquals
import org.junit.Test

/** The router's tab bar colours shown with the bar's scheme moment (TabColorPairing). */
class TabColorPairingTest {
  private fun step(shown: Shown, timer: Timer) = TabColorPairing.Step(shown, timer)

  @Test
  fun colorsBeforeTheBarIsOnScreenShowAtOnce() {
    val pairing = TabColorPairing()
    assertEquals(step(Shown.LATEST, Timer.NONE), pairing.colorsChanged(onScreen = false))
  }

  @Test
  fun aPushsColoursWaitForTheBarsSchemeMoment() {
    val pairing = TabColorPairing()
    // The router's commit: the light screen's colours arrive while the dark page still shows.
    assertEquals(step(Shown.PREVIOUS, Timer.HOLD), pairing.colorsChanged(onScreen = true))
    // A second prop transaction in the same push keeps holding (the timer is not restarted).
    assertEquals(step(Shown.PREVIOUS, Timer.KEEP), pairing.colorsChanged(onScreen = true))
    // The pages cross: the bar takes the light scheme and the light colours together.
    assertEquals(step(Shown.LATEST, Timer.NONE), pairing.appearanceMoment())
  }

  @Test
  fun aNativeBackShowsTheSchemesLastColoursUntilTheRoutersArrive() {
    val pairing = TabColorPairing()
    // The platform pops first: the bar takes the revealed screen's scheme before the router hears of it.
    assertEquals(step(Shown.LAST_IN_SCHEME, Timer.AWAIT), pairing.appearanceMoment())
    assertEquals(Shown.LAST_IN_SCHEME, pairing.shown)
    // The router's colours for the revealed screen.
    assertEquals(step(Shown.LATEST, Timer.NONE), pairing.colorsChanged(onScreen = true))
  }

  @Test
  fun aChangeWithNoMomentShowsWhenTheHoldEnds() {
    val pairing = TabColorPairing()
    pairing.colorsChanged(onScreen = true)
    assertEquals(step(Shown.LATEST, Timer.NONE), pairing.holdExpired())
    // A late timer does nothing more.
    assertEquals(step(Shown.LATEST, Timer.NONE), pairing.holdExpired())
  }

  @Test
  fun plainColoursAreKeptThroughTheNextMomentOnceTheyDidNotFollow() {
    val pairing = TabColorPairing()
    assertEquals(Shown.LAST_IN_SCHEME, pairing.appearanceMoment().shown)
    // No colours came: the app's are the same in every mode.
    assertEquals(step(Shown.LATEST, Timer.NONE), pairing.awaitExpired())
    assertEquals(step(Shown.LATEST, Timer.NONE), pairing.appearanceMoment())
    // Colours that follow a moment again are paired again.
    assertEquals(Shown.PREVIOUS, pairing.colorsChanged(onScreen = true).shown)
    assertEquals(Shown.LATEST, pairing.appearanceMoment().shown)
    assertEquals(Shown.LAST_IN_SCHEME, pairing.appearanceMoment().shown)
  }

  @Test
  fun anotherSchemeChangeShowsHeldColoursAtOnce() {
    val pairing = TabColorPairing()
    pairing.colorsChanged(onScreen = true)
    assertEquals(step(Shown.LATEST, Timer.NONE), pairing.otherSchemeChange())
    assertEquals(step(Shown.LATEST, Timer.NONE), pairing.otherSchemeChange())
  }

  @Test
  fun leavingTheScreenDropsWhatIsHeldOrAwaited() {
    val pairing = TabColorPairing()
    pairing.colorsChanged(onScreen = true)
    assertEquals(step(Shown.LATEST, Timer.NONE), pairing.reset())
    pairing.appearanceMoment()
    assertEquals(step(Shown.LATEST, Timer.NONE), pairing.reset())
    // What it learnt stays: the colours still follow, so the next moment awaits them.
    assertEquals(Shown.LAST_IN_SCHEME, pairing.appearanceMoment().shown)
  }
}
