// Copyright (c) Meta Platforms, Inc. and affiliates.

// JVM unit tests of the inert page snapshot's pure rules and its queue (AstryxPageSnapshotsWork.kt): the interceptor
// serves the page once to the main frame's GET and refuses everything else (an empty 403, never null), every answer
// carries the sandboxing CSP header; only the first main-frame navigation to the page runs; colours, the picture's size,
// the platform's bitmap limit, blankness; the cache name is deterministic and the same bytes as iOS hashes; the FIFO queue
// runs one job at a time and cancels a queued job (never started) or a running one (the caller stops it). The iOS twins
// are ios/web/tests/AstryxPageSnapshotsTests.mm. What a real page does is the emulator proof's
// (docs/architecture/inert-page-snapshot.md).
package org.astryx.platform.web

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

class AstryxPageSnapshotRulesTest {
  private val page = AstryxPageSnapshotRules.PAGE_URL

  @Test
  fun thePageIsServedOnceToTheMainFrameGetAndEverythingElseIsRefused() {
    assertEquals(AstryxPageSnapshotRules.Verdict.PAGE, AstryxPageSnapshotRules.verdict(page, "GET", isMainFrame = true, alreadyServed = false))
    assertEquals(AstryxPageSnapshotRules.Verdict.PAGE, AstryxPageSnapshotRules.verdict(page, null, isMainFrame = true, alreadyServed = false))
    val refused =
        listOf(
            Triple(page, "GET", false), // a subframe to the page
            Triple(page, "POST", true),
            Triple("https://snapshot.astryx.invalid/img.png", "GET", true),
            Triple("https://snapshot.astryx.invalid/?q=1", "GET", true),
            Triple("https://example.com/", "GET", true),
            Triple("http://127.0.0.1:8080/x", "GET", false),
            Triple("https://viewer.astryx-bundle.invalid/index.html", "GET", true),
            Triple("wss://example.com/ws", "GET", false),
            Triple("file:///data/data/app/files/secret", "GET", false),
            Triple("content://app.provider/x", "GET", false),
            Triple(null, "GET", true),
        )
    for ((url, method, mainFrame) in refused) assertEquals("$url $method $mainFrame", AstryxPageSnapshotRules.Verdict.REFUSE, AstryxPageSnapshotRules.verdict(url, method, mainFrame, alreadyServed = false))
    // The page a second time (a reload) is refused too: the initial load only.
    assertEquals(AstryxPageSnapshotRules.Verdict.REFUSE, AstryxPageSnapshotRules.verdict(page, "GET", isMainFrame = true, alreadyServed = true))
  }

  @Test
  fun everyAnswerCarriesTheSandboxingCspHeader() {
    assertEquals("sandbox; default-src 'none'; img-src data:; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'", AstryxPageSnapshotRules.CONTENT_SECURITY_POLICY)
    val headers = AstryxPageSnapshotRules.headers()
    assertEquals(AstryxPageSnapshotRules.CONTENT_SECURITY_POLICY, headers["Content-Security-Policy"])
    assertEquals("nosniff", headers["X-Content-Type-Options"])
    assertEquals("no-store", headers["Cache-Control"])
    assertEquals("off", headers["X-DNS-Prefetch-Control"])
    assertFalse(AstryxPageSnapshotRules.CONTENT_SECURITY_POLICY.contains("font-src"))
    assertTrue(AstryxPageSnapshotRules.HOST.endsWith(".invalid") && !AstryxPageSnapshotRules.HOST.contains("astryx-bundle"))
  }

  @Test
  fun everyLinkStartTagIsRenamedSoNoResourceHintActs() {
    // The same vectors as iOS (AstryxPageSnapshotsTests.testEveryLinkStartTagIsRenamedSoNoResourceHintActs).
    val vectors =
        listOf(
            "<link rel=preconnect href=http://x>" to "<x-astryx-inert-link rel=preconnect href=http://x>",
            "<LINK rel=dns-prefetch>" to "<x-astryx-inert-link rel=dns-prefetch>",
            "<LiNk\trel=prefetch>" to "<x-astryx-inert-link\trel=prefetch>",
            "<link\nrel=preload>" to "<x-astryx-inert-link\nrel=preload>",
            "<link\u000Crel=prerender>" to "<x-astryx-inert-link\u000Crel=prerender>",
            "<link\rrel=stylesheet>" to "<x-astryx-inert-link\rrel=stylesheet>",
            "<link/rel=icon>" to "<x-astryx-inert-link/rel=icon>",
            "<link>" to "<x-astryx-inert-link>",
            "<p>a</p><link rel=a><link rel=b>" to "<p>a</p><x-astryx-inert-link rel=a><x-astryx-inert-link rel=b>",
            // Not a link start tag: unchanged.
            "<linkx rel=preconnect>" to "<linkx rel=preconnect>",
            "<links>" to "<links>",
            "</link>" to "</link>",
            "< link>" to "< link>",
            "<a href=link>link</a>" to "<a href=link>link</a>",
            "<lin\u212A rel=preconnect>" to "<lin\u212A rel=preconnect>",
            "<link" to "<link",
            "" to "",
        )
    for ((input, expected) in vectors) assertEquals(input, expected, AstryxPageSnapshotRules.inertDocument(input))
  }

  @Test
  fun theSettingsReadBackMustHoldEveryOne() {
    val good = mapOf("javaScript" to false, "blockNetworkLoads" to true, "safeBrowsing" to false, "fileAccess" to false, "contentAccess" to false, "domStorage" to false, "multipleWindows" to false)
    assertTrue(AstryxPageSnapshotRules.settingsHold(good))
    assertEquals(good, AstryxPageSnapshotRules.REQUIRED_SETTINGS)
    for (key in good.keys) {
      assertFalse(key, AstryxPageSnapshotRules.settingsHold(good + (key to !good.getValue(key))))
      assertFalse("$key missing", AstryxPageSnapshotRules.settingsHold(good - key))
    }
  }

