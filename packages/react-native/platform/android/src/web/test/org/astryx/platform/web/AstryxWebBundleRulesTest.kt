// Copyright (c) Meta Platforms, Inc. and affiliates.

// JVM unit tests of the bundled-origin rules and the asset server on Android (AstryxWebBundleRules,
// AstryxWebBundleServer; docs/architecture/web-bundled-origin.md §7, step A) — the vectors iOS's
// AstryxWebBundleSchemeHandlerTests hold: the name, the path escape table, the media types and the unknown extension,
// range parsing (single, open, suffix, unsatisfiable, several), the answers' headers and bodies (200/206/416/404/405, the
// CSP on HTML, nosniff and no-store everywhere, never a CORS header), the byte route's 404 where no route is wired, and the event
// URL mapping.
package org.astryx.platform.web

import java.io.ByteArrayInputStream
import java.io.InputStream
import org.junit.Assert.assertArrayEquals
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

class AstryxWebBundleRulesTest {
  @Test
  fun aNameIsADnsLabel() {
    for (name in listOf("viewer", "a", "a-b", "abc123", "x".repeat(63))) assertTrue(name, AstryxWebBundleRules.isName(name))
    for (name in listOf("", null, "Viewer", "-a", "a-", "a_b", "a.b", "a b", "x".repeat(64), "a/b")) assertFalse(name ?: "null", AstryxWebBundleRules.isName(name))
  }

  @Test
  fun theHostAndItsNameRoundTripAndNothingElseIsABundleHost() {
    assertEquals("viewer.astryx-bundle.invalid", AstryxWebBundleRules.host("viewer"))
    assertEquals("viewer", AstryxWebBundleRules.nameForHost("viewer.astryx-bundle.invalid"))
    assertEquals("viewer", AstryxWebBundleRules.nameForHost("Viewer.Astryx-Bundle.INVALID"))
    assertNull(AstryxWebBundleRules.nameForHost("example.com"))
    assertNull(AstryxWebBundleRules.nameForHost("astryx-bundle.invalid"))
    assertNull("a dotted label is not a name", AstryxWebBundleRules.nameForHost("a.b.astryx-bundle.invalid"))
    assertNull(AstryxWebBundleRules.nameForHost(null))
  }

  @Test
  fun thePageUrlAndTheEventUrlAreTheTwoShapesOfOneOrigin() {
    assertEquals("https://viewer.astryx-bundle.invalid/index.html", AstryxWebBundleRules.pageUrl("viewer", null))
    assertEquals("https://viewer.astryx-bundle.invalid/a/b.html?x=1", AstryxWebBundleRules.pageUrl("viewer", "/a/b.html?x=1"))
    assertEquals("a path without a leading slash is the default", "https://viewer.astryx-bundle.invalid/index.html", AstryxWebBundleRules.pageUrl("viewer", "no-slash"))
    assertEquals("astryx-bundle://viewer/a/b.html?x=1", AstryxWebBundleRules.eventUrl("https://viewer.astryx-bundle.invalid/a/b.html?x=1", "viewer"))
    assertEquals("astryx-bundle://viewer/", AstryxWebBundleRules.eventUrl("https://viewer.astryx-bundle.invalid", "viewer"))
    assertEquals("another host stays as is", "https://other.astryx-bundle.invalid/x", AstryxWebBundleRules.eventUrl("https://other.astryx-bundle.invalid/x", "viewer"))
    assertEquals("https://example.com/", AstryxWebBundleRules.eventUrl("https://example.com/", "viewer"))
    assertEquals("", AstryxWebBundleRules.eventUrl(null, "viewer"))
  }

  @Test
  fun theCheckedPathRefusesEscapesAndMapsTheFolderIndex() {
    assertEquals("/index.html", AstryxWebBundleRules.checkedPath(null))
    assertEquals("/index.html", AstryxWebBundleRules.checkedPath(""))
    assertEquals("/index.html", AstryxWebBundleRules.checkedPath("/"))
    assertEquals("/a/index.html", AstryxWebBundleRules.checkedPath("/a/"))
    assertEquals("/a/b.js", AstryxWebBundleRules.checkedPath("/a/b.js"))
    assertEquals("/a b/c.css", AstryxWebBundleRules.checkedPath("/a%20b/c.css"))
    for (bad in listOf("/../x", "/a/../b", "/a/./b", "/.hidden/x", "/a//b", "/a/%2e%2e/b", "/a%2F..%2Fb", "/a\\b", "/a%5Cb", "/a%00b", "/a%0Ab", "no-slash")) {
      assertNull(bad, AstryxWebBundleRules.checkedPath(bad))
    }
    // Under the byte route a trailing slash stays (the app sees the path as asked).
    assertEquals("/_app/data/", AstryxWebBundleRules.checkedPath("/_app/data/"))
    assertEquals("/_app/data", AstryxWebBundleRules.checkedPath("/_app/data"))
    assertTrue(AstryxWebBundleRules.isAppRoute("/_app/data"))
    assertFalse(AstryxWebBundleRules.isAppRoute("/_appx/data"))
    assertFalse(AstryxWebBundleRules.isAppRoute("/index.html"))
  }

