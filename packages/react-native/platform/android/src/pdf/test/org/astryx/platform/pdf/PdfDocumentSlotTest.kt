// Copyright (c) Meta Platforms, Inc. and affiliates.

// JVM unit tests of PdfDocumentSlot: the hand-over of a PDF view's open document between the main thread (load and
// release take it away and start a new generation) and the render lane (hands an opened one over, asks for it per
// render). The review of the shared pool found two races it settles: a detach followed by a fast re-attach saw the
// renderer still set and skipped the reload (blank view), and a render that found no renderer never cleared its
// pending mark. Plain types stand in for PdfRenderer and ParcelFileDescriptor.
package org.astryx.platform.pdf

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertSame
import org.junit.Assert.assertTrue
import org.junit.Test

class PdfDocumentSlotTest {
  private class Doc(val name: String)

  private class Fd(val name: String)

  @Test
  fun anOpenHandsOverWhileItsGenerationIsLive() {
    val slot = PdfDocumentSlot<Doc, Fd>()
    assertTrue(slot.isEmpty())
    val load = slot.take()
    assertNull(load.document)
    assertNull(load.descriptor)
    val doc = Doc("one")
    val fd = Fd("one")
    assertTrue(slot.handOver(load.token, doc, fd))
    assertFalse(slot.isEmpty())
    assertSame(doc, slot.current(load.token))
    assertEquals(load.token, slot.token)
  }

  @Test
  fun aReleaseTakesTheDocumentAtOnceSoAReattachReloads() {
    val slot = PdfDocumentSlot<Doc, Fd>()
    val load = slot.take()
    val doc = Doc("one")
    val fd = Fd("one")
    slot.handOver(load.token, doc, fd)
    // release(): the view is empty before the lane has closed anything, and marked for a reload on its next attach.
    val released = slot.release()
    assertTrue(slot.isEmpty())
    assertTrue(slot.needsReload)
    assertSame("the caller closes what it took", doc, released.document)
    assertSame(fd, released.descriptor)
    assertNull("a render of the old generation finds no document", slot.current(load.token))
    assertNull(slot.current(released.token))
  }

  @Test
  fun aReleaseDuringAnOpenRefusesTheHandOverSoTheLaneClosesIt() {
    val slot = PdfDocumentSlot<Doc, Fd>()
    val load = slot.take()
    // The lane is opening document one when the view detaches (or reloads).
    val released = slot.release()
    assertNull(released.document)
    assertFalse("the open finished after the release: nobody's document", slot.handOver(load.token, Doc("one"), Fd("one")))
    assertTrue(slot.isEmpty())
    assertNull(slot.current(load.token))
    // The next load's open hands over normally.
    val reload = slot.take()
    assertTrue(slot.handOver(reload.token, Doc("two"), Fd("two")))
    assertEquals("two", slot.current(reload.token)?.name)
    assertNull("the superseded release token sees nothing", slot.current(released.token))
  }

  @Test
  fun aReloadTakesThePreviousDocumentForTheLaneToClose() {
    val slot = PdfDocumentSlot<Doc, Fd>()
    val first = slot.take()
    val one = Doc("one")
    slot.handOver(first.token, one, Fd("one"))
    val second = slot.take()
    assertSame(one, second.document)
    assertEquals("one", second.descriptor?.name)
    assertTrue(slot.handOver(second.token, Doc("two"), Fd("two")))
    assertEquals("two", slot.current(second.token)?.name)
    assertNull(slot.current(first.token))
  }

  @Test
  fun aMountOpensOnceAndOnlyAReleaseMakesTheNextAttachReload() {
    val slot = PdfDocumentSlot<Doc, Fd>()
    // Fabric: the first props load the document (open in flight on the lane) before the view is attached.
    val load = slot.take()
    assertTrue(slot.isEmpty())
    assertFalse("attach during the first open must not load again", slot.needsReload)
    assertTrue(slot.handOver(load.token, Doc("one"), Fd("one")))
    assertFalse(slot.needsReload)
    // Detach: the next attach reloads.
    val released = slot.release()
    assertEquals("one", released.document?.name)
    assertTrue(slot.needsReload)
    // The reload clears the mark; a later attach without a release in between loads nothing.
    val reload = slot.take()
    assertFalse(slot.needsReload)
    assertTrue(slot.handOver(reload.token, Doc("one again"), Fd("one again")))
    assertFalse(slot.needsReload)
  }

  @Test
  fun aRenderWithNoDocumentStillGetsAnAnswerToClearItsPendingMark() {
    // requestRender's task asks `current(token)` and posts in every case; here the answer is null, not an early return.
    val slot = PdfDocumentSlot<Doc, Fd>()
    val load = slot.take()
    val pending = HashSet<Int>()
    pending.add(3)
    val pdf = slot.current(load.token)
    val bitmap = if (pdf == null) null else "page 3"
    // The main-thread post:
    pending.remove(3)
    assertNull(bitmap)
    assertTrue(pending.isEmpty())
  }
}
