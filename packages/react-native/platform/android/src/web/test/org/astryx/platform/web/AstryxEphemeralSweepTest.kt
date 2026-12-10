// Copyright (c) Meta Platforms, Inc. and affiliates.

// JVM unit test of the start sweep's give-up rule (AstryxEphemeralProfiles.shouldStartSweep): no mark, no sweep; a mark
// sweeps until MAX_START_SWEEPS sweeps have each left a profile behind (an undeletable profile would otherwise start
// WebView at every launch).
package org.astryx.platform.web

import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class AstryxEphemeralSweepTest {
  @Test
  fun startSweepsRunForAMarkUntilTheGiveUpCount() {
    assertFalse(AstryxEphemeralProfiles.shouldStartSweep(null))
    assertTrue(AstryxEphemeralProfiles.shouldStartSweep(0))
    assertTrue(AstryxEphemeralProfiles.shouldStartSweep(AstryxEphemeralProfiles.MAX_START_SWEEPS - 1))
    assertFalse(AstryxEphemeralProfiles.shouldStartSweep(AstryxEphemeralProfiles.MAX_START_SWEEPS))
  }
}
