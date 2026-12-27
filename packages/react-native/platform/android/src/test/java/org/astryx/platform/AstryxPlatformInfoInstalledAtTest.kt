// Copyright (c) Meta Platforms, Inc. and affiliates.

// JVM unit test of the platform info module's install-time text (version 4: `app.installedAt` is `PackageInfo.lastUpdateTime`
// as ISO 8601 in UTC, the shape JavaScript's Date.parse reads). The PackageManager read itself is emulator evidence.
package org.astryx.platform

import org.junit.Assert.assertEquals
import org.junit.Test

class AstryxPlatformInfoInstalledAtTest {
  @Test
  fun epochMillisBecomeIso8601Utc() {
    assertEquals("1970-01-01T00:00:00Z", AstryxPlatformInfoWork.installedAtIso(0))
    assertEquals("2026-11-11T22:14:00Z", AstryxPlatformInfoWork.installedAtIso(1_794_435_240_000))
    // Sub-second precision is dropped, never rounded up.
    assertEquals("2026-11-11T22:14:00Z", AstryxPlatformInfoWork.installedAtIso(1_794_435_240_999))
  }
}