  @Test
  fun onlyTheFirstMainFrameNavigationToThePageRuns() {
    assertTrue(AstryxPageSnapshotRules.allowsNavigation(true, true, page))
    assertFalse(AstryxPageSnapshotRules.allowsNavigation(false, true, page))
    assertFalse(AstryxPageSnapshotRules.allowsNavigation(true, false, page))
    assertFalse(AstryxPageSnapshotRules.allowsNavigation(true, true, "data:text/html,<p>x</p>"))
    assertFalse(AstryxPageSnapshotRules.allowsNavigation(true, true, "about:blank"))
    assertFalse(AstryxPageSnapshotRules.allowsNavigation(true, true, null))
  }

  @Test
  fun coloursSizesAndTheBitmapLimit() {
    assertEquals(0xff1a2b3c.toInt(), AstryxPageSnapshotRules.parseColour("#1a2B3c"))
    for (bad in listOf("", "#fff", "#ffffff80", "ffffff", "#gggggg", "#ffff\u00e9f", null)) assertNull("$bad", AstryxPageSnapshotRules.parseColour(bad))
    assertEquals(Pair(1170, 876), AstryxPageSnapshotRules.pixelSize(390.0, 292.0, 3.0, 0.0))
    assertEquals(Pair(640, 479), AstryxPageSnapshotRules.pixelSize(390.0, 292.0, 3.0, 640.0))
    assertEquals(Pair(160, 640), AstryxPageSnapshotRules.pixelSize(100.0, 400.0, 2.0, 640.0))
    assertEquals(Pair(1, 1), AstryxPageSnapshotRules.pixelSize(0.1, 0.1, 1.0, 0.0))
    assertNull(AstryxPageSnapshotRules.sizeRefusal(16384, 16384))
    assertNull(AstryxPageSnapshotRules.sizeRefusal(23170, 23170)) // 2 147 395 600 bytes: still an int
    val refusal = AstryxPageSnapshotRules.sizeRefusal(23171, 23171)
    assertNotNull(refusal)
    assertTrue(refusal!!.contains("Bitmap.getByteCount"))
  }

  @Test
  fun blankIsEveryPixelTheBackgroundWithinColourMatching() {
    val white = 0xffffffff.toInt()
    assertTrue(AstryxPageSnapshotRules.isBlank(IntArray(4) { white }, white))
    assertTrue(AstryxPageSnapshotRules.isBlank(intArrayOf(white, 0xfffdfeff.toInt(), white, white), white))
    assertFalse(AstryxPageSnapshotRules.isBlank(intArrayOf(white, white, white, 0xffff0000.toInt()), white))
  }

  @Test
  fun theNameIsDeterministicAndTheSameBytesAsIos() {
    val name = AstryxPageSnapshotRules.name("<p>x</p>", 390.0, 292.0, "#ffffff", 640.0)
    assertEquals("page-snapshot-c1232dc56bcf60ca246e3f8c5a1c8743f7f1ac56f74cff40942fcc137e953f18.png", name)
    assertEquals(name, AstryxPageSnapshotRules.name("<p>x</p>", 390.0, 292.0, "#FFFFFF", 640.0))
    assertEquals("page-snapshot-f884e28abd4823aef4054b3368c55804d75df59edfe39ac95bbe7d6813b31c31.png", AstryxPageSnapshotRules.name("<h1>\u00e9</h1>", 100.5, 0.1, "#1A2B3C", 0.0))
    assertEquals("390", AstryxPageSnapshotRules.number(390.0))
    assertEquals("100.5", AstryxPageSnapshotRules.number(100.5))
    assertEquals("0.10000000000000001", AstryxPageSnapshotRules.number(0.1))
    val others = setOf(name, AstryxPageSnapshotRules.name("<p>y</p>", 390.0, 292.0, "#ffffff", 640.0), AstryxPageSnapshotRules.name("<p>x</p>", 391.0, 292.0, "#ffffff", 640.0), AstryxPageSnapshotRules.name("<p>x</p>", 390.0, 292.0, "#000000", 640.0), AstryxPageSnapshotRules.name("<p>x</p>", 390.0, 292.0, "#ffffff", 0.0))
    assertEquals(5, others.size)
  }

  @Test
  fun theQueueRunsOneAtATimeInOrderAndCancels() {
    val queue = AstryxPageSnapshotQueue()
    val started = mutableListOf<String>()
    assertTrue(queue.enqueue("a") { started += "a" })
    assertTrue(queue.enqueue("b") { started += "b" })
    assertTrue(queue.enqueue("c") { started += "c" })
    assertFalse(queue.enqueue("a") { started += "a2" })
    assertFalse(queue.enqueue("b") { started += "b2" })
    assertEquals(listOf("a"), started)
    assertEquals("a", queue.running)
    assertEquals(2, queue.waiting)
    assertEquals(false, queue.cancel("b")) // queued: leaves, never starts
    assertEquals(true, queue.cancel("a")) // running: the caller stops it
    assertNull(queue.cancel("zz"))
    queue.finish("c") // not running: nothing
    assertEquals("a", queue.running)
    queue.finish("a")
    assertEquals(listOf("a", "c"), started)
    assertEquals("c", queue.running)
    queue.finish("c")
    assertNull(queue.running)
    assertEquals(0, queue.waiting)
  }
}
