// Copyright (c) Meta Platforms, Inc. and affiliates.

// JVM tests of the photo library's add-only save rules (PhotoSave.kt): the opt-in, the write permission each API level
// needs, the media type a file holds, the row's MIME type, the shared folder and the saved name; and the shared write
// prompt concurrent saves wait on (SharedPrompt).
package org.astryx.platform.photos

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import java.util.concurrent.CountDownLatch
import java.util.concurrent.TimeUnit
import org.junit.Test

class PhotoSaveTest {
  @Test
  fun theOptInIsTheMetaDataAndOnOldAndroidTheWritePermission() {
    assertFalse(PhotoSave.optedIn(null))
    assertFalse(PhotoSave.optedIn(""))
    assertFalse(PhotoSave.optedIn("off"))
    assertTrue(PhotoSave.optedIn("on"))
    assertTrue(PhotoSave.optedIn(" ON "))
    assertTrue(PhotoSave.optedIn("true"))
    val write = setOf(PhotoSave.WRITE_EXTERNAL_STORAGE)
    // Android 10+: the opt-in alone (no permission is needed or asked).
    assertTrue(PhotoSave.declared(29, optedIn = true, requested = emptySet()))
    assertTrue(PhotoSave.declared(35, optedIn = true, requested = emptySet()))
    assertFalse(PhotoSave.declared(35, optedIn = false, requested = write))
    // Android 9 and older: the opt-in and the write permission in the merged manifest.
    assertFalse(PhotoSave.declared(28, optedIn = true, requested = emptySet()))
    assertTrue(PhotoSave.declared(28, optedIn = true, requested = write))
    assertTrue(PhotoSave.declared(24, optedIn = true, requested = write))
    assertFalse(PhotoSave.declared(24, optedIn = false, requested = write))
    assertTrue(PhotoSave.needsWritePermission(28))
    assertFalse(PhotoSave.needsWritePermission(29))
  }

  @Test
  fun theMediaTypeIsTheCallersElseTheFilesOwn() {
    assertEquals("video", PhotoSave.mediaType("video", "image/jpeg"))
    assertEquals("image", PhotoSave.mediaType("image", null))
    assertEquals("image", PhotoSave.mediaType("", "image/heic"))
    assertEquals("image", PhotoSave.mediaType("", "IMAGE/PNG"))
    assertEquals("video", PhotoSave.mediaType("", "video/mp4"))
    assertNull(PhotoSave.mediaType("", "application/pdf"))
    assertNull(PhotoSave.mediaType("", "audio/mpeg"))
    assertNull(PhotoSave.mediaType("", null))
    assertNull(PhotoSave.mediaType("audio", null))
  }

  @Test
  fun theRowsTypeFolderAndName() {
    assertEquals("image/png", PhotoSave.rowMimeType("image", "image/png"))
    assertEquals("image/jpeg", PhotoSave.rowMimeType("image", "application/octet-stream"))
    assertEquals("video/mp4", PhotoSave.rowMimeType("video", null))
    assertEquals("video/quicktime", PhotoSave.rowMimeType("video", "video/quicktime"))
    assertEquals("Pictures", PhotoSave.directory("image"))
    assertEquals("Movies", PhotoSave.directory("video"))
    assertEquals("IMG_1.jpg", PhotoSave.displayName("IMG_1.jpg", "image", "jpg", 5))
    assertEquals("clip.mp4", PhotoSave.displayName("/cache/camera/clip.mp4", "video", "mp4", 5))
    assertEquals("image-5.png", PhotoSave.displayName(null, "image", "png", 5))
    assertEquals("video-7.mp4", PhotoSave.displayName("  ", "video", null, 7))
    assertEquals("image-7.jpg", PhotoSave.displayName("..", "image", "", 7))
    val taken = setOf("a.jpg", "a (2).jpg", "noext")
    assertEquals("b.jpg", PhotoSave.freeName("b.jpg") { it in taken })
    assertEquals("a (3).jpg", PhotoSave.freeName("a.jpg") { it in taken })
    assertEquals("noext (2)", PhotoSave.freeName("noext") { it in taken })
  }

  /** A prompter like React Native's PermissionAwareActivity: one listener per request code, a later request replaces it. */
  private class OneListenerPerCode {
    val listeners = mutableMapOf<Int, (Boolean) -> Unit>()
    var requests = 0

    fun request(code: Int, listener: (Boolean) -> Unit) {
      requests += 1
      listeners[code] = listener
    }
  }

  /** What `saveToLibrary` does on API 28 and below without the write permission: join the prompt, show it if first. */
  private fun save(name: String, prompt: SharedPrompt<String?>, prompter: OneListenerPerCode, settled: MutableList<String>) {
    val first = prompt.await { failure -> synchronized(settled) { settled.add("$name: ${failure ?: "answered"}") } }
    if (first) prompter.request(CODE) { prompt.settle(null) }
  }

  @Test
  fun twoConcurrentSavesBothSettleOnTheOnePrompt() {
    val prompt = SharedPrompt<String?>()
    val prompter = OneListenerPerCode()
    val settled = mutableListOf<String>()
    save("a", prompt, prompter, settled)
    save("b", prompt, prompter, settled)
    // One prompt, so the second save cannot replace the first's listener.
    assertEquals(1, prompter.requests)
    assertTrue(settled.isEmpty())
    prompter.listeners.getValue(CODE)(true)
    assertEquals(listOf("a: answered", "b: answered"), settled)
    // The next save asks afresh.
    save("c", prompt, prompter, settled)
    assertEquals(2, prompter.requests)
    prompter.listeners.getValue(CODE)(false)
    assertEquals("c: answered", settled.last())
  }

  @Test
  fun aPromptThatCannotShowFailsEverySaveWaitingOnIt() {
    val prompt = SharedPrompt<String?>()
    val settled = mutableListOf<String>()
    assertTrue(prompt.await { settled.add("a: $it") })
    assertFalse(prompt.await { settled.add("b: $it") })
    prompt.settle("unavailable")
    assertEquals(listOf("a: unavailable", "b: unavailable"), settled)
    // Settling with no one waiting (the module torn down after the answer) does nothing.
    prompt.settle("unavailable")
    assertEquals(2, settled.size)
  }

  @Test
  fun savesOnTwoThreadsShowOnePromptAndBothSettle() {
    val prompt = SharedPrompt<String?>()
    val prompter = OneListenerPerCode()
    val settled = mutableListOf<String>()
    val start = CountDownLatch(1)
    val threads = listOf("a", "b").map { name -> Thread { start.await(); synchronized(prompter) { save(name, prompt, prompter, settled) } } }
    threads.forEach { it.start() }
    start.countDown()
    threads.forEach { it.join(TimeUnit.SECONDS.toMillis(5)) }
    assertEquals(1, prompter.requests)
    prompter.listeners.getValue(CODE)(true)
    assertEquals(setOf("a: answered", "b: answered"), settled.toSet())
  }

  private companion object {
    const val CODE = 0x5049
  }
}