  @Test
  fun theByteRoutePathMatchesTheSharedVectors() {
    // test-vectors/web-bundles.json: read by iOS's AstryxWebBundleSchemeHandlerTests too, so the path an app's onRequest
    // handler receives is one and the same on both platforms (the part under /_app, leading slash kept, decoded once).
    val text = javaClass.getResourceAsStream("/web-bundles.json")!!.bufferedReader().readText()
    val appRoute = Regex("\\{\"request\": \"([^\"]*)\", \"query\": \"([^\"]*)\", \"path\": \"([^\"]*)\"").findAll(text).toList()
    assertTrue("vectors read", appRoute.size >= 5)
    for (vector in appRoute) {
      val (request, _, expected) = vector.destructured
      val checked = AstryxWebBundleRules.checkedPath(request)
      assertNotNull(request, checked)
      assertTrue(request, AstryxWebBundleRules.isAppRoute(checked!!))
      assertEquals(request, expected, AstryxWebBundleRules.appRoutePath(checked))
    }
    val notAppRoute = Regex("\\{\"request\": \"([^\"]*)\", \"why\"").findAll(text).map { it.groupValues[1] }.toList()
    assertTrue("vectors read", notAppRoute.size >= 3)
    for (request in notAppRoute) {
      val checked = AstryxWebBundleRules.checkedPath(request)
      assertTrue(request, checked == null || !AstryxWebBundleRules.isAppRoute(checked))
    }
  }

  @Test
  fun theMediaTypeTableIsClosed() {
    assertEquals("text/html", AstryxWebBundleRules.mimeType("/index.html"))
    assertEquals("text/javascript", AstryxWebBundleRules.mimeType("/chunks/a.MJS"))
    assertEquals("application/wasm", AstryxWebBundleRules.mimeType("/x.wasm"))
    assertEquals("font/woff2", AstryxWebBundleRules.mimeType("/f/a.woff2"))
    assertEquals("video/mp4", AstryxWebBundleRules.mimeType("/m.mp4"))
    for (unknown in listOf("/a.exe", "/a", "/a.", "/.figtree", "/a.php", "/a.html.bak")) assertNull(unknown, AstryxWebBundleRules.mimeType(unknown))
    assertTrue(AstryxWebBundleRules.isText("text/html"))
    assertTrue(AstryxWebBundleRules.isText("application/json"))
    assertFalse(AstryxWebBundleRules.isText("image/png"))
    assertFalse(AstryxWebBundleRules.isText("application/wasm"))
  }

  @Test
  fun oneRangeHeaderIsReadAsIOSReadsIt() {
    val none = AstryxWebBundleRules.parseRange(null, 100)
    assertFalse(none.present)
    val single = AstryxWebBundleRules.parseRange("bytes=0-9", 100)
    assertTrue(single.present && single.valid && single.satisfiable)
    assertEquals(0L, single.start)
    assertEquals(9L, single.end)
    val open = AstryxWebBundleRules.parseRange("bytes=90-", 100)
    assertTrue(open.satisfiable)
    assertEquals(90L, open.start)
    assertEquals(99L, open.end)
    val clipped = AstryxWebBundleRules.parseRange("bytes=90-500", 100)
    assertEquals(99L, clipped.end)
    val suffix = AstryxWebBundleRules.parseRange("bytes=-10", 100)
    assertTrue(suffix.satisfiable)
    assertEquals(90L, suffix.start)
    assertEquals(99L, suffix.end)
    val bigSuffix = AstryxWebBundleRules.parseRange("bytes=-1000", 100)
    assertEquals(0L, bigSuffix.start)
    val unsatisfiable = AstryxWebBundleRules.parseRange("bytes=100-", 100)
    assertTrue(unsatisfiable.present && unsatisfiable.valid)
    assertFalse(unsatisfiable.satisfiable)
    val several = AstryxWebBundleRules.parseRange("bytes=0-1,5-6", 100)
    assertTrue(several.present)
    assertFalse(several.valid)
    for (bad in listOf("bytes=", "bytes=a-b", "bytes=5-1", "bytes=-0", "items=0-1", "bytes=0-9999999999999999999")) {
      val range = AstryxWebBundleRules.parseRange(bad, 100)
      assertTrue(bad, range.present)
      assertFalse(bad, range.valid)
    }
    val empty = AstryxWebBundleRules.parseRange("bytes=0-", 0)
    assertTrue(empty.valid)
    assertFalse(empty.satisfiable)
  }

