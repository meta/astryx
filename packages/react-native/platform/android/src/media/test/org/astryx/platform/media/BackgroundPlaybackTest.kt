// Copyright (c) Meta Platforms, Inc. and affiliates.

// JVM unit tests of BackgroundPlayback: which host declaration a missing one is named as, per Android version, and that
// the process reads the declarations once. The SecurityException Media3 throws without the API 34 permission is emulator
// evidence.
package org.astryx.platform.media

import org.astryx.platform.media.BackgroundPlayback.Declarations
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test
import java.util.concurrent.CountDownLatch
import java.util.concurrent.atomic.AtomicInteger

class BackgroundPlaybackTest {
  private val both = listOf(BackgroundPlayback.FOREGROUND_SERVICE, BackgroundPlayback.FOREGROUND_SERVICE_MEDIA_PLAYBACK)

  @Test
  fun aFullyDeclaredHostIsAvailableOnEveryVersion() {
    for (sdk in listOf(24, 28, 33, 34, 36)) {
      assertNull("API $sdk", BackgroundPlayback.missingDeclaration(Declarations(true, both), sdk))
      assertTrue(BackgroundPlayback.isAvailable(Declarations(true, both), sdk))
    }
  }

  @Test
  fun theServiceComponentComesFirst() {
    val missing = BackgroundPlayback.missingDeclaration(Declarations(false, both), 34)
    assertTrue(missing!!.contains("AstryxAudioService"))
    assertFalse(BackgroundPlayback.isAvailable(Declarations(false, both), 24))
  }

  @Test
  fun foregroundServiceIsRequiredFromApi28() {
    val mediaOnly = listOf(BackgroundPlayback.FOREGROUND_SERVICE_MEDIA_PLAYBACK)
    assertNull(BackgroundPlayback.missingDeclaration(Declarations(true, mediaOnly), 27))
    assertEquals(BackgroundPlayback.FOREGROUND_SERVICE, BackgroundPlayback.missingDeclaration(Declarations(true, mediaOnly), 28))
    assertEquals(BackgroundPlayback.FOREGROUND_SERVICE, BackgroundPlayback.missingDeclaration(Declarations(true, emptyList()), 34))
  }

  @Test
  fun theMediaPlaybackTypePermissionIsRequiredFromApi34() {
    val legacy = listOf(BackgroundPlayback.FOREGROUND_SERVICE)
    // An app built before API 34's typed permissions: fine on 33, an answer (not a SecurityException) on 34.
    assertNull(BackgroundPlayback.missingDeclaration(Declarations(true, legacy), 33))
    assertEquals(BackgroundPlayback.FOREGROUND_SERVICE_MEDIA_PLAYBACK, BackgroundPlayback.missingDeclaration(Declarations(true, legacy), 34))
    assertEquals(BackgroundPlayback.FOREGROUND_SERVICE_MEDIA_PLAYBACK, BackgroundPlayback.missingDeclaration(Declarations(true, legacy), 36))
    assertFalse(BackgroundPlayback.isAvailable(Declarations(true, legacy), 34))
  }

  @Test
  fun theProcessAnswerReadsTheDeclarationsOnceAndKeepsIt() {
    val reads = AtomicInteger(0)
    val answer = BackgroundPlayback.ProcessAnswer()
    // The first call reads; the answer is what the declarations say.
    assertEquals(BackgroundPlayback.FOREGROUND_SERVICE_MEDIA_PLAYBACK, answer.missingDeclaration(34) { reads.incrementAndGet(); Declarations(true, listOf(BackgroundPlayback.FOREGROUND_SERVICE)) })
    assertEquals(1, reads.get())
    // Later calls never read again, whatever a new reader would say: the manifest cannot change within a process.
    assertEquals(BackgroundPlayback.FOREGROUND_SERVICE_MEDIA_PLAYBACK, answer.missingDeclaration(34) { reads.incrementAndGet(); Declarations(true, both) })
    assertEquals(BackgroundPlayback.FOREGROUND_SERVICE_MEDIA_PLAYBACK, answer.missingDeclaration(36) { reads.incrementAndGet(); Declarations(false, emptyList()) })
    assertEquals(1, reads.get())
  }

  @Test
  fun aNullAnswerIsKeptToo() {
    val reads = AtomicInteger(0)
    val answer = BackgroundPlayback.ProcessAnswer()
    assertNull(answer.missingDeclaration(36) { reads.incrementAndGet(); Declarations(true, both) })
    assertNull(answer.missingDeclaration(36) { reads.incrementAndGet(); Declarations(false, emptyList()) })
    // A computed null is an answer, not "not yet asked".
    assertEquals(1, reads.get())
  }

  @Test
  fun concurrentFirstCallersAgreeAndReadAtMostOnceEach() {
    val reads = AtomicInteger(0)
    val answer = BackgroundPlayback.ProcessAnswer()
    val results = java.util.Collections.synchronizedList(mutableListOf<String?>())
    val start = CountDownLatch(1)
    val threads = (1..8).map {
      Thread {
        start.await()
        results.add(answer.missingDeclaration(28) { reads.incrementAndGet(); Declarations(true, emptyList()) })
      }.also { it.start() }
    }
    start.countDown()
    threads.forEach { it.join() }
    assertEquals(List(8) { BackgroundPlayback.FOREGROUND_SERVICE }, results.toList())
    assertTrue("reads: ${reads.get()}", reads.get() in 1..8)
    // Once settled, nobody reads.
    val settled = reads.get()
    answer.missingDeclaration(28) { reads.incrementAndGet(); Declarations(true, emptyList()) }
    assertEquals(settled, reads.get())
  }

  @Test
  fun theNamesAreTheManifestsOwn() {
    assertEquals("android.permission.FOREGROUND_SERVICE", BackgroundPlayback.FOREGROUND_SERVICE)
    assertEquals("android.permission.FOREGROUND_SERVICE_MEDIA_PLAYBACK", BackgroundPlayback.FOREGROUND_SERVICE_MEDIA_PLAYBACK)
  }
}
