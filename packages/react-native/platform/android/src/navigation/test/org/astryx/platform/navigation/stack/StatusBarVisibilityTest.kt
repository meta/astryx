// Copyright (c) Meta Platforms, Inc. and affiliates.

package org.astryx.platform.navigation.stack

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertSame
import org.junit.Assert.assertTrue
import org.junit.Test

/**
 * A stack nobody can see (under a fully transparent view, as an unfocused drawn tab is) neither asks for the status bar
 * nor keeps it, and asks again once it shows: the hosts' ask follows StatusBarVisibility, frame by frame through
 * StatusBarVisibilityTracker, into the owner's newest-wins order (StatusBarRequests).
 */
class StatusBarVisibilityTest {
  @Test
  fun aStackUnderAFullyTransparentViewDrawsNothing() {
    assertFalse(StatusBarVisibility.drawsNothing(sequenceOf(1f, 1f, 1f)))
    // Partly faded (a crossfade, a transition's pages) still shows.
    assertFalse(StatusBarVisibility.drawsNothing(sequenceOf(1f, 0.01f, 1f)))
    // The unfocused drawn tab's layer (opacity 0) two levels up, or the host's own alpha.
    assertTrue(StatusBarVisibility.drawsNothing(sequenceOf(1f, 1f, 0f, 1f)))
    assertTrue(StatusBarVisibility.drawsNothing(sequenceOf(0f)))
    assertFalse(StatusBarVisibility.drawsNothing(emptySequence()))
  }

  @Test
  fun theTrackerReportsEachChangeOnceAndNotTheAttachValue() {
    val tracker = StatusBarVisibilityTracker()
    tracker.reset(drawsNothing = true)
    assertFalse(tracker.changed(true))
    assertTrue(tracker.changed(false))
    assertFalse(tracker.changed(false))
    assertTrue(tracker.changed(true))
    assertFalse(tracker.changed(true))
  }

  /**
   * A cold link to a dark Storybook in a light-saved app under drawn tabs: the Components stack asks for light glyphs
   * at its first content; the Themes stack mounts after idle in its unfocused (transparent) tab and settles later. It
   * must not take the bar; when the person switches to Themes, Themes asks again and wins, and Components lets go.
   */
  @Test
  fun anOffScreenTabThatSettlesLastDoesNotTakeTheBarUntilItShows() {
    val components = Host(drawsNothing = false)
    val themes = Host(drawsNothing = true)
    val requests = StatusBarRequests()

    components.settle(requests, StatusBarRequest("light", false, navigationLight = false))
    themes.settle(requests, StatusBarRequest("dark", false))
    assertSame(components, requests.newest()!!.first)
    assertEquals("light", requests.newest()!!.second.style)

    // Frames with nothing changed: no ask, no release.
    components.frame(requests)
    themes.frame(requests)
    assertSame(components, requests.newest()!!.first)

    // The tab switch: Themes' layer to opacity 1, Components' to 0 (the same frame).
    themes.drawsNothing = false
    components.drawsNothing = true
    components.frame(requests)
    themes.frame(requests)
    assertSame(themes, requests.newest()!!.first)
    assertEquals("dark", requests.newest()!!.second.style)

    // And back: Components asks again (newest), Themes lets go.
    themes.drawsNothing = true
    components.drawsNothing = false
    themes.frame(requests)
    components.frame(requests)
    assertSame(components, requests.newest()!!.first)
    assertEquals("light", requests.newest()!!.second.style)

    themes.frame(requests)
    components.release(requests)
    assertNull(requests.newest())
  }

  /** The host's status-bar steps as AstryxStackHostView takes them (applyStatusBar, restoreStatusBar, its pre-draw). */
  private class Host(var drawsNothing: Boolean) {
    private val tracker = StatusBarVisibilityTracker().also { it.reset(drawsNothing) }
    private var last: StatusBarRequest? = null

    fun settle(requests: StatusBarRequests, request: StatusBarRequest) {
      last = request
      ask(requests)
    }

    fun frame(requests: StatusBarRequests) {
      if (tracker.changed(drawsNothing)) {
        if (drawsNothing) requests.remove(this) else ask(requests)
      }
    }

    fun release(requests: StatusBarRequests) {
      requests.remove(this)
    }

    private fun ask(requests: StatusBarRequests) {
      if (drawsNothing) {
        requests.remove(this)
        return
      }
      last?.let { requests.request(this, it) }
    }
  }
}