  @Test
  fun theContentSecurityPolicyNamesNoNetwork() {
    val csp = AstryxWebBundleRules.CONTENT_SECURITY_POLICY
    assertTrue(csp.contains("connect-src 'self' blob: data:"))
    assertTrue(csp.contains("worker-src 'self' blob:"))
    assertTrue(csp.contains("frame-src 'self' blob: data: about:"))
    assertTrue(csp.contains("form-action 'self'"))
    assertTrue(csp.contains("base-uri 'self'"))
    assertTrue(csp.contains("object-src 'none'"))
    assertFalse(csp.contains("http"))
    assertFalse(csp.contains("ws:"))
    assertFalse(csp.contains("*"))
  }

  @Test
  fun aResourceIsARelativeAssetsFolder() {
    for (ok in listOf("ViewerHost", "viewer/host", "a-b_c")) assertTrue(ok, AstryxWebBundleRules.resourceAllowed(ok))
    for (bad in listOf("", null, "/abs", "a/../b", "./a", ".hidden", "a//b", "a\\b")) assertFalse(bad ?: "null", AstryxWebBundleRules.resourceAllowed(bad))
  }
}

class AstryxWebBundleServerTest {
  private val html = "<!doctype html><html><body>hi</body></html>".toByteArray()
  private val chunk = ByteArray(1000) { (it % 251).toByte() }
  private val files = mapOf("index.html" to html, "a/b.js" to "export const b = 1;".toByteArray(), "m.mp4" to chunk, "data.woff2" to chunk, "img.png" to ByteArray(0))
  private val assets = AssetSource { path -> files[path]?.let { ByteArrayInputStream(it) to it.size.toLong() } }

  private fun bytes(stream: InputStream?): ByteArray = stream?.readBytes() ?: ByteArray(0)

  private fun assertCommonHeaders(answer: AstryxWebBundleServer.Answer) {
    assertEquals("nosniff", answer.headers["X-Content-Type-Options"])
    assertEquals("no-store", answer.headers["Cache-Control"])
    assertEquals("bytes", answer.headers["Accept-Ranges"])
    assertTrue(answer.headers.containsKey("Content-Length"))
    assertFalse("never a CORS header", answer.headers.keys.any { it.lowercase().startsWith("access-control-") })
  }

  @Test
  fun aFileIsServedWholeWithItsTypeAndTheHtmlCarriesTheCsp() {
    val page = AstryxWebBundleServer.answer("GET", "/", null, assets)
    assertEquals(200, page.status)
    assertEquals("text/html", page.mimeType)
    assertEquals("utf-8", page.encoding)
    assertEquals(AstryxWebBundleRules.CONTENT_SECURITY_POLICY, page.headers["Content-Security-Policy"])
    assertEquals(html.size.toString(), page.headers["Content-Length"])
    assertArrayEquals(html, bytes(page.body))
    assertCommonHeaders(page)
    val script = AstryxWebBundleServer.answer("GET", "/a/b.js", null, assets)
    assertEquals(200, script.status)
    assertEquals("text/javascript", script.mimeType)
    assertEquals("every served answer carries the policy (an SVG or XML document runs script too)", AstryxWebBundleRules.CONTENT_SECURITY_POLICY, script.headers["Content-Security-Policy"])
    val media = AstryxWebBundleServer.answer("GET", "/m.mp4", null, assets)
    assertEquals("video/mp4", media.mimeType)
    assertNull(media.encoding)
    assertEquals(1000L, media.length)
    assertArrayEquals(chunk, bytes(media.body))
    assertCommonHeaders(media)
  }

  @Test
  fun everyServedTypeCarriesTheContentSecurityPolicy() {
    // Every extension of the closed table, served from a folder holding a file of each: the header is on all of them.
    val extensions = listOf("html", "htm", "js", "mjs", "css", "json", "map", "wasm", "svg", "png", "jpg", "jpeg", "gif", "webp", "avif", "ico", "woff", "woff2", "ttf", "otf", "txt", "md", "xml", "webmanifest", "mp4", "m4v", "webm", "mp3", "m4a", "ogg", "wav", "pdf", "csv")
    val all = AssetSource { path -> if (extensions.any { path == "f.$it" }) ByteArrayInputStream(chunk) to chunk.size.toLong() else null }
    for (ext in extensions) {
      val answer = AstryxWebBundleServer.answer("GET", "/f.$ext", null, all)
      assertEquals(ext, 200, answer.status)
      assertEquals(ext, AstryxWebBundleRules.CONTENT_SECURITY_POLICY, answer.headers["Content-Security-Policy"])
      val part = AstryxWebBundleServer.answer("GET", "/f.$ext", "bytes=0-1", all)
      assertEquals(ext, 206, part.status)
      assertEquals(ext, AstryxWebBundleRules.CONTENT_SECURITY_POLICY, part.headers["Content-Security-Policy"])
    }
  }

