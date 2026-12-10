// Copyright (c) Meta Platforms, Inc. and affiliates.

package org.astryx.platform.navigation.stack

import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Assert.assertSame
import org.junit.Assert.assertTrue
import org.junit.Test

/** The status bar's owner order: the newest shown host's request wins; releasing it hands the bar to the next newest. */
class StatusBarRequestsTest {
  private val a = Any()
  private val b = Any()

  @Test
  fun theNewestRequestWinsAndAReleaseFallsBackToTheNextNewest() {
    val requests = StatusBarRequests()
    assertTrue(requests.isEmpty())
    requests.request(a, StatusBarRequest("light", false))
    requests.request(b, StatusBarRequest("dark", true))
    assertSame(b, requests.newest()!!.first)
    // `a` asks again: it is the newest now.
    requests.request(a, StatusBarRequest("dark", false))
    assertSame(a, requests.newest()!!.first)
    assertEquals(StatusBarRequest("dark", false), requests.newest()!!.second)
    requests.remove(a)
    assertSame(b, requests.newest()!!.first)
    assertEquals(StatusBarRequest("dark", true), requests.newest()!!.second)
    requests.remove(b)
    assertNull(requests.newest())
    assertTrue(requests.isEmpty())
  }

  @Test
  fun removingAHostThatNeverAskedChangesNothing() {
    val requests = StatusBarRequests()
    requests.request(a, StatusBarRequest("light", false))
    requests.remove(b)
    assertSame(a, requests.newest()!!.first)
  }
}
