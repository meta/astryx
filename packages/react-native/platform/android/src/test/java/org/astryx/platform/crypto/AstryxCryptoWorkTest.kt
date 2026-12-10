// Copyright (c) Meta Platforms, Inc. and affiliates.

package org.astryx.platform.crypto

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.astryx.platform.seam.AstryxCryptoSeamRandomBytesRequest
import org.junit.Test

class AstryxCryptoWorkTest {
  @Test
  fun lengthsInRangeGiveThatManyBytes() {
    for (n in listOf(0.0, 1.0, 16.0, 65536.0)) assertEquals(n.toInt(), AstryxCryptoWork.bytesFor(n)!!.size)
  }

  @Test
  fun outOfRangeGivesNothing() {
    for (n in listOf(-1.0, 65537.0, 1.5, Double.NaN, Double.POSITIVE_INFINITY)) assertNull(AstryxCryptoWork.bytesFor(n))
  }

  @Test
  fun bytesDifferBetweenCalls() {
    val a = AstryxCryptoWork.bytesFor(32.0)
    val b = AstryxCryptoWork.bytesFor(32.0)
    assertNotNull(a)
    assertFalse(a!!.contentEquals(b))
  }

  @Test
  fun seamAnswersOutOfRangeWithEmptyAndReportsItsRevision() {
    val work = AstryxCryptoWork()
    assertEquals(1.0, work.constants().version, 0.0)
    for (n in listOf(-1.0, 65537.0, 1.5, Double.NaN)) assertEquals("", work.randomBytes(AstryxCryptoSeamRandomBytesRequest(byteLength = n)))
    assertEquals("", work.randomBytes(AstryxCryptoSeamRandomBytesRequest(byteLength = 0.0)))
  }
}