  @Test
  fun headAnswersTheHeadersWithoutABody() {
    val head = AstryxWebBundleServer.answer("HEAD", "/m.mp4", null, assets)
    assertEquals(200, head.status)
    assertEquals("1000", head.headers["Content-Length"])
    assertNull(head.body)
  }

  @Test
  fun anythingButGetOrHeadIs405WithNoBody() {
    for (method in listOf("POST", "PUT", "DELETE", "OPTIONS", "PATCH")) {
      val answer = AstryxWebBundleServer.answer(method, "/index.html", null, assets)
      assertEquals(method, 405, answer.status)
      assertEquals("GET, HEAD", answer.headers["Allow"])
      assertNull(answer.body)
      assertCommonHeaders(answer)
    }
  }

  @Test
  fun aRefusedMissingOrUnknownPathIs404WithNoBody() {
    for (path in listOf("/../index.html", "/a/../index.html", "/.hidden", "/missing.html", "/a/b.exe", "/a%00.html", "/img.pngx")) {
      val answer = AstryxWebBundleServer.answer("GET", path, null, assets)
      assertEquals(path, 404, answer.status)
      assertNull(path, answer.body)
      assertEquals("0", answer.headers["Content-Length"])
      assertCommonHeaders(answer)
    }
  }

  @Test
  fun theByteRouteIs404WhereNoRouteIsWired() {
    val answer = AstryxWebBundleServer.answer("GET", "/_app/data.json", null, assets)
    assertEquals(404, answer.status)
    assertEquals("no-route", answer.headers[AstryxWebBundleRules.ERROR_HEADER])
    assertNull(answer.body)
  }

  @Test
  fun oneRangeIs206WithTheWindowAnUnsatisfiableOne416AndSeveralTheWholeBody() {
    val part = AstryxWebBundleServer.answer("GET", "/data.woff2", "bytes=10-19", assets)
    assertEquals(206, part.status)
    assertEquals("bytes 10-19/1000", part.headers["Content-Range"])
    assertEquals("10", part.headers["Content-Length"])
    assertArrayEquals(chunk.copyOfRange(10, 20), bytes(part.body))
    assertCommonHeaders(part)
    val tail = AstryxWebBundleServer.answer("GET", "/data.woff2", "bytes=-5", assets)
    assertEquals(206, tail.status)
    assertEquals("bytes 995-999/1000", tail.headers["Content-Range"])
    assertArrayEquals(chunk.copyOfRange(995, 1000), bytes(tail.body))
    val open = AstryxWebBundleServer.answer("GET", "/data.woff2", "bytes=990-", assets)
    assertEquals("bytes 990-999/1000", open.headers["Content-Range"])
    assertEquals(10L, open.length)
    val beyond = AstryxWebBundleServer.answer("GET", "/data.woff2", "bytes=1000-", assets)
    assertEquals(416, beyond.status)
    assertEquals("bytes */1000", beyond.headers["Content-Range"])
    assertNull(beyond.body)
    val several = AstryxWebBundleServer.answer("GET", "/data.woff2", "bytes=0-1,5-6", assets)
    assertEquals(200, several.status)
    assertEquals(1000L, several.length)
    val malformed = AstryxWebBundleServer.answer("GET", "/data.woff2", "bytes=x", assets)
    assertEquals(200, malformed.status)
    val headPart = AstryxWebBundleServer.answer("HEAD", "/data.woff2", "bytes=0-9", assets)
    assertEquals(206, headPart.status)
    assertNull(headPart.body)
  }

  @Test
  fun anEmptyFileIsServedEmptyAndARangeOnItIs416() {
    val empty = AstryxWebBundleServer.answer("GET", "/img.png", null, assets)
    assertEquals(200, empty.status)
    assertEquals("0", empty.headers["Content-Length"])
    assertEquals(0, bytes(empty.body).size)
    assertEquals(416, AstryxWebBundleServer.answer("GET", "/img.png", "bytes=0-", assets).status)
  }

  @Test
  fun theBoundedStreamEndsAtItsWindow() {
    val stream = AstryxWebBundleServer.BoundedStream(ByteArrayInputStream(chunk), 3)
    assertArrayEquals(chunk.copyOfRange(0, 3), stream.readBytes())
    assertEquals(-1, stream.read())
  }
}
