// Copyright (c) Meta Platforms, Inc. and affiliates.

package org.astryx.platform

import org.junit.After
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

/**
 * AstryxFragmentHosts: a namespace's fragment host is identity-checked (dc2682a0): two Preview hosts for the same project,
 * or an old host stopping while a new one starts, never remove each other's registration.
 */
class AstryxFragmentHostsTest {
  @After fun clear() = AstryxFragmentHosts.clearForTesting()

  @Test
  fun anOlderOwnersUnregisterLeavesTheNewerRegistration() {
    val first = Any()
    val second = Any()
    AstryxFragmentHosts.register("preview-1", first) { null }
    AstryxFragmentHosts.register("preview-1", second) { null }
    AstryxFragmentHosts.unregister("preview-1", first)
    assertTrue(AstryxFragmentHosts.hosts("preview-1"))
    AstryxFragmentHosts.unregister("preview-1", second)
    assertFalse(AstryxFragmentHosts.hosts("preview-1"))
    // The app's runtime never registers: its root stacks use the activity's manager.
    assertFalse(AstryxFragmentHosts.hosts("app"))
  }
}
