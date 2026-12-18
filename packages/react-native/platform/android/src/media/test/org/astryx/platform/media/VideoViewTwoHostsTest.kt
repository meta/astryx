// Copyright (c) Meta Platforms, Inc. and affiliates.

// JVM test: the video views of two React Native hosts (the app's and a namespaced runtime's) naming one player id keep
// separate rows in the process-wide view table (VideoViewKey, AstryxVideoView.kt), so the picture-in-picture window
// reaches the owning runtime's view only. The hosts are the core fixture's (TwoHosts).
package org.astryx.platform.media

import org.astryx.platform.AstryxRuntime
import org.astryx.platform.TwoHosts
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNotEquals
import org.junit.Assert.assertNull
import org.junit.Assert.assertSame
import org.junit.Test

class VideoViewTwoHostsTest {
  private val hosts = TwoHosts()

  @Test
  fun oneIdInTwoHostsIsTwoRows() {
    val appKey = VideoViewKey(AstryxRuntime.hostOf(hosts.viewContext(hosts.app)), "main")
    val projectKey = VideoViewKey(AstryxRuntime.hostOf(hosts.viewContext(hosts.project)), "main")
    assertNotEquals(appKey, projectKey)
    // Two views of one host naming one id share a row (the later registration replaces the earlier, as usual).
    assertEquals(appKey, VideoViewKey(AstryxRuntime.hostOf(hosts.viewContext(hosts.app)), "main"))
    assertEquals(appKey.hashCode(), VideoViewKey(hosts.app, "main").hashCode())
    // Another id of the same host is another row.
    assertNotEquals(appKey, VideoViewKey(hosts.app, "other"))
  }

  @Test
  fun theTableAnswersByHostAndId() {
    val views = HashMap<VideoViewKey, String>()
    views[VideoViewKey(hosts.app, "main")] = "the app's view"
    views[VideoViewKey(hosts.project, "main")] = "the project's view"
    assertEquals("the app's view", views[VideoViewKey(AstryxRuntime.hostOf(hosts.viewContext(hosts.app)), "main")])
    assertEquals("the project's view", views[VideoViewKey(AstryxRuntime.hostOf(hosts.viewContext(hosts.project)), "main")])
    assertNull(views[VideoViewKey(hosts.app, "other")])
    assertEquals(2, views.size)
    assertSame(hosts.app, VideoViewKey(hosts.app, "main").host)
  }
}
