// Copyright (c) Meta Platforms, Inc. and affiliates.

// JVM unit test of the platform info module's version-5 arithmetic: the process start placed on the wall clock, and the
// installed size as the base plus split APKs. The system reads themselves (Process, Debug.MemoryInfo, ApplicationInfo)
// are emulator evidence.
package org.astryx.platform

import java.io.File
import java.nio.file.Files
import org.junit.Assert.assertEquals
import org.junit.Test

class AstryxPlatformInfoLaunchTest {
  @Test
  fun processStartIsTheWallClockLessTheTimeElapsedSinceIt() {
    // The process started 1.5 s of elapsed real time ago.
    assertEquals(1_794_435_238_500.0, AstryxPlatformInfoWork.processStartedAtMs(now = 1_794_435_240_000, elapsed = 101_500, startElapsed = 100_000), 0.0)
    // A start the system could not read, or one after "now", is unknown: 0.
    assertEquals(0.0, AstryxPlatformInfoWork.processStartedAtMs(now = 1_794_435_240_000, elapsed = 101_500, startElapsed = -1), 0.0)
    assertEquals(0.0, AstryxPlatformInfoWork.processStartedAtMs(now = 1_794_435_240_000, elapsed = 101_500, startElapsed = 200_000), 0.0)
  }

  @Test
  fun bundleSizeIsTheBaseAndEverySplitApk() {
    val dir = Files.createTempDirectory("astryx-apks").toFile()
    try {
      val base = File(dir, "base.apk").apply { writeBytes(ByteArray(1000)) }
      val split = File(dir, "split_config.arm64_v8a.apk").apply { writeBytes(ByteArray(250)) }
      assertEquals(1000.0, AstryxPlatformInfoWork.apkBytes(base.path, null), 0.0)
      assertEquals(1250.0, AstryxPlatformInfoWork.apkBytes(base.path, arrayOf(split.path)), 0.0)
      // A split that is gone is left out; a base that cannot be read is unknown (-1).
      assertEquals(1000.0, AstryxPlatformInfoWork.apkBytes(base.path, arrayOf(File(dir, "missing.apk").path)), 0.0)
      assertEquals(-1.0, AstryxPlatformInfoWork.apkBytes(File(dir, "missing.apk").path, null), 0.0)
      assertEquals(-1.0, AstryxPlatformInfoWork.apkBytes(null, null), 0.0)
    } finally {
      dir.deleteRecursively()
    }
  }
}
